// Who has the game open right now, who is up for a race, and which rooms anybody may walk into. One of these for everyone.
// No Cloudflare in here, so test/hub.mjs can run it: io = {send(ws,text), close(ws,code,why), keep(code,room|null), soon(fn), now()}.
//   in:  me {name,car,up,open,look,busy} | invite {to} | no {to}
//   out: on {n,free} and, for whoever is looking at the online page, players [{p,name,car,up,busy}] and rooms [{code,host,course,mode,tuned,n,racing}]
//        invite {p,name,code,course,mode,n} | sent {to,ok,why} | no {name}
// A tab's id is its key to its seat in a room, so it never leaves here: other people only see a number, p.
import {FLEET} from '../js/data.js';
import {cleanName,nameOk} from '../js/rules.js';
import {SEATS} from '../js/netcode.js';
const STALE=12*60e3,HOME=12,PLAYERS=40,ROOMS=20,MINUTE=60e3,ASKED=10e3,SHY=2*MINUTE; // ms a room is believed without news; tabs from one address; longest lists; ms between two invites to the same person; ms an invite that was turned down keeps the same person from asking again
const int=(v,lo,hi,d)=>Number.isInteger(v)&&v>=lo&&v<=hi?v:d,obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
export class Hub{
  constructor(io,rooms=[]){this.io=io;this.on=new Map();this.rooms=new Map(rooms);this.shy=new Map()}
  roomOf(id){const now=this.io.now();for(const r of this.rooms.values())if(now-r.at<STALE&&r.ids.includes(id))return r;return null}
  get free(){return[...this.on.values()].filter(m=>m.open&&!this.roomOf(m.id))} // up for a race and not in a room already
  join(ws,id,from=''){for(const[o,m]of this.on)if(m.id===id){this.on.delete(o);this.io.close(o,4001,'replaced')}
    if(from&&[...this.on.values()].filter(m=>m.from===from).length>=HOME){this.io.close(ws,4002,'too many');return null}
    const used=new Set([...this.on.values()].map(m=>m.p));let p;do p=1000+Math.floor(Math.random()*9000);while(used.has(p)&&used.size<8000);
    const m={id,from,p,at:this.io.now(),name:'PLAYER '+String(p).slice(-3),car:0,up:0,open:false,look:false,busy:false};this.on.set(ws,m);this.news();return m}
  leave(ws){if(this.on.delete(ws))this.news()}
  // from the rooms themselves, never from players. ids: the tabs in it
  room(r){if(r.ids.length)this.rooms.set(r.code,{...r,at:this.io.now()});else if(!this.rooms.delete(r.code))return;this.io.keep(r.code,this.rooms.get(r.code)||null);this.news()}
  news(){if(this.due)return;this.due=true;this.io.soon(()=>{this.due=false;this.tell()})}
  tell(){const now=this.io.now();for(const[c,r]of this.rooms)if(now-r.at>=STALE){this.rooms.delete(c);this.io.keep(c,null)}
    const F=this.free,o={t:'on',n:this.on.size},short=JSON.stringify({...o,free:F.length});let rooms;
    for(const[ws,m]of this.on){if(!m.look){this.io.send(ws,short);continue}
      rooms??=[...this.rooms.values()].filter(r=>r.open&&r.ids.length<SEATS).sort((a,b)=>a.racing-b.racing||b.ids.length-a.ids.length).slice(0,ROOMS).map(r=>({code:r.code,host:r.host,course:r.course,mode:r.mode,tuned:r.tuned,n:r.ids.length,racing:r.racing}));
      this.io.send(ws,JSON.stringify({...o,free:F.length,players:F.filter(q=>q!==m).sort((a,b)=>a.busy-b.busy||b.at-a.at).slice(0,PLAYERS).map(({p,name,car,up,busy})=>({p,name,car,up,busy})),rooms}))}}
  flood(ws,m){const q=Math.floor(this.io.now()/10e3);if(m.q!==q){m.q=q;m.c=0}if(++m.c>30){this.io.close(ws,4003,'too fast');this.leave(ws);return true}return false}
  // returns the members whose details have changed
  text(ws,t){const m=this.on.get(ws);if(!m||t.length>1000||this.flood(ws,m))return;let o;try{o=obj(JSON.parse(t))}catch{return}const now=this.io.now();
    if(o.t==='me'){const n=cleanName(o.name),was=JSON.stringify(m);m.name=n&&nameOk(n)?n:'PLAYER '+String(m.p).slice(-3);m.car=int(o.car,0,FLEET.length-1,0);m.up=int(o.up,0,18,0);m.open=o.open===true;m.look=o.look===true;m.busy=o.busy===true;if(JSON.stringify(m)!==was)this.news();return[ws]}
    if(o.t==='invite'){const q=[...this.on].find(([,q])=>q.p===o.to),no=why=>this.io.send(ws,JSON.stringify({t:'sent',to:o.to,ok:false,why})),r=this.roomOf(m.id);
      if(!r)return no('room');if(r.ids.length>=SEATS)return no('full');if(!q||q[1]===m||!q[1].open||this.roomOf(q[1].id))return no('gone');const y=q[1];if(y.busy)return no('busy');
      const k=m.id+y.id;for(const[s,at]of this.shy)if(now>at)this.shy.delete(s);m.sent=(m.sent||[]).filter(x=>now-x<MINUTE);
      if(this.shy.has(k)||now-(y.asked||-1e9)<ASKED)return no('wait');if(m.sent.length>=8)return no('slow');m.sent.push(now);y.asked=now;y.by=m.p;
      this.io.send(q[0],JSON.stringify({t:'invite',p:m.p,name:m.name,code:r.code,course:r.course,mode:r.mode,n:r.ids.length}));this.io.send(ws,JSON.stringify({t:'sent',to:o.to,ok:true}));return[ws,q[0]]}
    if(o.t==='no'&&m.by===o.to){m.by=0;const q=[...this.on].find(([,q])=>q.p===o.to);if(q){this.shy.set(q[1].id+m.id,now+SHY);this.io.send(q[0],JSON.stringify({t:'no',name:m.name}))}return[ws]}}
}
