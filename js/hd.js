// The High def cars: art drawn three times as fine (tools/sheetcar.py, from the reference sheets in tools/sheets), fetched a car at a time when the setting is on.
// Each heading is coloured the first time it is seen, and only so many are kept, so a phone's memory stays in hand.
import {mk} from './canvas.js';import {artId} from './mods.js';
export const HD={on:false};export const canHD='DecompressionStream' in globalThis;
// the cars that have a reference sheet; any other keeps its ordinary art until it gets one
export const FINE_CARS=new Set(['ae86','rps13','s15','fd3s','ap1','jza80','r32','r34','bk','a90','a90_c','gc8','evo6','ant10','viper','s550','hcat','c6','z28','fox','ae86_k','rps13_k','s15_k','fd3s_k','jza80_k','r34_k']);
// which art a car wears: the Mk5 in bare carbon has drawings of its own, from its own sheet
export const artOf=(id,look='')=>id==='a90'&&!look.split('|')[1]?'a90_c':artId(id);
const files={cars:new Map(),garage:new Map(),podium:new Map()},ROOM={cars:8,garage:4,podium:2},queue=[];let busy=0;
const pump=()=>{while(busy<3&&queue.length){busy++;queue.shift()().finally(()=>{busy--;pump()})}};
async function fetchArt(set,id){let b;for(let k=0;k<2&&!b;k++)try{const r=await fetch(`assets/hd/${set}/${id}.bin`);if(r.ok)b=await r.arrayBuffer()}catch{}if(!b)throw Error('no art');
  const u=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(),h=new Uint16Array(u,0,10),n=h[0],m=h[1],[r,mid]=new Float32Array(u,20,2),at=28+m*4,pal=[],c=new Uint8Array(u,28,m*4),box=new Int16Array(u,at,n*4),off=[],nx=h[8],ny=h[9];let o=at+n*8+nx*ny;const H=new Uint8Array(u,at+n*8,nx*ny);
  for(let i=0;i<m;i++)pal.push([c[i*4],c[i*4+1],c[i*4+2],c[i*4+3]]);for(let f=0;f<n;f++){off.push(o);o+=box[f*4+2]*box[f*4+3]}if(o!==u.byteLength)throw Error('short art');return{n,pal,geo:{rim:[h[2],h[3]],ax:[h[4],h[5]],wz:h[6],rr:h[7],nx,ny,r:1/r,w:nx*r,d:ny*r,mid,h:H.slice(),top:Math.max(...H)/12},box,off,u}}
// the art of one car, or undefined while it is on its way
export function art(set,id){if(!FINE_CARS.has(id))return undefined;const M=files[set],a=M.get(id);if(a){if(a.d){M.delete(id);M.set(id,a)}return a.d}if(HD.on&&canHD)load(set,id).catch(()=>{});return undefined}
export function load(set,id){if(!FINE_CARS.has(id))return Promise.resolve();const M=files[set];let a=M.get(id);if(a)return a.p;a={};M.set(id,a);
  a.p=new Promise((ok,no)=>{queue.push(()=>fetchArt(set,id).then(d=>{a.d=d;for(const[k,v]of M){if(M.size<=ROOM[set])break;if(v.d&&v!==a)M.delete(k)}ok(d)},e=>{setTimeout(()=>M.get(id)===a&&M.delete(id),8000);no(e)}));pump()});a.p.catch(()=>{});return a.p}
// coloured headings, by car and look
const kept=new Map();let held=0;const MOST=1.7e7; // pixels: about 65 MB
let spent=0,tick=0;
export function newFrame(){spent=0;want.length=soon.length=0}
// how a heading is coloured and put on a canvas: js/assets.js hands these over
let stain,sheet;export const palette=(a,b)=>{stain=a;sheet=b};
// A background worker colours the headings a race needs. want: those on screen now; soon: the ones either side, ready before the car turns. Both are asked for afresh every picture.
const want=[],soon=[],out=new Map(),late=new Set();let hand,count=0,skins=[];
// liveries from the Boss settings: the painter has its own copy of the game and has to be told
export function teach(L){skins=L;hand?.postMessage({skins})}
function painter(){if(hand!==undefined)return hand;const quit=()=>{hand?.terminate();hand=null;out.clear()};
  try{hand=new Worker(new URL('./dye-worker.js',import.meta.url),{type:'module'})}catch{return hand=null}
  if(skins.length)hand.postMessage({skins});hand.onerror=quit;hand.onmessage=({data:m})=>{const o=out.get(m.n);out.delete(m.n);if(m.bad)return quit();if(o&&kept.get(o.key)===o.K&&!o.K.has(o.f))keep(o.key,o.K,o.f,{c:sheet(new ImageData(new Uint8ClampedArray(m.px),m.w,m.h)),x:o.x,y:o.y,w:m.w,h:m.h});hire()};return hand}
function hire(){while(hand&&out.size<2){const o=want.shift()||soon.shift();if(!o)return;if(o.K.has(o.f)||[...out.values()].some(p=>p.K===o.K&&p.f===o.f))continue;const[x,y]=o.d.box.subarray(o.f*4,o.f*4+2);out.set(++count,{...o,x,y});hand.postMessage({n:count,job:job(o.d,o.f,o.make)})}}
const job=(d,f,make)=>{const[x,y,w,h]=d.box.subarray(f*4,f*4+4);return make({w,h,pal:d.pal,ix:new Uint8Array(d.u,d.off[f],w*h).slice()},x,y,w,h,d.geo)};
// full: the headings nobody has looked at for longest go, a tenth at a time, whichever car they belong to. A car on screen always keeps one near enough to show
function keep(key,K,f,q){q.u=++tick;late.delete(key);K.set(f,q);held+=q.w*q.h;if(held>MOST){const all=[];for(const[k,M]of kept)for(const[i,v]of M)if(v!==q)all.push([v.u,k,M,i,v]);all.sort((a,b)=>a[0]-b[0]);
    for(const[,k,M,i,v]of all){if(held<=MOST*.9)break;held-=v.w*v.h;v.c.width=0;M.delete(i);if(!M.size&&M!==K)kept.delete(k)}}return q}
// make: describes the painting of one heading. hurry: a race is on, so leave it to the worker (without one, spend only a few milliseconds a picture on it) and show the nearest heading already painted meanwhile. The ordinary art is the last resort: a car that flashes from one to the other catches the eye
export function heading(set,id,look,f,make,hurry){const key=set+id+look;let K=kept.get(key);const d=art(set,id);if(!d&&!K){late.add(key);return null}
  if(!K)kept.set(key,K=new Map());
  const n=set==='cars'?96:set==='garage'?32:64,help=hurry&&d&&painter(),ask=(L,i)=>{if(!K.has(i))L.push({key,K,f:i,d,make})},near=m=>{for(let i=1;i<=m;i++)for(const s of[i,-i]){const e=K.get((f+s+n)%n);if(e){e.u=++tick;return e}}};
  let q=K.get(f);if(help){if(q){ask(soon,(f+1)%n);ask(soon,(f+n-1)%n)}else ask(want,f);hire()}if(q){q.u=++tick;return q}
  // a car whose art was here before the race gets its first heading at once, so it never starts out in the ordinary art
  if(help){q=near(48);if(q||spent>5||late.has(key))return q||null}
  else if(!d||hurry&&spent>5){q=near(spent>14?8:3);if(q)return q;if(!d||spent>40)return null}
  const t=performance.now(),[x,y,w,h]=d.box.subarray(f*4,f*4+4);q={c:sheet(stain(job(d,f,make))),x,y,w,h};spent+=performance.now()-t;return keep(key,K,f,q)}
// draws it with the cell's anchor (ax,ay) at x,y. k: pixels of art to a pixel of the ordinary art
export function put(g,q,k,ax,ay,x,y){const s=g.imageSmoothingEnabled,m=g.getTransform().a;g.imageSmoothingEnabled=Math.abs(m/k-Math.round(m/k))>.01;g.imageSmoothingQuality=m/k<.6?'high':'low';x=Math.round(x*m)/m;y=Math.round(y*m)/m;g.drawImage(q.c,x-ax+q.x/k,y-ay+q.y/k,q.w/k,q.h/k);g.imageSmoothingEnabled=s}
// a menu picture needs twice the dots to show it. Answers a context that still counts in the old ones
export function fine(c,w,h,k=2){k=HD.on?k:1;if(c.width!==w*k||c.height!==h*k){c.width=w*k;c.height=h*k}const g=c.getContext('2d');g.setTransform(k,0,0,k,0,0);return g}
