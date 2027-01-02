// The locked Boss settings, server side: who may come in, and what the boss can change for everybody. Runs inside the Board
// object (index.js), on its storage. No Cloudflare in here, so test/boss.mjs can run it.
// The password is the Worker secret BOSS_PASSWORD. It is set in the Cloudflare dashboard and is never in the code, in git or in an answer.
//   POST /api/boss {do:'login',password} -> {token}   good for two hours, and only while the password stays the same
//   POST /api/boss {do:..., token, ...}               everything else, see act()
//   GET  /api/mods -> {mech, cars, livs}              what the boss has published, for every player
//   GET  /api/art?id=&kind=&v=                        a picture of a published car or livery
import {FLEET,COURSES} from '../js/data.js';
import {cleanName,nameOk,timeOk} from '../js/rules.js';
import {cleanMech} from '../js/mech.js';
import {readCar,readLiv,pngFault,ART,SKIN,MAXCARS,MAXLIVS,idOk} from '../js/mods.js';
export const LASTS=2*3600e3,TRIES=5,WAIT=15*60e3,STORM=100; // a wrong password TRIES times from one address shuts that address out for WAIT; STORM wrong ones from anywhere within WAIT shut the door for everybody who is not in yet
const enc=new TextEncoder(),hexOf=b=>[...new Uint8Array(b)].map(v=>v.toString(16).padStart(2,'0')).join('');
const sign=async(key,text)=>hexOf(await crypto.subtle.sign('HMAC',await crypto.subtle.importKey('raw',enc.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']),enc.encode(text)));
const same=(a,b)=>{let d=a.length^b.length;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i%(b.length||1));return d===0};
const TABLES={time:'fast',drift:'best'},known=new Set(COURSES.map(c=>c.id)),carIds=new Set(FLEET.map(c=>c.id));
const bytes=t=>{try{return Uint8Array.from(atob(t),c=>c.charCodeAt(0))}catch{return null}};
const no=(error,status=400)=>({status,body:{error}}),ok=body=>({status:200,body});
export class Boss{
  // sql: exec(text, ...values).toArray(). secret: the password, or nothing when none has been set. whole: runs a change as one transaction
  constructor(sql,secret,now=()=>Date.now(),whole=f=>f()){this.whole=whole;this.x=(s,...a)=>sql.exec(s,...a).toArray();this.secret=typeof secret==='string'?secret:'';this.now=now;const x=this.x;
    x('CREATE TABLE IF NOT EXISTS mods(k TEXT PRIMARY KEY,kind TEXT,v TEXT,at INTEGER)');x('CREATE TABLE IF NOT EXISTS art(id TEXT,kind TEXT,at INTEGER,b BLOB,PRIMARY KEY(id,kind))');x('CREATE TABLE IF NOT EXISTS bans(name TEXT PRIMARY KEY)');x('CREATE TABLE IF NOT EXISTS tries(who TEXT,at INTEGER)')}
  banned(name){return this.x('SELECT 1 FROM bans WHERE name=?',name).length>0}
  mods(){const art={};for(const a of this.x('SELECT id,kind,at FROM art'))(art[a.id]??={})[a.kind]=a.at;const o={mech:cleanMech(),cars:[],livs:[]};
    for(const r of this.x('SELECT k,kind,v FROM mods ORDER BY at,k')){const v=JSON.parse(r.v);if(r.kind==='mech')o.mech=cleanMech(v);else o[r.kind==='car'?'cars':'livs'].push({...v,id:r.k,art:art[r.k]||{}})}return o}
  art(id,kind){return this.x('SELECT b FROM art WHERE id=? AND kind=?',id,kind)[0]?.b||null}
  async token(){const t=this.now()+LASTS;return t+'.'+await sign(this.secret,'boss '+t)}
  async holds(t){const[at,s]=String(t||'').split('.');return !!s&&+at>this.now()&&+at<=this.now()+LASTS&&same(await sign(this.secret,'boss '+at),s)}
  async login(p,who){const now=this.now();this.x('DELETE FROM tries WHERE at<?',now-WAIT);
    const mine=this.x('SELECT COUNT(*) n FROM tries WHERE who=?',who)[0].n,all=this.x('SELECT COUNT(*) n FROM tries')[0].n;if(mine>=TRIES||all>=STORM)return no('wait',429);
    // counted before it is looked at, so many guesses sent at once cannot slip through together
    this.x('INSERT INTO tries VALUES(?,?)',who,now);if(typeof p!=='string'||p.length>200||!same(await sign(this.secret,'pw '+p),await sign(this.secret,'pw '+this.secret)))return{status:401,body:{error:'password',left:TRIES-1-mine}};
    this.x('DELETE FROM tries WHERE who=?',who);return ok({token:await this.token()})}
  // one request. who: the address it came from, kept only to count wrong passwords
  async ask(q,who){if(!this.secret)return no('unset',503);if(!q||typeof q!=='object')return no('invalid');if(q.do==='login')return this.login(q.password,who);if(!await this.holds(q.token))return no('locked',401);
    const f=ACTS[q.do];return Object.hasOwn(ACTS,q.do)?this.whole(()=>f(this,q)):no('unknown')}
  rows(by,course){const x=this.x;return by==='total'?x('SELECT name,pts FROM totals ORDER BY pts DESC,at LIMIT 200'):by==='time'?x('SELECT name,car,ms,at FROM fast WHERE course=? ORDER BY ms,at LIMIT 200',course):x('SELECT name,car,score,at FROM best WHERE course=? ORDER BY score DESC,at LIMIT 200',course)}
  // the ghost is the run of whoever led: it goes with that run
  wipeName(n){for(const t of['fast','best','totals','ghost'])this.x(`DELETE FROM ${t} WHERE name=?`,n)}
  keep(k,kind,v){this.x('INSERT INTO mods VALUES(?,?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v',k,kind,JSON.stringify(v),this.now())}
  pictures(id,art,sizes,must){const L=[];for(const[kind,t]of Object.entries(art||{})){if(!Object.hasOwn(sizes,kind)||typeof t!=='string')return'Unknown picture';const b=bytes(t),s=sizes[kind],f=b?pngFault(b,s.w,s.h):'The picture did not arrive whole';if(f)return f;L.push([kind,b])}
    if(must&&L.length&&!L.some(l=>l[0]===must))return'The race picture is needed when a car brings its own drawing';
    this.x('DELETE FROM art WHERE id=?',id);for(const[kind,b]of L)this.x('INSERT INTO art VALUES(?,?,?,?)',id,kind,this.now(),b);return''}
  count(kind){return this.x('SELECT COUNT(*) n FROM mods WHERE kind=?',kind)[0].n}
}
const place=q=>(q.by==='total'||Object.hasOwn(TABLES,q.by)&&known.has(q.course));
const named=v=>{const n=cleanName(v);return n&&n===v?n:''};
const ACTS={
  state:b=>ok({mods:b.mods(),bans:b.x('SELECT name FROM bans ORDER BY name').map(r=>r.name)}),
  list:(b,q)=>place(q)?ok({rows:b.rows(q.by,q.course)}):no('invalid'),
  // one entry of one list
  del:(b,q)=>{const n=named(q.name);if(!n||!place(q))return no('invalid');if(q.by==='total')b.x('DELETE FROM totals WHERE name=?',n);else{b.x(`DELETE FROM ${TABLES[q.by]} WHERE course=? AND name=?`,q.course,n);b.x('DELETE FROM ghost WHERE by=? AND course=? AND name=?',q.by,q.course,n)}return ok({rows:b.rows(q.by,q.course)})},
  // a name, everywhere
  wipe:(b,q)=>{const n=named(q.name);if(!n)return no('invalid');b.wipeName(n);return ok({})},
  rename:(b,q)=>{const a=named(q.name),n=cleanName(q.to),x=b.x;if(!a||!n||!nameOk(n)||a===n)return no('invalid');
    x('INSERT INTO fast SELECT course,?,car,ms,at FROM fast WHERE name=? ON CONFLICT(course,name) DO UPDATE SET car=excluded.car,ms=excluded.ms,at=excluded.at WHERE excluded.ms<fast.ms',n,a);
    x('INSERT INTO best SELECT course,?,car,score,at FROM best WHERE name=? ON CONFLICT(course,name) DO UPDATE SET car=excluded.car,score=excluded.score,at=excluded.at WHERE excluded.score>best.score',n,a);
    x('INSERT INTO totals SELECT ?,pts,at FROM totals WHERE name=? ON CONFLICT(name) DO UPDATE SET pts=pts+excluded.pts,at=MAX(at,excluded.at)',n,a);
    x('UPDATE ghost SET name=? WHERE name=?',n,a);b.wipeName(a);return ok({})},
  ban:(b,q)=>{const n=named(q.name);if(!n)return no('invalid');b.x('INSERT OR IGNORE INTO bans VALUES(?)',n);b.wipeName(n);return ACTS.state(b)},
  unban:(b,q)=>{b.x('DELETE FROM bans WHERE name=?',String(q.name));return ACTS.state(b)},
  // a whole list, or with all:true every one of them
  clear:(b,q)=>{const x=b.x;if(q.all===true){for(const t of['fast','best','totals','ghost'])x(`DELETE FROM ${t}`);return ok({rows:[]})}if(!place(q))return no('invalid');
    if(q.by==='total')x('DELETE FROM totals');else{x(`DELETE FROM ${TABLES[q.by]} WHERE course=?`,q.course);x('DELETE FROM ghost WHERE by=? AND course=?',q.by,q.course)}return ok({rows:[]})},
  backup:b=>ok({format:'drifto-leaderboards',version:1,at:b.now(),fast:b.x('SELECT * FROM fast'),best:b.x('SELECT * FROM best'),totals:b.x('SELECT * FROM totals'),ghost:b.x('SELECT * FROM ghost')}),
  // puts a backup back in place of what is there. Everything is checked before anything is touched
  restore:(b,q)=>{const d=q.data,x=b.x,int=(v,hi)=>Number.isInteger(v)&&v>=0&&v<=hi,name=r=>r&&typeof r.name==='string'&&cleanName(r.name)===r.name&&r.name,base=r=>name(r)&&known.has(r.course)&&(r.car===''||carIds.has(r.car))&&int(r.at,1e14);
    if(d?.format!=='drifto-leaderboards'||d.version!==1||!['fast','best','totals','ghost'].every(k=>Array.isArray(d[k])&&d[k].length<=6000))return no('That file is not a leaderboard backup');
    if(!d.fast.every(r=>base(r)&&timeOk(r.ms/1000)&&int(r.ms,2e6))||!d.best.every(r=>base(r)&&int(r.score,1e8))||!d.totals.every(r=>name(r)&&int(r.pts,1e12)&&int(r.at,1e14))||!d.ghost.every(r=>base(r)&&Object.hasOwn(TABLES,r.by)&&int(r.ms,2e6)&&int(r.score,1e8)&&typeof r.f==='string'&&r.f.length<62000&&/^[A-Za-z0-9+/=]*$/.test(r.f)))return no('The backup has entries that are not valid. Nothing was changed');
    for(const t of['fast','best','totals','ghost'])x(`DELETE FROM ${t}`);for(const r of d.fast)x('INSERT OR REPLACE INTO fast VALUES(?,?,?,?,?)',r.course,r.name,r.car,r.ms,r.at);for(const r of d.best)x('INSERT OR REPLACE INTO best VALUES(?,?,?,?,?)',r.course,r.name,r.car,r.score,r.at);
    for(const r of d.totals)x('INSERT OR REPLACE INTO totals VALUES(?,?,?)',r.name,r.pts,r.at);for(const r of d.ghost)x('INSERT OR REPLACE INTO ghost VALUES(?,?,?,?,?,?,?,?)',r.by,r.course,r.name,r.car,r.ms,r.score,r.at,r.f);return ok({})},
  mech:(b,q)=>{b.keep('mech','mech',cleanMech(q.mech));return ACTS.state(b)},
  car:(b,q)=>{const r=readCar(q.car);if(r.bad)return no(r.bad[0]);const{id,...c}=r.car;if(!idOk(id))return no('invalid');if(!b.x("SELECT 1 FROM mods WHERE k=? AND kind='car'",id).length&&b.count('car')>=MAXCARS)return no(`There is room for ${MAXCARS} custom cars. Remove one first`);if(b.x("SELECT 1 FROM mods WHERE k=? AND kind<>'car'",id).length)return no('invalid');
    const f=b.pictures(id,q.art,ART,'cars');if(f)return no(f);b.keep(id,'car',c);return ACTS.state(b)},
  liv:(b,q)=>{const r=readLiv(q.liv);if(r.bad)return no(r.bad[0]);const{id,...l}=r.liv;if(!idOk(id))return no('invalid');if(!b.x("SELECT 1 FROM mods WHERE k=? AND kind='liv'",id).length&&b.count('liv')>=MAXLIVS)return no(`There is room for ${MAXLIVS} custom liveries. Remove one first`);if(b.x("SELECT 1 FROM mods WHERE k=? AND kind<>'liv'",id).length)return no('invalid');
    if(typeof q.art?.skin!=='string')return no('A livery needs its picture');const f=b.pictures(id,q.art,{skin:{w:SKIN,h:SKIN}});if(f)return no(f);b.keep(id,'liv',l);return ACTS.state(b)},
  drop:(b,q)=>{if(!idOk(q.id))return no('invalid');b.x('DELETE FROM mods WHERE k=?',q.id);b.x('DELETE FROM art WHERE id=?',q.id);return ACTS.state(b)},
};
