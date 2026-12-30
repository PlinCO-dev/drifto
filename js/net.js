// The line to an online room: one WebSocket, the room's clock, and getting back in when the line drops.
import {packCar,unpackCar,codeOk} from './netcode.js';
// one id per tab, kept over a reload, so a player who comes back gets the same seat
let id='';try{id=sessionStorage.getItem('touge-seat')||''}catch{}if(!/^[a-z0-9]{12,32}$/.test(id)){id=Array.from(crypto.getRandomValues(new Uint32Array(5)),v=>v.toString(36)).join('').slice(0,28).padEnd(12,'0');try{sessionStorage.setItem('touge-seat',id)}catch{}}
const GIVEUP=30000,H={msg(){},car(){},up(){},down(){},end(){}};
let ws=null,code='',off=0,seen=[],downAt=0,tries=0,timer=0,pinger=0,heardAt=0;
export const seat=()=>id;
export const on=h=>Object.assign(H,h);
export const now=()=>performance.now()+off; // the room's clock, ms
export const open=()=>ws?.readyState===1;
export const room=()=>code;
export async function create(){const r=await fetch('/api/room',{method:'POST'});const j=await r.json();if(!r.ok||!codeOk(j.code||''))throw Error(j.error||'no room');return j.code}
export function join(c){leave();code=c;downAt=performance.now();tries=0;dial()}
export function leave(){code='';clearTimeout(timer);clearInterval(pinger);const w=ws;ws=null;w?.close(1000,'bye')}
export const send=o=>{if(open())ws.send(JSON.stringify(o))};
export const sendCar=(c,t)=>{if(open()&&ws.bufferedAmount<400)ws.send(packCar(c,t))}; // a clogged line gets fewer messages, not a queue of old ones
const ping=()=>{if(performance.now()-heardAt>9000&&ws){const w=ws;lost(w);w.close();return}send({t:'ping',c:performance.now()})};
function dial(){const w=ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/api/room/${code}?id=${id}`);w.binaryType='arraybuffer';heardAt=performance.now();
  w.onopen=()=>{if(w!==ws)return;heardAt=performance.now();seen=[];for(let i=0;i<5;i++)setTimeout(()=>w===ws&&ping(),i*150);clearInterval(pinger);pinger=setInterval(ping,2000)};
  w.onmessage=e=>{if(w!==ws)return;heardAt=performance.now();if(typeof e.data!=='string'){const p=unpackCar(e.data);if(p)H.car(p);return}let m;try{m=JSON.parse(e.data)}catch{return}
    if(m.t==='pong'){const t=performance.now(),rtt=t-m.c;seen.push([rtt,m.s+rtt/2-t]);if(seen.length>12)seen.shift();off=seen.reduce((a,b)=>b[0]<a[0]?b:a)[1];return} // the quickest answer knows the time best
    if(m.t==='none'||m.t==='full'){leave();H.end(m.t);return}
    if(m.t==='room'&&downAt){downAt=0;tries=0;H.up()}H.msg(m)};
  w.onclose=e=>{if(w!==ws)return;if(e.code===4001){leave();H.end('elsewhere');return}lost(w)}}
function lost(w){if(w!==ws)return;ws=null;clearInterval(pinger);const t=performance.now();if(!downAt){downAt=t;H.down()}if(t-downAt>GIVEUP){code='';H.end('lost');return}timer=setTimeout(dial,Math.min(4000,300*2**tries++))}
