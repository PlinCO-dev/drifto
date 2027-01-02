// Brings in what was set in the Boss settings: what is published for everybody, from the server, and what is on trial on this
// device only, from its own storage.
import {addCar,addLivery,dropLivery,readCar,readLiv} from './mods.js';
import {cleanMech,isPlain,setMech} from './mech.js';import {loadSprite} from './sprite.js';import {teach} from './hd.js';import {LIVERIES} from './liveries.js';
const KEY='touge-drift-boss';
// pub: for everybody. mine: trials here; mech is null when none is on. Their pictures are kept as data addresses
export const pub={mech:cleanMech(),cars:[],livs:[]},mine={mech:null,cars:[],livs:[]};
try{const o=JSON.parse(localStorage.getItem(KEY));if(o){if(o.mech)mine.mech=cleanMech(o.mech);for(const[k,f,n]of[['cars',readCar,'car'],['livs',readLiv,'liv']])for(const q of Array.isArray(o[k])?o[k]:[]){const{art,...v}=q,r=f(k==='cars'?{...v,format:'drifto-car',version:1}:v);if(r[n]?.id)mine[k].push({...r[n],art:art||{}})}}}catch{}
// false when it does not fit
export function keepMine(){try{localStorage.setItem(KEY,JSON.stringify(mine));return true}catch{return false}}
export const trialMech=()=>!!mine.mech;
// online everybody drives by the published mechanics
export const useMech=online=>setMech(online||!mine.mech?pub.mech:mine.mech);
export const urls=(id,art)=>Object.fromEntries(Object.entries(art||{}).map(([k,v])=>[k,typeof v==='string'?v:`api/art?id=${id}&kind=${k}&v=${v}`]));
export const carIn=q=>{const{art,...c}=q;return addCar(c,urls(c.id,art))};
// resolves once its picture is here; a livery that does not load is taken out again
export function livIn(q){const L=addLivery(q);return loadSprite(urls(q.id,q.art).skin).then(s=>{if(!s.pal)throw Error('no palette');L.paint(s)}).catch(e=>{if(LIVERIES[q.id]===L)dropLivery(q.id);throw e})}
export const tellPainter=()=>teach(Object.entries(LIVERIES).filter(([,L])=>L.custom&&L.sheet&&!L.tmp).map(([id,L])=>({id,name:L.name,cost:0,sheet:L.sheet})));
export let ready=Promise.resolve();
export function take(o){for(const k of['cars','livs'])pub[k]=Array.isArray(o?.[k])?o[k]:[];pub.mech=cleanMech(o?.mech)}
async function ask(){if(location.protocol==='file:')return null;const c=new AbortController,t=setTimeout(()=>c.abort(),4000);
  try{const r=await fetch('api/mods',{signal:c.signal});if(r.ok&&/json/.test(r.headers.get('content-type')))return await r.json()}catch{}finally{clearTimeout(t)}
  try{return await(await caches.match('api/mods'))?.json()}catch{return null}} // a slow line: what came last time (sw.js keeps it)
export async function fetchMods(){take(await ask());
  for(const q of[...pub.cars,...mine.cars])try{carIn(q)}catch(e){console.error(e)}
  const wait=[...pub.livs,...mine.livs].map(q=>livIn(q).catch(()=>console.warn('Livery missing:',q.name)));
  ready=Promise.race([Promise.all(wait),new Promise(r=>setTimeout(r,8000))]).then(tellPainter);useMech(false)}
