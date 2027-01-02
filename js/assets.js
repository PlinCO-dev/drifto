import {ATLAS} from './atlas.js';
import {CARS} from './data.js';
import {tint} from './tint.js';import {WHEELS} from './wheels.js';
import {livery,WEAVE,weaveOf} from './liveries.js';import {SHAPES,TALL} from './shapes.js';import {DIM,U,WIDE,spriteScale,KITTED,kit} from './dims.js';
import {mk} from './canvas.js';import {artId,pics,owned} from './mods.js';import {bodyOf} from './data.js';import {loadSprite} from './sprite.js';import {HD,artOf,heading,put,load,fine,palette} from './hd.js';import {GLYPHS} from './glyphs.js';
const K=.62;export const A={cars:{}};export const CELL=132,GRID=12,FR=96,AX=56,AY=67;
export async function loadAssets(prog){let n=0;const tot=CARS.length+3,tick=v=>{prog?.(++n/tot);return v};
  await Promise.all([loadSprite('assets/props.png',true).then(i=>{A.propPx=i;A.props=sheet(new ImageData(new Uint8ClampedArray(i.px),i.w,i.h));tick()}),(document.fonts?.load('16px DotGothic16','峠ア0')||Promise.resolve()).catch(()=>{}).then(tick),...CARS.map(c=>loadSprite(`assets/cars/${c.id}.png`).then(i=>{A.cars[c.id]=tick(i)}))])}
// the kitted cars at Ebisu: fetched the first time somebody practises there
export const loadKits=()=>need(KITTED.map(kit));
// art for cars that are not loaded at the start: the kitted ones and any that were won
const from=(set,id)=>pics[id]?.[set]||(pics[id]?'':`assets/${set}/${id}.png`); // a custom car's own pictures (mods.js); '' when it has none of that kind
const coming={};export const need=ids=>Promise.all(ids.map(artId).filter(k=>!A.cars[k]).map(k=>coming[k]??=loadSprite(from('cars',k)).then(i=>{A.cars[k]=i},e=>{delete coming[k];throw e})));
// a phone short of memory can empty a canvas: fill it again
export function sheet(im){const c=mk(im.width,im.height),g=c.getContext('2d'),put=()=>g.putImageData(im,0,0);put();c.addEventListener('contextrestored',put);return c}
const cache=new Map(),rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
// sprites store paint as brightness steps; give them a colour. look = '#paint', '#paint|livery' or '#paint|livery|wheels'
const lum=c=>c[0]*.3+c[1]*.59+c[2]*.11,ramps=new Map(),ramp=h=>{let r=ramps.get(h);if(!r)ramps.set(h,r=tint(rgb(h)));return r};
// high definition paint is shaded as on the reference sheets: the same colour, darker, or with white over it; red to yellow paint leans to red in its shadows, the rest a little to blue
const warm=([r,g,b])=>{const M=Math.max(r,g,b),d=M-Math.min(r,g,b);if(M!==r||d<M*.3)return 0;const h=(g-b)/d;return Math.min(1,(d/M-.3)/.3)*(h<-.3?Math.max(0,1+(h+.3)/.5):1)};
const fines=new Map(),fineRamp=h=>{let r=fines.get(h);if(!r){const c=rgb(h),w=warm(c);fines.set(h,r=Array.from({length:256},(_,l)=>{const k=l<=122?l/122:1+(l-122)/74,v=c.map((x,i)=>x*(k<1?k**(1+w*[-.18,.17,.1][i]+(1-w)*[.05,-.02,0][i])*(i===2?1+(1-k)*.12*(1-w):1):1)+Math.max(0,k-1)*lum(c)),over=v.reduce((a,x)=>a+Math.max(0,x-255),0)/3;return v.map(x=>Math.min(255,Math.round(x+over)))}))}return r};
// polished gold: far more contrast than paint, bronze to nearly white
const GOLD=(()=>{const S=[[0,[58,30,8]],[34,[104,56,12]],[62,[158,92,16]],[92,[208,136,22]],[122,[242,184,40]],[166,[255,226,110]],[200,[255,246,190]],[222,[255,255,240]],[256,[255,255,248]]];return Array.from({length:256},(_,v)=>{let i=0;while(v>=S[i+1][0])i++;const[a,p]=S[i],[b,q]=S[i+1],t=(v-a)/(b-a);return p.map((c,n)=>Math.round(c+(q[n]-c)*t))})})();
const shapes={},shape=id=>shapes[id]??=(()=>{const s=SHAPES[bodyOf(id)];const h=Uint8Array.from(atob(s.s),c=>c.charCodeAt(0));return{...s,h,top:Math.max(...h)/TALL,len:DIM[id].len,hw:DIM[id].wid/2,hgt:DIM[id].hgt}})();
// kind of sprite: heading steps, grid, cell size, anchor, tilt of the view, scale
const RACE={n:FR,g:GRID,w:CELL,h:CELL,ax:AX,ay:AY,t:K,z:1},SHOW={n:32,g:8,w:204,h:216,ax:88,ay:120,t:.86,z:2.5/1.6},PODIUM={n:64,g:8,w:200,h:112,ax:100,ay:78,t:.95,q:.31,wide:1.06,z:2,step:.1}; // q: how flat the ground looks, 1 from above
const carbon=(id,L,hex,mm,fine)=>{if(id!=='a90'||L?.base||L?.kit)return L;const c=L?.c||[],n=c.length;return{c:[...c,...weaveOf(rgb(hex),fine)],f:p=>L?.f(p)||n+WEAVE(p,mm)}};
// one heading of the high definition art, in its paint
const FINE={cars:[RACE,3],garage:[SHOW,2],podium:[PODIUM,2]};
const hd=(set,id,look,f,hurry)=>{const[V,k]=FINE[set];return heading(set,artOf(id,look),look,f,(src,x,y,w,h,geo)=>({id,src,look,f,V:{...V,wide:WIDE,one:1,g:1,w,h,ax:V.ax*k-x,ay:V.ay*k-y,z:V.z*k,geo}}),hurry)};
// one High def heading as plain pixels: called here, or by the background painter (js/dye-worker.js)
export const stain=j=>dye(j.id,j.src,j.look,{...j.V,raw:1},j.f);
palette(stain,sheet);
const hdPut=(g,set,id,look,f,x,y,hurry)=>{const q=HD.on&&hd(set,id,look,f,hurry);if(!q)return false;const[V,k]=FINE[set];put(g,q,k,V.ax,V.ay,x,y);return true};
// a car in a race
export function paintCar(g,id,look,a,x,y){id=artId(id);if(g.getTransform().a<2||!hdPut(g,'cars',id,look,frameOf(a),x,y,true))drawCar(g,carSheet(id,look),a,x,y)}
function dye(id,src,look,V,only=-1){const[hex,liv,wh]=look.split('|'),rim=!owned(id)&&WHEELS[wh]&&shape(id),rs=rim&&spriteScale(id)*V.z,L=carbon(id,livery(liv),hex,V.one?44:88,V.one),paint=rgb(hex),w=only<0?src.w:V.w,h=only<0?src.h:V.h,im=new ImageData(w,h),d=new Uint32Array(im.data.buffer),shades=V.one?fineRamp:ramp,p=shades(hex),under=L?.base?rgb(L.c[0]):paint,under2=tint(under[0]+under[1]+under[2]<220?[214,170,60]:[42,44,54]);
  const u32=c=>(255<<24|c[2]<<16|c[1]<<8|c[0])>>>0,pal=src.pal.map(v=>{const t=v[3]<255?null:v[1]===0?p[v[0]]:v[0]===0?under2[v[1]]:null;return t?u32(t):(v[3]<<24|v[2]<<16|v[1]<<8|v[0])>>>0});
  const step=src.pal.map(v=>v[3]===255&&v[1]===0?v[0]:v[3]===255&&v[0]===0&&v[1]!==96?-v[1]:0); // >0 paint, <0 second colour (not lettering)
  // the Viper's factory stripes are part of its art, and so are the Camaro's in High def: a livery that covers the whole car goes over them too
  const bare=(id==='viper'||id==='z28'&&V.geo)&&L?.base?src.pal.map(v=>{const F=[.42,.62,.82,1],i=F.findIndex(f=>[238,240,244].every((c,n)=>Math.abs(v[n]-Math.min(255,c*f*(f<1&&n===2?1.08:1)))<2));return v[3]===255?i<0?v[0]===255&&v[1]===255&&v[2]===255?166:0:[34,62,92,122][i]:0}):null;
  const R=L&&(L.metal?[GOLD.map(u32)]:L.c.map(c=>shades(c||(lum(paint)>150?'#20242e':'#f4f4f0')).map(u32))),s=L&&(V.geo?{...shape(id),...V.geo}:shape(id)),mid=V.geo?.mid||0,sc=L&&spriteScale(id)*V.z,pt=L&&{s,hoodC:s.hood*.6,roofC:(s.door[0]+s.door[1])/2+250,deckC:s.len*.93},q=V.q||1,wd=V.wide||WIDE,stride=V.step?.6:.25;
  // Every dot in an upright line of the picture looks through the same slice of the car, so each starts its walk where the one below it met the body
  const air=new Float64Array(V.w),rise=sc?1/(sc*V.t):0,sky=s?s.top+1:0;
  for(let f=only<0?0:only;f<(only<0?V.n:only+1);f++){const fx=V.one?0:(f%V.g)*V.w,fy=V.one?0:(f/V.g|0)*V.h,ox=only<0?fx:0,oy=only<0?fy:0,ang=f/V.n*Math.PI*2,ca=Math.cos(ang),sa=Math.sin(ang);air.fill(sky);
    for(let y=V.h-1;y>=0;y--)for(let x=0;x<V.w;x++){const ix=src.ix[(fy+y)*src.w+fx+x];let c=pal[ix];air[x]+=rise;const b=step[ix]||bare?.[ix];
      if(L&&b&&(b>0||!L.metal||id!=='ae86')){ // walk down the line of sight to the body, as the art was drawn
        const X=(x+.5-V.ax)/sc,Y=(y+.5-V.ay)/sc;let hit=0,drop=0,px=0,py=0,z=0,dz=stride,fine=stride<.5,from=air[x]<sky?sky-Math.floor((sky-air[x])/stride)*stride:sky;air[x]=stride;
        for(z=from;z>0;z-=dz){const wy=(Y+V.t*z)/q;px=ca*X+sa*wy;py=(-sa*X+ca*wy)/wd;const i=Math.floor((px-mid+s.w/2)*s.r),j=Math.floor((py+s.d/2)*s.r);if(i<0||j<0||i>=s.nx||j>=s.ny)continue;const H=s.h[j*s.nx+i]/TALL;if(z<=H){if(dz===stride)air[x]=z+stride;if(!fine){fine=1;z+=.5;dz=.1;continue} // strode in: step back and look closely
          pt.side=H-z>.55;drop=(H-z)/U;hit=1;break}}
        if(!hit){z=5;const wy=(Y+V.t*z)/q;px=ca*X+sa*wy;py=(-sa*X+ca*wy)/wd;pt.side=true}
        pt.X=s.len/2-px/U;pt.Y=py/U;pt.Z=z/U;pt.x=pt.X/s.len;pt.y=pt.Y/s.hw;pt.a=Math.abs(pt.y);pt.z=pt.Z/s.hgt;if(pt.side&&(pt.x<.06||pt.x>.94))pt.side=false,pt.top=false,pt.X+=pt.x<.5?-drop:drop; /* over the edge and down the bumper */ else pt.top=!pt.side;if(pt.a>.93)pt.side=true;
        pt.hood=pt.top&&pt.X<s.hood;pt.roof=pt.top&&pt.z>.88&&!pt.hood;pt.deck=pt.top&&pt.x>.86;
        pt.tow=V.one&&id==='a90'?src.pal[ix][2]===255?2:1:0;const k=!step[ix]&&(pt.a>.5||!V.geo&&(pt.x<.07||pt.side))?0:L.f(pt)|0;if(k){let v=Math.abs(b);if(L.metal){const e=(X*.8+Y*1.3+f*(V.n===96?1.7:5.1))/23;const t=e-Math.floor(e);if(v>50)v=Math.min(255,v+(t<.1?96:t<.2?44:t>.6&&t<.78?-26:0))}c=R[Math.min(R.length,k)-1][v]}}
      d[(oy+y)*w+ox+x]=c}
    if(rim)wheels(f)}
  return V.raw?im:sheet(im);
  // Fits other wheels: works out where the line of sight through each pixel meets the wheel faces on the near side.
  function wheels(f){const fx=V.one?0:(f%V.g)*V.w,fy=V.one?0:(f/V.g|0)*V.h,ox=only<0?fx:0,oy=only<0?fy:0,ang=f/V.n*Math.PI*2,ca=Math.cos(ang),sa=Math.sin(ang);if(Math.abs(ca)<.05)return;
    const D=DIM[id],q=V.q||1,wd=V.wide||WIDE,side=Math.sign(ca),J=V.geo,wr=J?J.wz:D.tyre/2,rr=J?J.rr*1.04:wr*.76,F=WHEELS[wh].f;
    for(const[n,ax]of(J?J.ax:[D.fo,D.fo+D.wb]).entries()){const py=side*(J||rim).rim[n]*U,cx=(D.len/2-ax)*U,wy0=(sa*cx+ca*py*wd),X0=(ca*cx-sa*py*wd)*rs+V.ax,Y0=(wy0*q-V.t*wr*U)*rs+V.ay,m=wr*U*rs+2;
      for(let y=Math.max(0,Math.floor(Y0-m));y<Math.min(V.h,Y0+m);y++)for(let x=Math.max(0,Math.floor(X0-m));x<Math.min(V.w,X0+m);x++){const ix=src.ix[(fy+y)*src.w+fx+x];if(!src.pal[ix][3]||step[ix])continue;
        let R=0,G=0,B=0,k=0;for(let i=0;i<9;i++){const X=(x+(i%3+.5)/3-V.ax)/rs,Y=(y+((i/3|0)+.5)/3-V.ay)/rs,wy=(py*wd+sa*X)/ca,z=(q*wy-Y)/V.t,px=ca*X+sa*wy,dx=(cx-px)/U,dz=z/U-wr,r=Math.hypot(dx,dz)/rr;if(r>1)continue;
          const c=F(Math.atan2(dz,dx),r),l=.9+.14*dz/wr;R+=c[0]*l;G+=c[1]*l;B+=c[2]*l;k++}
        if(k>4)d[(oy+y)*w+ox+x]=u32([R/k,G/k,B/k].map(v=>Math.min(255,Math.round(v))))}}}}
export function carSheet(id,hex){id=artId(id);if(!A.cars[id]){need([id]).catch(()=>{});id=id==='a90'?'jza80':bodyOf(id).replace('_k','')} // the car underneath stands in until its art is here
  const k=id+hex;if(cache.has(k))return cache.get(k);if(cache.size>13)cache.delete(cache.keys().next().value);const c=dye(id,A.cars[id],hex,RACE);cache.set(k,c);return c}
// garage turntable: large sprites, fetched when first needed
const big={},bigDye=new Map();const BW=204,BH=216;
export function drawBig(g,id,hex,a){id=artId(id);if(hdPut(g,'garage',id,hex,((Math.round(a/(Math.PI*2)*32)%32)+32)%32,SHOW.ax,SHOW.ay))return;const b=big[id]??=(()=>{const o={},u=from('garage',id);if(u)loadSprite(u).then(i=>{o.i=i},()=>{});return o})();if(!b.i){drawCar(g,carSheet(id,hex),a,88,120);return}
  const k=id+hex;let s=bigDye.get(k);if(!s){if(bigDye.size>5)bigDye.delete(bigDye.keys().next().value);bigDye.set(k,s=dye(id,b.i,hex,SHOW))}const f=((Math.round(a/(Math.PI*2)*32)%32)+32)%32;g.drawImage(s,(f%8)*BW,(f>>3)*BH,BW,BH,0,0,BW,BH)}
// the winner on the podium: face-on sprites, coloured one heading at a time. False until the art has arrived.
const face={},faceDye=new Map();let faceKey='';
export const loadFace=i=>{const id=artId(i);return face[id]??=(()=>{const o={},u=from('podium',id);if(u)loadSprite(u).then(i=>{o.i=i},()=>{});return o})()};
export function drawFace(g,id,look,a,x,y){id=artId(id);if(hdPut(g,'podium',id,look,((Math.round(a/(Math.PI*2)*64)%64)+64)%64,x,y))return true;const b=loadFace(id);if(!b.i)return false;
  if(faceKey!==id+look){faceKey=id+look;faceDye.clear()}const n=PODIUM.n,f=((Math.round(a/(Math.PI*2)*n)%n)+n)%n;let s=faceDye.get(f);if(!s)faceDye.set(f,s=dye(id,b.i,look,PODIUM,f));g.drawImage(s,Math.round(x)-PODIUM.ax,Math.round(y)-PODIUM.ay);return true}
// one still of a car, for lists: only that frame is painted
const latest=new WeakMap(); // what each little picture is meant to show by now
export function drawThumb(g,id,hex,a){id=artId(id);const cv=g.canvas,key=id+hex+a;latest.set(cv,key);if(HD.on&&(cv.width===CELL||cv.width===CELL*2)){load('cars',artOf(id,hex)).then(()=>{if(latest.get(cv)!==key||!HD.on)return;const h=fine(cv,CELL,CELL);h.clearRect(0,0,CELL,CELL);hdPut(h,'cars',id,hex,frameOf(a),AX,AY)}).catch(()=>{});if(cv.width!==CELL)return}
  plainThumb(g,id,hex,a)}
function plainThumb(g,id,hex,a){if(!A.cars[id]){need([id]).then(()=>g.canvas.width===CELL*2||plainThumb(g,id,hex,a),()=>{});return}
  const c=dye(id,A.cars[id],hex,RACE,frameOf(a));g.clearRect(0,0,CELL,CELL);g.drawImage(c,0,0)}
export const frameOf=a=>((Math.round(a/(Math.PI*2)*FR)%FR)+FR)%FR;
export function drawCar(g,sheet,a,x,y){const f=frameOf(a);g.drawImage(sheet,(f%GRID)*CELL,(f/GRID|0)*CELL,CELL,CELL,Math.round(x)-AX,Math.round(y)-AY,CELL,CELL)}
// ---- bitmap text: font glyphs snapped to hard pixels with a baked outline ----
// Their shapes come ready-made from js/glyphs.js (tools/glyphs.mjs), so no canvas has to be read back.
const gl=new Map();
function glyph(ch,col,out){const k=ch+col+out;let r=gl.get(k);if(r)return r;const[w,rows]=GLYPHS[ch]||GLYPHS['?'];
  const on=(x,y)=>x>=0&&y>=0&&x<20&&y<20&&rows[y]>>x&1,c=mk(20,20),g=c.getContext('2d');c.addEventListener('contextlost',()=>gl.delete(k));
  for(let y=0;y<20;y++)for(let x=0;x<20;x++)if(on(x,y)){g.fillStyle=col;g.fillRect(x,y,1,1)}else if(out&&(on(x-1,y)||on(x+1,y)||on(x,y-1)||on(x,y+1)||on(x-1,y-1))){g.fillStyle=out;g.fillRect(x,y,1,1)}
  r={c,w};gl.set(k,r);return r}
export function text(g,str,x,y,{col='#ffffff',out='#0a0e1c',s=1,al=0}={}){str=String(str);let w=0;const gs=[...str].map(c=>{const r=glyph(c,col,out);w+=r.w;return r});x=Math.round(x-w*s*al);y=Math.round(y);for(const r of gs){g.drawImage(r.c,0,0,20,20,x-s,y-s,20*s,20*s);x+=r.w*s}return w*s}
export {ATLAS};
// glints that wander over a golden car
export function glint(g,x,y,t,r=1){for(let i=0;i<3;i++){const p=(t*.7+i*.37)%1,n=Math.floor(t*.7+i*.37),h=v=>{const s=Math.sin(n*91.7+i*47.3+v)*999;return s-Math.floor(s)};if(p>.4)continue;const s=Math.round(Math.sin(p/.4*Math.PI)*4*r),X=Math.round(x+(h(1)-.5)*48*r),Y=Math.round(y-8*r+(h(2)-.5)*26*r);g.fillStyle='#fff6c8';g.fillRect(X-s,Y,s*2+1,1);g.fillRect(X,Y-s,1,s*2+1);g.fillStyle='#fff';g.fillRect(X-1,Y-1,3,3)}}
