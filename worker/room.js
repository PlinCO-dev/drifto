// One online room: up to six people, who hosts, what they drive, and the race they are in. It relays car positions and
// never works them out. No Cloudflare in here, so test/room.mjs can run it: io = {send(ws,data), close(ws,code,why), keep(state), now(), list(what the hub may know)}.
//   in:  me {name,car,paint,liv,parts,ready} | set {course,mode,tuned,open} (host) | go (host) | loaded | done {secs,score} | mark {run,m} (duel) | out | say {k} | ping {c} | 48 bytes: my car
//   out: room | load | start {at} | done | run {run,at,marks} and marks {marks,left} (duel) | over | say {seat,k} | pong | full | 48 bytes with the sender's seat in front
import {FLEET,COURSES,PAINTS} from '../js/data.js';
import {cleanParts,tuneOf} from '../js/tuner.js';
import {cleanName,nameOk} from '../js/rules.js';
import {SEATS,SIZE} from '../js/netcode.js';
import {SAYINGS,SAY_GAP} from '../js/chat.js';
const LOAD=30000,COUNT=4200,TAIL=46000,GONE=10000,FLOOD=90,DUEL=150000,LATE=12000,SWAP=1800,RETELL=300e3; // ms: to load a course, from "go" to green, for the rest to finish after the first, before a lost racer no longer holds up the end; messages a second. A duel: longest run, how long the second mark is waited for, a look at the marks before the runs swap. How often the hub is reminded of a room where nothing changes
const int=(v,lo,hi,d)=>Number.isInteger(v)&&v>=lo&&v<=hi?v:d,obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
export const freshRoom=(code,now)=>({code,made:now,host:null,course:0,mode:'race',tuned:true,open:false,phase:'lobby',n:0,run:0,by:0,at:0,first:0,race:[]});
export class Lobby{
  constructor(state,io){this.s=state;this.io=io;this.on=new Map()} // on: socket -> member
  get all(){return[...this.on.values()].sort((a,b)=>a.at-b.at)}
  get host(){const L=this.all;return L.find(m=>m.id===this.s.host)||L[0]} // whoever made the room, or while they are away the one who has been here longest
  // a duel is for two at a time: of those who are ready, and the host, the two who have waited longest since their last one
  get pair(){const h=this.host;return this.all.filter(m=>m.ready||m===h).sort((a,b)=>(a.duel||0)-(b.duel||0)||(b===h)-(a===h)||a.at-b.at).slice(0,2)}
  marks(){return[0,1].map(q=>this.s.race.map(r=>r.marks[q]??0))}
  duelTick(now,here){const s=this.s,L=s.race,left=L.find(r=>r.out||!here.has(r.id)&&now-r.gone>=GONE),in_=L.every(r=>r.marks.length>s.run);
    if(!left&&!in_&&!(s.first&&now>s.first+LATE)&&now<s.at+DUEL)return;
    if(!left)for(const r of L)while(r.marks.length<=s.run)r.marks.push(0);
    if(!left&&s.run===0){s.run=1;s.first=0;s.at=now+COUNT+SWAP;this.tell({t:'run',n:s.n,run:1,at:s.at,marks:this.marks()});this.io.keep(s);return}
    this.tell({t:'marks',n:s.n,marks:this.marks(),left:left?.seat});s.phase='lobby';s.race=[];this.tell({t:'over',n:s.n});this.io.keep(s);this.news()}
  tell(o,but){const t=typeof o==='string'?o:JSON.stringify(o);for(const ws of this.on.keys())if(ws!==but)this.io.send(ws,t)}
  // what the hub hears: only a change, or a reminder now and then
  list(){const s=this.s,now=this.io.now(),o={code:s.code,open:!!s.open,host:this.host?.name||'',course:s.course,mode:s.mode,tuned:s.tuned,racing:s.phase!=='lobby',ids:this.all.map(m=>m.id)},t=JSON.stringify(o);if(t===this.listed&&now-this.listedAt<RETELL)return;this.listed=t;this.listedAt=now;this.io.list?.(o)}
  news(){this.list();const s=this.s,h=this.host,P=this.all.map(m=>({seat:m.seat,name:m.name,car:m.car,paint:m.paint,liv:m.liv,fit:m.fit,ready:m.ready,racing:s.race.some(r=>r.id===m.id&&!r.done&&!r.out)}));
    for(const[ws,m]of this.on)this.io.send(ws,JSON.stringify({t:'room',code:s.code,you:m.seat,host:h?.seat,course:s.course,mode:s.mode,tuned:s.tuned,open:!!s.open,pair:s.mode==='duel'?this.pair.map(m=>m.seat):undefined,phase:s.phase,n:s.n,in:s.race.some(r=>r.id===m.id&&!r.out),players:P}))}
  join(ws,id){for(const[o,m]of this.on)if(m.id===id){this.on.delete(o);this.io.close(o,4001,'replaced')} // the same person back again: the old line is dead
    const was=this.s.race.find(r=>r.id===id),used=new Set([...this.all.map(m=>m.seat),...this.s.race.filter(r=>r.id!==id&&this.s.phase!=='lobby').map(r=>r.seat)]);let seat=was&&!used.has(was.seat)?was.seat:-1;for(let i=0;i<SEATS&&seat<0;i++)if(!used.has(i))seat=i;
    if(this.on.size>=SEATS||seat<0){this.io.send(ws,'{"t":"full"}');this.io.close(ws,4002,'full');return null}
    if(was)was.gone=0;const missed=was&&this.s.phase==='race'?this.s.race.filter(r=>r.done):[];if(!this.s.host){this.s.host=id;this.io.keep(this.s)}
    const m={id,seat,at:this.io.now(),name:'PLAYER '+(seat+1),car:0,paint:0,liv:'',fit:'',parts:{},ready:false};this.on.set(ws,m);this.news();for(const r of missed)this.io.send(ws,JSON.stringify({t:'done',seat:r.seat,secs:r.done,score:r.score}));if(was&&this.s.phase==='race'&&this.s.run)this.io.send(ws,this.second());return m}
  second(){const s=this.s;return JSON.stringify({t:'run',n:s.n,run:s.run,at:s.at,marks:this.marks()})}
  leave(ws){const m=this.on.get(ws);if(!m)return;this.on.delete(ws);const r=this.s.race.find(r=>r.id===m.id);if(r)r.gone=this.io.now();this.tick();this.news()}
  // deadlines are looked at whenever anything arrives; everybody pings every two seconds
  tick(){this.list();const s=this.s,now=this.io.now(),here=new Set(this.all.map(m=>m.id)),busy=s.race.filter(r=>!r.out&&!r.done&&(here.has(r.id)||now-r.gone<GONE));
    if(s.phase==='load'&&(busy.every(r=>r.loaded)||now>s.by)){s.phase='race';s.at=now+COUNT;s.first=0;this.tell({t:'start',n:s.n,at:s.at});this.io.keep(s)}
    else if(s.phase==='race'&&s.mode==='duel')this.duelTick(now,here);
    else if(s.phase==='race'&&now>s.at&&(!busy.length||s.first&&now>s.first+TAIL)){s.phase='lobby';s.race=[];this.tell({t:'over',n:s.n});this.io.keep(s);this.news()}}
  data(ws,b){const m=this.on.get(ws);if(!m||b.byteLength!==SIZE||this.s.phase!=='race'||!this.s.race.some(r=>r.id===m.id&&!r.out))return this.flood(ws,m);if(this.flood(ws,m))return;new Uint8Array(b)[0]=m.seat;for(const o of this.on.keys())if(o!==ws)this.io.send(o,b)}
  flood(ws,m){if(!m)return true;const q=Math.floor(this.io.now()/1000);if(m.q!==q){m.q=q;m.c=0}if(++m.c>FLOOD){this.io.close(ws,4003,'too fast');this.leave(ws);return true}return false}
  // returns true when what is known about the member has changed
  text(ws,t){const m=this.on.get(ws);if(!m||t.length>2000||this.flood(ws,m))return;let o;try{o=obj(JSON.parse(t))}catch{return}const s=this.s,me=s.race.find(r=>r.id===m.id&&!r.out),boss=this.host===m;let ch=false;
    if(o.t==='ping')this.io.send(ws,JSON.stringify({t:'pong',c:o.c,s:this.io.now()}));
    else if(o.t==='me'){const n=cleanName(o.name);m.name=n&&nameOk(n)?n:'PLAYER '+(m.seat+1);m.car=int(o.car,0,FLEET.length-1,0);m.paint=int(o.paint,0,PAINTS.length-1,0);m.liv=/^[a-z0-9_-]{0,24}$/i.test(o.liv)?o.liv:'';m.fit=/^[a-z]{0,12}\.[a-z]{0,12}\.[01]$/.test(o.fit)?o.fit:'';
      m.parts=cleanParts(FLEET[m.car].id,Object.fromEntries(Object.entries(obj(o.parts)).filter(([,v])=>int(v,0,3,0))));m.ready=!!o.ready;ch=true;this.news()}
    else if(o.t==='set'&&boss&&s.phase==='lobby'){s.course=int(o.course,0,COURSES.length-1,s.course);if(o.mode==='race'||o.mode==='drift'||o.mode==='duel')s.mode=o.mode;if(typeof o.tuned==='boolean')s.tuned=o.tuned;if(typeof o.open==='boolean')s.open=o.open;this.io.keep(s);this.news()}
    else if(o.t==='go'&&boss&&s.phase==='lobby'){const vs=s.mode==='duel',L=vs?this.pair:this.all.filter(q=>q.ready||q===m);if(L.length>1){for(let i=L.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[L[i],L[j]]=[L[j],L[i]]}
        if(!vs&&s.tuned)L.sort((a,b)=>tuneOf(a.parts)-tuneOf(b.parts)); // fewest upgrades at the front; between equals it is the luck of the draw
        s.phase='load';s.n++;s.run=0;if(vs)for(const q of L)q.duel=this.io.now();s.by=this.io.now()+LOAD;s.race=L.map(q=>({id:q.id,seat:q.seat,loaded:false,done:0,out:false,gone:0,marks:[]}));for(const q of vs?L:this.all)q.ready=false;ch='all';this.io.keep(s);
        this.tell({t:'load',n:s.n,course:s.course,mode:s.mode,tuned:s.tuned,players:L.map(({seat,name,car,paint,liv,fit,parts})=>({seat,name,car,paint,liv,fit,parts}))});this.news()}}
    else if(o.t==='say'){const k=int(o.k,0,SAYINGS.length-1,-1),now=this.io.now();if(k>=0&&!(now-m.said<SAY_GAP)){m.said=now;this.tell({t:'say',seat:m.seat,k})}} // a number from the list, never text
    else if(o.t==='loaded'&&me){me.loaded=true;if(s.phase==='race'){this.io.send(ws,JSON.stringify({t:'start',n:s.n,at:s.at}));if(s.run)this.io.send(ws,this.second())}}
    else if(o.t==='mark'&&me&&s.mode==='duel'&&s.phase==='race'&&o.run===s.run&&me.marks.length===s.run){me.marks.push(int(o.m,0,100,0));s.first||=this.io.now();this.io.keep(s)}
    else if(o.t==='done'&&me&&!me.done&&s.mode!=='duel'&&s.phase==='race'&&o.secs>5&&o.secs<3600){me.done=o.secs;me.score=int(o.score,0,1e8,0);s.first||=this.io.now();this.tell({t:'done',seat:m.seat,secs:o.secs,score:me.score});this.io.keep(s);this.news()}
    else if(o.t==='out'&&me){me.out=true;this.io.keep(s);this.news()}
    this.tick();return ch}
}
