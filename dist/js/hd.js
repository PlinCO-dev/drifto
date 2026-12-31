// The High def cars: art drawn three times as fine (tools/sheetcar.py, from the reference sheets in tools/sheets), fetched a car at a time when the setting is on.
// Each heading is coloured the first time it is seen, and only so many are kept, so a phone's memory stays in hand.
import {mk} from './canvas.js';
export const HD={on:false};export const canHD='DecompressionStream' in globalThis;
// the cars that have a reference sheet; any other keeps its ordinary art until it gets one
export const FINE_CARS=new Set(['ae86','rps13','s15','fd3s','ap1','jza80','r32','r34','bk','a90','a90_c','gc8','evo6','ant10','viper','s550','hcat','c6','z28','fox','ae86_k','rps13_k','s15_k','fd3s_k','jza80_k','r34_k']);
// which art a car wears: the Mk5 in bare carbon has drawings of its own, from its own sheet
export const artOf=(id,look='')=>id==='a90'&&!look.split('|')[1]?'a90_c':id;
const files={cars:new Map(),garage:new Map(),podium:new Map()},ROOM={cars:8,garage:4,podium:2},queue=[];let busy=0;
const pump=()=>{while(busy<3&&queue.length){busy++;queue.shift()().finally(()=>{busy--;pump()})}};
async function fetchArt(set,id){let b;for(let k=0;k<2&&!b;k++)try{const r=await fetch(`assets/hd/${set}/${id}.bin`);if(r.ok)b=await r.arrayBuffer()}catch{}if(!b)throw Error('no art');
  const u=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(),h=new Uint16Array(u,0,10),n=h[0],m=h[1],[r,mid]=new Float32Array(u,20,2),at=28+m*4,pal=[],c=new Uint8Array(u,28,m*4),box=new Int16Array(u,at,n*4),off=[],nx=h[8],ny=h[9];let o=at+n*8+nx*ny;const H=new Uint8Array(u,at+n*8,nx*ny);
  for(let i=0;i<m;i++)pal.push([c[i*4],c[i*4+1],c[i*4+2],c[i*4+3]]);for(let f=0;f<n;f++){off.push(o);o+=box[f*4+2]*box[f*4+3]}if(o!==u.byteLength)throw Error('short art');return{n,pal,geo:{rim:[h[2],h[3]],ax:[h[4],h[5]],wz:h[6],rr:h[7],nx,ny,r:1/r,w:nx*r,d:ny*r,mid,h:H,top:Math.max(...H)/12},box,off,u}}
// the art of one car, or undefined while it is on its way
export function art(set,id){if(!FINE_CARS.has(id))return undefined;const M=files[set],a=M.get(id);if(a){if(a.d){M.delete(id);M.set(id,a)}return a.d}if(HD.on&&canHD)load(set,id).catch(()=>{});return undefined}
export function load(set,id){if(!FINE_CARS.has(id))return Promise.resolve();const M=files[set];let a=M.get(id);if(a)return a.p;a={};M.set(id,a);
  a.p=new Promise((ok,no)=>{queue.push(()=>fetchArt(set,id).then(d=>{a.d=d;for(const[k,v]of M){if(M.size<=ROOM[set])break;if(v.d&&v!==a)M.delete(k)}ok(d)},e=>{setTimeout(()=>M.get(id)===a&&M.delete(id),8000);no(e)}));pump()});a.p.catch(()=>{});return a.p}
// coloured headings, oldest thrown out first
const kept=new Map();let held=0;const MOST=1.7e7; // pixels: about 65 MB
let spent=0,mark=0;
export function newFrame(){spent=0}
// dye: paints one heading. hurry: a race is on, so spend only a few milliseconds a picture on it and show the nearest heading already painted meanwhile. The ordinary art is the last resort: a car that flashes from one to the other catches the eye
export function heading(set,id,look,f,dye,hurry){const key=set+id+look;let K=kept.get(key);const d=art(set,id);if(!d&&!K)return null;
  if(K){if(mark++%64===0){kept.delete(key);kept.set(key,K)}}else kept.set(key,K=new Map());
  let q=K.get(f);if(q)return q;const n=set==='cars'?96:set==='garage'?32:64;
  if(!d||hurry&&spent>5){for(let i=1;i<=(spent>14?8:3);i++)for(const s of[i,-i]){const e=K.get((f+s+n)%n);if(e)return e}if(!d||spent>40)return null}
  const t=performance.now(),[x,y,w,h]=d.box.subarray(f*4,f*4+4);q={c:dye({w,h,pal:d.pal,ix:new Uint8Array(d.u,d.off[f],w*h)},x,y,w,h,d.geo),x,y,w,h};spent+=performance.now()-t;K.set(f,q);held+=w*h;
  for(const[k,M]of kept){if(held<=MOST)break;if(k===key)continue;for(const v of M.values()){held-=v.w*v.h;v.c.width=0}kept.delete(k)}
  if(held>MOST*1.3){for(const[i,v]of K){if(held<=MOST||i===f)break;held-=v.w*v.h;v.c.width=0;K.delete(i)}}return q}
// draws it with the cell's anchor (ax,ay) at x,y. k: pixels of art to a pixel of the ordinary art
export function put(g,q,k,ax,ay,x,y){const s=g.imageSmoothingEnabled,m=g.getTransform().a;g.imageSmoothingEnabled=Math.abs(m/k-Math.round(m/k))>.01;g.imageSmoothingQuality='high';x=Math.round(x*m)/m;y=Math.round(y*m)/m;g.drawImage(q.c,x-ax+q.x/k,y-ay+q.y/k,q.w/k,q.h/k);g.imageSmoothingEnabled=s}
// a menu picture needs twice the dots to show it. Answers a context that still counts in the old ones
export function fine(c,w,h,k=2){k=HD.on?k:1;if(c.width!==w*k||c.height!==h*k){c.width=w*k;c.height=h*k}const g=c.getContext('2d');g.setTransform(k,0,0,k,0,0);return g}
