// Does the camera keep a sliding chain in the picture? Player car is driven by the pair driver at each place in the line.
// node test/camera.mjs  -> old = plain look-ahead camera, new = chain camera
import {CARS,COURSES} from '../js/data.js';import {buildTrack} from '../js/track.js';import * as P from '../js/physics.js';import {track} from '../js/camera.js';
let bad=0;for(const [name,w,h] of [['desktop',640,360],['phone',400,520],['quad',320,180]]){const S={old:{in:0,all:0,n:0,m:9,ahead:0,j:0},new:{in:0,all:0,n:0,m:9,ahead:0,j:0}};
 for(const id of['enna','iroha','akagi','lake']){const T=buildTrack(COURSES.find(c=>c.id===id));const cars=[0,1,2,3].map(q=>{const k=P.makeCar(CARS[q*4+1],T,q);k.ai=P.makeAI(.8,q+1);return k});
  const V=[0,1,2,3].flatMap(q=>['old','new'].map(k=>({q,k,v:{w,h,shake:0}})));let f=0;
  for(let t=0;t<40;t+=P.DT){for(const c of cars)P.stepCar(c,P.drive(c.ai,c,T,cars,null,P.DT),T,P.DT,[]);for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)P.collide(cars[i],cars[j],[]);P.markTandem(cars);if(f++%2)continue;
   for(const o of V){const c=cars[o.q],v=o.v,px=v.cx,py=v.cy;track(v,c,1/60,T,.4,o.k==='new'?cars:undefined);const r=S[o.k];if(t<6)continue;
    const X=c.x-v.cx,Y=c.y-v.cy;r.m=Math.min(r.m,X/w,Y/h,1-X/w,1-Y/h);const vx=v.cx-px,vy=v.cy-py;if(o.vx!==undefined)r.j=Math.max(r.j,Math.hypot(vx-o.vx,vy-o.vy));o.vx=vx;o.vy=vy;
    if(c.chain<2)continue;r.off=(r.off||0)+Math.hypot(X-w/2,Y-h/2);const G=cars.filter(k=>k.chain>1&&Math.abs(k.s-c.s)<460),I=G.filter(k=>k.x>v.cx+12&&k.y>v.cy+12&&k.x<v.cx+w-12&&k.y<v.cy+h-12);r.n+=G.length;r.in+=I.length;r.all+=I.length===G.length;r.f=(r.f||0)+1;
    const sp=Math.hypot(c.vx,c.vy),ux=c.vx/sp,uy=c.vy/sp,tx=ux>0?(w-X)/ux:ux<0?-X/ux:1e9,ty=uy>0?(h-Y)/uy:uy<0?-Y/uy:1e9;r.ahead+=Math.min(tx,ty)}}}
 for(const k in S){const r=S[k];console.log(name.padEnd(8),k,`chain cars on screen ${(r.in/r.n*100).toFixed(0)}%  whole chain ${(r.all/r.f*100).toFixed(0)}%  player closest to edge ${(r.m*100).toFixed(0)}%  road ahead ${(r.ahead/r.f).toFixed(0)}px  player off centre ${(r.off/r.f).toFixed(0)}px  biggest camera jolt ${r.j.toFixed(1)}px/frame²`)}if(S.new.m<.1)bad=1}
process.exit(bad)
