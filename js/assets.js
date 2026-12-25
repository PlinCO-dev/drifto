import {ATLAS} from './atlas.js';
import {CARS} from './data.js';
import {tint} from './tint.js';
const img=src=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>no(new Error('missing '+src));i.src=src});
export const A={cars:{}};export const CELL=132,GRID=12,FR=96,AX=56,AY=67;
export async function loadAssets(prog){let n=0;const tot=CARS.length+3,tick=v=>{prog?.(++n/tot);return v};
  await Promise.all([img('assets/props.png').then(i=>{A.props=tick(i)}),(document.fonts?.load('16px DotGothic16','峠ア0')||Promise.resolve()).catch(()=>{}).then(tick),...CARS.map(c=>img(`assets/cars/${c.id}.png`).then(i=>{A.cars[c.id]=tick(i)}))])}
const cache=new Map(),rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
// sprites store paint as brightness steps; give them a colour
function dye(src,hex){const c=document.createElement('canvas');c.width=src.width;c.height=src.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,0);const im=g.getImageData(0,0,c.width,c.height),d=im.data,p=tint(rgb(hex)),q=tint(rgb(hex).reduce((a,b)=>a+b)<220?[214,170,60]:[42,44,54]);
  for(let i=0;i<d.length;i+=4){if(d[i+3]<255)continue;const t=d[i+1]===0?p[d[i]]:d[i]===0?q[d[i+1]]:null;if(t){d[i]=t[0];d[i+1]=t[1];d[i+2]=t[2]}}
  g.putImageData(im,0,0);return c}
export function carSheet(id,hex){const k=id+hex;if(cache.has(k))return cache.get(k);if(cache.size>11)cache.delete(cache.keys().next().value);const c=dye(A.cars[id],hex);cache.set(k,c);return c}
// garage turntable: large sprites, fetched when first needed
const big={},bigDye=new Map();const BW=204,BH=216;
export function drawBig(g,id,hex,a){const b=big[id]??=(()=>{const o={};img(`assets/garage/${id}.png`).then(i=>{o.i=i},()=>{});return o})();if(!b.i){drawCar(g,carSheet(id,hex),a,88,120);return}
  const k=id+hex;let s=bigDye.get(k);if(!s){if(bigDye.size>5)bigDye.delete(bigDye.keys().next().value);bigDye.set(k,s=dye(b.i,hex))}const f=((Math.round(a/(Math.PI*2)*32)%32)+32)%32;g.drawImage(s,(f%8)*BW,(f>>3)*BH,BW,BH,0,0,BW,BH)}
// one still of a car, for lists: only that frame is painted
export function drawThumb(g,id,hex,a){const f=frameOf(a),c=document.createElement('canvas');c.width=c.height=CELL;c.getContext('2d').drawImage(A.cars[id],(f%GRID)*CELL,(f/GRID|0)*CELL,CELL,CELL,0,0,CELL,CELL);g.clearRect(0,0,CELL,CELL);g.drawImage(dye(c,hex),0,0)}
export const frameOf=a=>((Math.round(a/(Math.PI*2)*FR)%FR)+FR)%FR;
export function drawCar(g,sheet,a,x,y){const f=frameOf(a);g.drawImage(sheet,(f%GRID)*CELL,(f/GRID|0)*CELL,CELL,CELL,Math.round(x)-AX,Math.round(y)-AY,CELL,CELL)}
// ---- bitmap text: font glyphs snapped to hard pixels with a baked outline ----
const gl=new Map(),tc=document.createElement('canvas');tc.width=tc.height=20;const tx=tc.getContext('2d',{willReadFrequently:true});
function glyph(ch,col,out){const k=ch+col+out;let r=gl.get(k);if(r)return r;tx.clearRect(0,0,20,20);tx.font='16px DotGothic16,monospace';tx.textBaseline='top';tx.fillStyle='#fff';const w=Math.max(4,Math.round(tx.measureText(ch).width));tx.fillText(ch,1,1);
  const s=tx.getImageData(0,0,20,20).data,on=(x,y)=>x>=0&&y>=0&&x<20&&y<20&&s[(y*20+x)*4+3]>115,c=document.createElement('canvas');c.width=20;c.height=20;const g=c.getContext('2d');
  for(let y=0;y<20;y++)for(let x=0;x<20;x++)if(on(x,y)){g.fillStyle=col;g.fillRect(x,y,1,1)}else if(out&&(on(x-1,y)||on(x+1,y)||on(x,y-1)||on(x,y+1)||on(x-1,y-1))){g.fillStyle=out;g.fillRect(x,y,1,1)}
  r={c,w};gl.set(k,r);return r}
export function text(g,str,x,y,{col='#ffffff',out='#0a0e1c',s=1,al=0}={}){str=String(str);let w=0;const gs=[...str].map(c=>{const r=glyph(c,col,out);w+=r.w;return r});x=Math.round(x-w*s*al);y=Math.round(y);for(const r of gs){g.drawImage(r.c,0,0,20,20,x-s,y-s,20*s,20*s);x+=r.w*s}return w*s}
export {ATLAS};
