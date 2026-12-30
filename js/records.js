// Leaderboards: always kept on this device, and shared with every player when the game's own server is there.
// Per course the best drift score and the fastest time of each name, and per name the total of all drift points.
import {TOP,cleanName,nameOk,scoreOk,timeOk,msOf} from './rules.js';
import {FLEET,COURSES} from './data.js';
import {unpack} from './trace.js';
const KEY='touge-drift-records';let mine={},fast={},tot={},queue=[];const obj=o=>o&&typeof o==='object'&&!Array.isArray(o)?o:{};
try{const o=JSON.parse(localStorage.getItem(KEY));if(o){mine=obj(o.mine);fast=obj(o.fast);tot=obj(o.tot);queue=Array.isArray(o.queue)?o.queue:[];if(!o.tot)for(const L of Object.values(mine))for(const r of L)tot[r.name]=(tot[r.name]||0)+r.score}}catch{}
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify({mine,fast,tot,queue}))}catch{}};
// all, times, totals and ghosts are null until the server has answered
export const board={all:null,times:null,totals:null,ghosts:null,mine:()=>mine,fast:()=>fast,tot:()=>Object.entries(tot).map(([name,pts])=>({name,pts})).sort((a,b)=>b.pts-a.pts).slice(0,20)};
const better={score:(a,b)=>b.score-a.score,ms:(a,b)=>a.ms-b.ms};
const put=(L,r,by)=>{const f=better[by],o=L.find(x=>x.name===r.name);if(o){if(f(r,o)>=0)return false;L.splice(L.indexOf(o),1)}L.push(r);L.sort(f);L.length=Math.min(L.length,TOP);return L.includes(r)};
const first=(by,...L)=>L.filter(Boolean).sort(better[by])[0]||null;
export const top=course=>first('score',board.all?.[course]?.[0],mine[course]?.[0]);
export const fastest=course=>first('ms',board.times?.[course]?.[0],fast[course]?.[0]);
// for a save code
const lean=o=>Object.fromEntries(Object.entries(o).map(([k,L])=>[k,L.map(({at,...r})=>r)])); // dates are left out to keep the code short
export const dump=()=>({...lean(mine),_fast:lean(fast),_tot:tot});
// records that came with a save code: checked, then merged into this device's list
export function merge(o){o=obj(o);const rows=L=>Array.isArray(L)?L.slice(0,TOP):[],base=r=>{const n=cleanName(r?.name);return n&&nameOk(n)?{name:n,car:FLEET.some(k=>k.id===r.car)?r.car:'',at:+r.at||0}:null};
  for(const c of COURSES){for(const r of rows(o[c.id])){const b=base(r);if(b&&Number.isInteger(r.score)&&r.score>0&&r.score<1e8)put(mine[c.id]??=[],{...b,score:r.score},'score')}for(const r of rows(obj(o._fast)[c.id])){const b=base(r);if(b&&Number.isInteger(r.ms)&&timeOk(r.ms/1000))put(fast[c.id]??=[],{...b,ms:r.ms},'ms')}}
  for(const[k,v]of Object.entries(obj(o._tot)).slice(0,100)){const n=cleanName(k);if(n&&nameOk(n)&&Number.isInteger(v)&&v>0&&v<1e10)tot[n]=Math.max(tot[n]||0,v)}keep()}
// save a run here; returns its places on this device's lists, 0 when it is not on one
export function add(course,r){const b={name:r.name,car:r.car,at:r.at||Date.now()},o={place:0,quick:0};
  if(r.score&&(!r.secs||scoreOk(r.score,r.secs))){const L=mine[course]??=[],row={...b,score:r.score};if(put(L,row,'score'))o.place=L.indexOf(row)+1;if(r.secs)tot[r.name]=(tot[r.name]||0)+r.score}
  if(timeOk(r.secs)){const L=fast[course]??=[],row={...b,ms:msOf(r.secs)};if(put(L,row,'ms'))o.quick=L.indexOf(row)+1}keep();return o}
export function rename(r,to){const from=r.name;for(const[S,by,v]of[[mine,'score',r.score],[fast,'ms',msOf(r.secs)]]){const L=S[r.course]||[],x=L.find(x=>x.name===from&&x[by]===v);if(x){L.splice(L.indexOf(x),1);put(L,{...x,name:to},by)}}
  if(from!==to&&tot[from]&&scoreOk(r.score,r.secs)){tot[to]=(tot[to]||0)+r.score;if(!((tot[from]-=r.score)>0))delete tot[from]}keep()}
async function call(path,opt){if(location.protocol==='file:'||window!==window.top)return null;const c=new AbortController,t=setTimeout(()=>c.abort(),8000);
  try{const r=await fetch('api/'+path,{...opt,signal:c.signal});if(!r.ok||!/json/.test(r.headers.get('content-type')))return{bad:r.status};return await r.json()}catch{return null}finally{clearTimeout(t)}}
const take=o=>{if(o?.courses){board.all=o.courses;board.times=o.times||{};board.totals=o.totals||[];board.ghosts=o.ghosts||null;return true}return false};
export async function send(runs){if(runs)queue.push(...runs);queue=queue.slice(-24);keep();let ok=false;
  while(queue.length){const n=queue.slice(0,4),o=await call('records',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runs:n})});if(take(o))ok=true;else if(o?.bad!==400&&o?.bad!==413)break;queue=queue.filter(r=>!n.includes(r));keep()}return ok}
export async function load(){if(queue.length&&await send())return true;return take(await call('records'))}
// the leader's run on a course, by 'time' or 'drift'. Fetched again only when the board says there is a newer one.
const got=new Map();
export async function ghost(course,by){if(!board.ghosts)await load();const v=board.ghosts?.[by]?.[course];if(!v)return null;const k=by+course,h=got.get(k);if(h?.v===v)return h.g;
  const o=await call(`ghost?course=${course}&by=${by}`),tr=o?.f&&unpack(o.f);if(!tr||!FLEET.some(c=>c.id===o.car))return null;const g={name:cleanName(o.name),car:o.car,ms:o.ms,score:o.score,tr};got.set(k,{v,g});return g}
