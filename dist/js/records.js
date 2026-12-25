// Drift records: always kept on this device, and shared with every player when the game's own server is there.
import {TOP,cleanName,nameOk} from './rules.js';
import {CARS,COURSES} from './data.js';
const KEY='touge-drift-records';let mine={},queue=[];
try{const o=JSON.parse(localStorage.getItem(KEY));if(o){mine=o.mine||{};queue=o.queue||[]}}catch{}
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify({mine,queue}))}catch{}};
export const board={all:null,mine:()=>mine}; // all: null until the server has answered
const put=(L,r)=>{const o=L.find(x=>x.name===r.name);if(o){if(r.score<=o.score)return false;L.splice(L.indexOf(o),1)}L.push(r);L.sort((a,b)=>b.score-a.score);L.length=Math.min(L.length,TOP);return L.includes(r)};
export const top=course=>[board.all?.[course]?.[0],mine[course]?.[0]].filter(Boolean).sort((a,b)=>b.score-a.score)[0]||null;
// records that came with a save code: checked, then merged into this device's list
export function merge(o){for(const c of COURSES)for(const r of Array.isArray(o?.[c.id])?o[c.id].slice(0,TOP):[]){const n=cleanName(r?.name);if(n&&nameOk(n)&&Number.isInteger(r.score)&&r.score>0&&r.score<1e8)put(mine[c.id]??=[],{name:n,car:CARS.some(k=>k.id===r.car)?r.car:'',score:r.score,at:+r.at||0})}keep()}
// save a run here; returns its place on this device's list, or 0
export function add(course,r){const L=mine[course]??=[];const row={name:r.name,car:r.car,score:r.score,at:r.at||Date.now()},ok=put(L,row);keep();return ok?L.indexOf(row)+1:0}
export function rename(course,from,to,score){const L=mine[course]||[],r=L.find(x=>x.name===from&&x.score===score);if(!r)return;L.splice(L.indexOf(r),1);put(L,{...r,name:to});keep()}
async function call(opt){if(location.protocol==='file:'||window!==window.top)return null;const c=new AbortController,t=setTimeout(()=>c.abort(),6000);
  try{const r=await fetch('api/records',{...opt,signal:c.signal});if(!r.ok||!/json/.test(r.headers.get('content-type')))return{bad:r.status};return await r.json()}catch{return null}finally{clearTimeout(t)}}
const take=o=>{if(o?.courses){board.all=o.courses;return true}return false};
export async function send(runs){if(runs)queue.push(...runs);queue=queue.slice(-24);keep();let ok=false;
  while(queue.length){const n=queue.slice(0,4),o=await call({method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runs:n})});if(take(o))ok=true;else if(o?.bad!==400)break;queue=queue.filter(r=>!n.includes(r));keep()}return ok}
export async function load(){if(queue.length&&await send())return true;return take(await call())}
