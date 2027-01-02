// Saved progress: points, upgrades, career, records of choices. Everything read back is checked, so a damaged or edited
// save can never break the game, and a second copy is kept in case the first is lost.
import {CARS,FLEET,COURSES,PAINTS} from './data.js';import {KITS,mineCar,EDGE,drawEdge,early,runsDone} from './diehard.js';
import {UPGRADES,cleanParts,kitted,blown} from './tuner.js';import {soundFor} from './turbo.js';
import {LIVERIES,forCar} from './liveries.js';
import {DIALS,has} from './dials.js';
import {ITEMS,worn} from './wheels.js';
import {cleanName,nameOk} from './rules.js';
export const KEY='touge-drift-1';const BAK=KEY+'-backup';
export const fresh=()=>({v:3,mode:'race',course:0,tier:1,rivals:3,stage:0,mvol:7,svol:8,talk:1,ghost:true,autoGas:true,tilt:false,tilts:{},avail:false,full:true,hd:false,tcs:1,eb:7,cars:[0,3,7,8],paints:[0,1,2,3],names:['','','',''],group:'make',best:{},pts:0,earned:0,parts:{},gates:{},career:{},last:{},wins:{},livs:{},wear:{},golds:{},dials:[],dial:{},run:1,purse:0,gear:[],fit:{},fin:false,kits:[],edge:{},early:0,mk5:false,at:0});
const int=(v,lo,hi,d)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,Math.floor(v))):d,obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
export function clean(o){const f=fresh(),s=fresh();o=obj(o);
  for(const k of['ghost','autoGas','tilt','avail','full','hd','fin','mk5'])if(typeof o[k]==='boolean')s[k]=o[k];
  if(['race','drift','time'].includes(o.mode))s.mode=o.mode;if(o.group==='speed')s.group='speed';
  s.course=int(o.course,0,COURSES.length-1,f.course);s.tier=int(o.tier,1,3,COURSES[s.course].diff);s.rivals=int(o.rivals,0,5,3);s.stage=int(o.stage,0,COURSES.length-1,0);s.mvol=int(o.mvol,0,10,o.music===false?0:7);s.svol=int(o.svol,0,10,o.sfx===false?0:8);s.talk=o.talk===false?0:int(o.talk,0,2,1);s.eb=int(o.eb,1,10,7);s.tcs=int(o.tcs,0,2,o.assist===0?0:1);
  if(Array.isArray(o.kits))s.kits=[...new Set(o.kits)].filter(k=>KITS.includes(k)); // cars won, in the order they came
  for(let i=0;i<4;i++){const k=int(o.cars?.[i],0,FLEET.length-1,f.cars[i]);s.cars[i]=mineCar(s,k)?k:f.cars[i];s.paints[i]=int(o.paints?.[i],0,PAINTS.length-1,f.paints[i]);const n=cleanName(o.names?.[i]);s.names[i]=n&&nameOk(n)?n:''}
  for(const[k,v]of Object.entries(obj(o.tilts)).slice(0,40)){const n=cleanName(k);if(n&&nameOk(n)&&typeof v==='boolean')s.tilts[n]=v} // tilt steering, by player name
  s.pts=int(o.pts,0,1e9,0);s.at=int(o.at,0,1e14,0);
  for(const c of FLEET){const q=cleanParts(c.id,obj(obj(o.parts)[c.id]));if(Object.keys(q).length)s.parts[c.id]=q;const g=obj(o.gates)[c.id];if(g&&q.boost&&!blown(c)&&soundFor(c.as||c.id,q.boost,g,kitted(c))===g)s.gates[c.id]=g} // gates: the turbo sound chosen for each car
  {let was=s.pts;for(const p of Object.values(s.parts))for(const k in p)for(let i=0;i<p[k];i++)was+=UPGRADES[k].cost[i];s.earned=int(o.earned,0,1e10,was)} // older saves: what is left plus what was spent
  for(const c of COURSES){const n=int(obj(o.career)[c.id],1,3,0);if(n)s.career[c.id]=n;const l=int(obj(o.last)[c.id],1,3,0);if(l)s.last[c.id]=l} // best place, top three only; last: the same for the run before this one
  for(const c of FLEET){const w=int(obj(o.wins)[c.id],0,(1<<COURSES.length)-1,0);if(w)s.wins[c.id]=w; // stages won in each car, one bit per stage
    const h=obj(o.livs)[c.id],q=Array.isArray(h)?[...forCar(c.id).filter(k=>h.includes(k)),...h.filter(k=>LATE(k)&&!LIVERIES[k]).slice(0,40)]:[];if(q.length)s.livs[c.id]=q;const k=obj(o.wear)[c.id];if(k==='gold'||k==='plain'||k==='diehard'||q.includes(k)||LATE(k))s.wear[c.id]=k;if(obj(o.golds)[c.id]===true)s.golds[c.id]=true} // golds: cars whose golden ceremony has been shown
  if(Array.isArray(o.dials))s.dials=Object.keys(DIALS).filter(k=>DIALS[k].cost&&o.dials.includes(k));for(const c of FLEET){const k=obj(o.dial)[c.id];if(typeof k==='string'&&Object.hasOwn(DIALS,k)&&has(s,k))s.dial[c.id]=k} // gauges: bought ones, and which each car has
  s.run=int(o.run,1,99,1);if(s.run>1){s.fin=true;s.purse=int(o.purse,0,1e10,0)} // times through the career; the wheel shop opens on the second
  if(Array.isArray(o.gear))s.gear=ITEMS.filter(k=>o.gear.includes(k));for(const c of FLEET){const f=obj(obj(o.fit)[c.id]),q=worn({gear:s.gear,fit:{x:f}},'x');if(q.w||q.s||q.big)s.fit[c.id]=q}
  {const t=obj(obj(o.best)['ebisu:lap']).t;if(t>15&&t<6000)s.best['ebisu:lap']={t}} // best practice lap
  if(o.v===3)COURSES.forEach((_,i)=>{const t=obj(obj(o.best)[i+':time']).t;if(t>5&&t<6000)s.best[i+':time']={t}});
  for(const k of s.kits)s.edge[k]=int(obj(o.edge)[k],EDGE[0],EDGE[1],drawEdge()); // how much faster each won car is, drawn once
  s.early=o.early===undefined?early(runsDone(s),s.kits.length):int(o.early,0,KITS.length,0); // cars won before the rule changed
  return late(o,s)}
// Cars and liveries from the Boss settings come over the line. When one is missing today, what was bought for it stays in the save.
function late(o,s){let n=0;for(const[k,v]of Object.entries(obj(o.parts)))if(LATE(k)&&!FLEET.some(c=>c.id===k)&&n++<40){const q={};for(const p in UPGRADES){const l=int(obj(v)[p],0,3,0);if(l)q[p]=l}if(Object.keys(q).length)s.parts[k]=q}return s}
const LATE=k=>typeof k==='string'&&/^x[a-z0-9]{2,20}$/.test(k);
const get=k=>{try{const o=JSON.parse(localStorage.getItem(k));return o&&typeof o==='object'?o:null}catch{return null}};
export const raw=get(KEY)||get(BAK);
export function store(s){s.at=Date.now();const t=JSON.stringify(s);try{localStorage.setItem(KEY,t);localStorage.setItem(BAK,t);return true}catch{return false}}
// ask the browser not to clear the save when it runs short of space
export const keepSafe=()=>navigator.storage?.persist?.().catch(()=>{});
// A save as text, to move it to another phone or browser: DRIFTO2.<length>.<checksum>.<data>. It is squeezed small, because phone
// clipboards and keyboards cut long text short, and uses only letters, digits, - and _, which chat apps leave alone.
// The older DRIFTO1 codes still load.
const pipe=async(b,S)=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(S)).arrayBuffer());
const sum=t=>{let h=2166136261;for(let i=0;i<t.length;i++)h=Math.imul(h^t.charCodeAt(i),16777619);return(h>>>0).toString(36)};
const bytes=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
export async function pack(s,records){const o={save:s,records};let b=new TextEncoder().encode(JSON.stringify(o)),z='p';try{b=await pipe(b,new CompressionStream('deflate'));z='z'}catch{} // old browsers: not squeezed
  let t='';for(let i=0;i<b.length;i+=8192)t+=String.fromCharCode(...b.subarray(i,i+8192));t=z+btoa(t).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');return`DRIFTO2.${t.length}.${sum(t)}.${t}`}
// Finds a code anywhere in the text, whatever was pasted around it, and even if it was pasted twice.
// Returns {save,records}, or {why:'empty'|'none'|'cut'|'bad',got,of}.
export async function unpack(t){t=String(t).replace(/[^\w.+/=-]+/g,'');if(!t)return{why:'empty'};let fail={why:'none'};
  for(const p of t.split(/(?=DRIFTO[12]\.)/i)){let o=null;const m=/^DRIFTO2\.(\d+)\.([a-z0-9]+)\.([\w-]*)/i.exec(p);
    try{if(m){const n=+m[1],d=m[3].slice(0,n);if(d.length<n){fail={why:'cut',got:d.length,of:n};continue}if(sum(d)!==m[2].toLowerCase()){fail={why:'bad'};continue}
        let b=bytes(d.slice(1).replace(/-/g,'+').replace(/_/g,'/'));if(d[0]==='z')b=await pipe(b,new DecompressionStream('deflate'));o=JSON.parse(new TextDecoder().decode(b))}
      else if(/^DRIFTO2/i.test(p))fail={why:'cut'};
      else if(/^DRIFTO1\./i.test(p)){fail={why:'cut'};o=JSON.parse(atob(/^[A-Za-z0-9+/]*={0,2}/.exec(p.slice(8))[0]))}}catch{fail={why:m?'bad':'cut'}}
    if(o&&typeof o==='object'&&o.save)return{save:clean(o.save),records:obj(o.records)}}
  return fail}
