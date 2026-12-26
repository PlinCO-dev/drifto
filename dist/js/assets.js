import {ATLAS} from './atlas.js';
import {CARS} from './data.js';
import {tint} from './tint.js';
import {loadSprite} from './sprite.js';import {GLYPHS} from './glyphs.js';
const img=src=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>no(new Error('missing '+src));i.src=src});
export const A={cars:{}};export const CELL=132,GRID=12,FR=96,AX=56,AY=67;
export async function loadAssets(prog){let n=0;const tot=CARS.length+3,tick=v=>{prog?.(++n/tot);return v};
  await Promise.all([img('assets/props.png').then(i=>{A.props=tick(i)}),(document.fonts?.load('16px DotGothic16','峠ア0')||Promise.resolve()).catch(()=>{}).then(tick),...CARS.map(c=>loadSprite(`assets/cars/${c.id}.png`).then(i=>{A.cars[c.id]=tick(i)}))])}
const cache=new Map(),rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
// sprites store paint as brightness steps; give them a colour
function dye(src,hex,x0=0,y0=0,w=src.w,h=src.h){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),im=new ImageData(w,h),d=im.data,p=tint(rgb(hex)),q=tint(rgb(hex).reduce((a,b)=>a+b)<220?[214,170,60]:[42,44,54]);
  const pal=src.pal.map(v=>{const t=v[3]<255?null:v[1]===0?p[v[0]]:v[0]===0?q[v[1]]:null;return t?[t[0],t[1],t[2],255]:v});
  for(let y=0,o=0;y<h;y++)for(let x=0,i=(y+y0)*src.w+x0;x<w;x++,i++,o+=4){const v=pal[src.ix[i]];d[o]=v[0];d[o+1]=v[1];d[o+2]=v[2];d[o+3]=v[3]}
  const put=()=>g.putImageData(im,0,0);put();c.addEventListener('contextrestored',put);return c} // a phone short of memory can empty a canvas: fill it again
export function carSheet(id,hex){const k=id+hex;if(cache.has(k))return cache.get(k);if(cache.size>11)cache.delete(cache.keys().next().value);const c=dye(A.cars[id],hex);cache.set(k,c);return c}
// garage turntable: large sprites, fetched when first needed
const big={},bigDye=new Map();const BW=204,BH=216;
export function drawBig(g,id,hex,a){const b=big[id]??=(()=>{const o={};loadSprite(`assets/garage/${id}.png`).then(i=>{o.i=i},()=>{});return o})();if(!b.i){drawCar(g,carSheet(id,hex),a,88,120);return}
  const k=id+hex;let s=bigDye.get(k);if(!s){if(bigDye.size>5)bigDye.delete(bigDye.keys().next().value);bigDye.set(k,s=dye(b.i,hex))}const f=((Math.round(a/(Math.PI*2)*32)%32)+32)%32;g.drawImage(s,(f%8)*BW,(f>>3)*BH,BW,BH,0,0,BW,BH)}
// one still of a car, for lists: only that frame is painted
export function drawThumb(g,id,hex,a){const f=frameOf(a),c=dye(A.cars[id],hex,(f%GRID)*CELL,(f/GRID|0)*CELL,CELL,CELL);g.clearRect(0,0,CELL,CELL);g.drawImage(c,0,0)}
export const frameOf=a=>((Math.round(a/(Math.PI*2)*FR)%FR)+FR)%FR;
export function drawCar(g,sheet,a,x,y){const f=frameOf(a);g.drawImage(sheet,(f%GRID)*CELL,(f/GRID|0)*CELL,CELL,CELL,Math.round(x)-AX,Math.round(y)-AY,CELL,CELL)}
// ---- bitmap text: font glyphs snapped to hard pixels with a baked outline ----
// Their shapes come ready-made from js/glyphs.js (tools/glyphs.mjs), so no canvas has to be read back.
const gl=new Map();
function glyph(ch,col,out){const k=ch+col+out;let r=gl.get(k);if(r)return r;const[w,rows]=GLYPHS[ch]||GLYPHS['?'];
  const on=(x,y)=>x>=0&&y>=0&&x<20&&y<20&&rows[y]>>x&1,c=document.createElement('canvas');c.width=20;c.height=20;const g=c.getContext('2d');c.addEventListener('contextlost',()=>gl.delete(k));
  for(let y=0;y<20;y++)for(let x=0;x<20;x++)if(on(x,y)){g.fillStyle=col;g.fillRect(x,y,1,1)}else if(out&&(on(x-1,y)||on(x+1,y)||on(x,y-1)||on(x,y+1)||on(x-1,y-1))){g.fillStyle=out;g.fillRect(x,y,1,1)}
  r={c,w};gl.set(k,r);return r}
export function text(g,str,x,y,{col='#ffffff',out='#0a0e1c',s=1,al=0}={}){str=String(str);let w=0;const gs=[...str].map(c=>{const r=glyph(c,col,out);w+=r.w;return r});x=Math.round(x-w*s*al);y=Math.round(y);for(const r of gs){g.drawImage(r.c,0,0,20,20,x-s,y-s,20*s,20*s);x+=r.w*s}return w*s}
export {ATLAS};
