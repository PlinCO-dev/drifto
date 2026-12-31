// The camera looks ahead of the car. When a chain is sliding close by it leans a little toward the chain, but stays
// mostly on the player.
const FOCUS=.3; // how far the view leans from the player toward the chain: 0 = ignore it, 1 = frame the chain
export function track(v,c,dt,T,lead=.40,cars){const w=v.w,h=v.h;let lx=c.vx*lead,ly=c.vy*lead;
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,n=0;if(cars)for(const o of cars)if((o.chain>1||o===c)&&Math.abs(o.x-c.x)<w*.72&&Math.abs(o.y-c.y)<h*.8&&Math.abs(o.s-c.s)<460){n+=o.chain>1?1:0;x0=Math.min(x0,o.x);x1=Math.max(x1,o.x);y0=Math.min(y0,o.y);y1=Math.max(y1,o.y)}
  v.hold=n>1?.9:Math.max(0,(v.hold||0)-dt); // short breaks in the slide don't swing the camera back
  if(n>1){const sp=Math.hypot(c.vx,c.vy)||1,ux=c.vx/sp,uy=c.vy/sp;let ox=(x0+x1)/2-c.x+lx*.2,oy=(y0+y1)/2-c.y+ly*.2;const f=ox*ux+oy*uy,lo=(h<240?.04:-.04)*(Math.abs(ux)*w+Math.abs(uy)*h);if(f<lo){ox+=ux*(lo-f);oy+=uy*(lo-f)}const e=v.mix>.02?1-Math.exp(-dt*3):1;v.gx=(v.gx||0)*(1-e)+ox*e;v.gy=(v.gy||0)*(1-e)+oy*e}
  v.mix=(v.mix||0)+((v.hold>0?1:0)-(v.mix||0))*(1-Math.exp(-dt*2.2));if(v.mix>.01){const f=v.mix*FOCUS;lx+=((v.gx||0)-lx)*f;ly+=((v.gy||0)-ly)*f}
  const m=Math.hypot(lx/(w*.27),ly/(h*.27));if(m>1){lx/=m;ly/=m}
  let tx=c.x+lx-w/2,ty=c.y+ly-h/2;if(!v.init){v.cx=tx;v.cy=ty;v.init=true}const k=1-Math.exp(-dt*5);v.cx+=(tx-v.cx)*k+c.vx*dt*(1-k)*.0;v.cy+=(ty-v.cy)*k;
  v.cx=Math.max(0,Math.min(T.w-8-w,v.cx));v.cy=Math.max(0,Math.min(T.h-8-h,v.cy));if(w>T.w-8)v.cx=(T.w-w)/2;if(h>T.h-8)v.cy=(T.h-h)/2;v.shake=Math.max(0,v.shake-dt*3)}

// ---- the drone that films the demo ----
// It flies one shot after another round the cars: trailing them, out in front looking back, circling, dropping in low, climbing.
// It is a body with weight on a soft spring, so it swings wide and settles; it leans into its turns.
// f: how far ahead of the car it aims, l: to the side (both as a part of the view), z: closeness, o: circling speed, w: also frame the next car
const SHOTS=[{f:.16,l:0,z:1.05},{f:.02,l:.13,z:1.32},{f:.05,l:0,z:.9,w:.5},{f:-.17,l:-.05,z:1.12},{f:0,l:0,z:1.18,o:.75,r:.17},{f:.1,l:-.16,z:1,w:.35},{f:.2,l:.04,z:.88}];
export function drone(v,cars,dt,T,on){const d=v.dr||(v.dr={n:0,t:0,z:1,b:0,vx:0,vy:0,k:.4,on:cars[0]}),ez=r=>1-Math.exp(-dt*r);
  d.t+=dt;d.k+=((on?1:.4)-d.k)*ez(.8); // calmer while the menu is up
  if(d.t>(d.stay||5)){d.t=0;d.stay=4.5+Math.random()*2.5;d.n=(d.n+1+Math.floor(Math.random()*(SHOTS.length-1)))%SHOTS.length;d.flip=Math.random()<.5?-1:1;
    const L=cars.filter(c=>c!==d.on&&Math.hypot(c.x-d.on.x,c.y-d.on.y)<420);if(L.length&&Math.random()<.6)d.on=L[Math.floor(Math.random()*L.length)]}
  const c=d.on,S=SHOTS[d.n],w=v.w/1.18,h=v.h/1.18,m=Math.min(w,h),sp=Math.max(60,Math.hypot(c.vx,c.vy)),ux=c.vx/sp,uy=c.vy/sp,F=d.k*(S.f*Math.hypot(ux*w,uy*h)),B=d.k*(d.flip||1)*S.l*m;
  let gx=ux*F-uy*B,gy=uy*F+ux*B;if(S.o){const q=d.t*S.o*(d.flip||1)+(d.q??0);gx+=Math.cos(q)*S.r*m*d.k;gy+=Math.sin(q)*S.r*m*d.k}
  if(S.w){let o=null,b=360;for(const k of cars){const e=Math.hypot(k.x-c.x,k.y-c.y);if(k!==c&&e<b){b=e;o=k}}if(o){gx+=(o.x-c.x)*S.w*d.k;gy+=(o.y-c.y)*S.w*d.k}}
  gx+=c.x;gy+=c.y;if(d.x===undefined||Math.hypot(gx-d.x,gy-d.y)>900){d.x=gx;d.y=gy;d.vx=c.vx;d.vy=c.vy}
  const q=2.6,ax=(gx-d.x)*q*q+(c.vx-d.vx)*2*.8*q,ay=(gy-d.y)*q*q+(c.vy-d.vy)*2*.8*q,vx=d.vx,vy=d.vy;d.vx+=ax*dt;d.vy+=ay*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;
  // never let the car it is filming leave the picture
  // (just after turning to another car it may still be on its way there: sx, sy)
  if(d.was!==c){d.was=c;d.sx=d.sy=1e9}
  const lx=w*.36/d.z,ly=h*.34/d.z,over=(a,b,l)=>Math.max(0,Math.abs(a-b)-l);d.sx=Math.min(d.sx,over(d.x,c.x,lx));d.sy=Math.min(d.sy,over(d.y,c.y,ly));const e=1-ez(1.8);d.sx*=e;d.sy*=e;
  d.x=Math.max(c.x-lx-d.sx,Math.min(c.x+lx+d.sx,d.x));d.y=Math.max(c.y-ly-d.sy,Math.min(c.y+ly+d.sy,d.y));
  d.z+=(1+(S.z-1)*d.k-d.z)*ez(.9);
  const turn=(vx*d.vy-vy*d.vx)/(dt||1)/Math.max(9e3,vx*vx+vy*vy),lim=bankRoom(w,h,1.18*d.z);
  d.b+=(Math.max(-lim,Math.min(lim,turn*.055*d.k))-d.b)*ez(1.4);d.b=Math.max(-lim,Math.min(lim,d.b));
  v.shake=0;v.cx=Math.max(0,Math.min(T.w-8-v.w,d.x-v.w/2));v.cy=Math.max(0,Math.min(T.h-8-v.h,d.y-v.h/2));if(v.w>T.w-8)v.cx=(T.w-v.w)/2;if(v.h>T.h-8)v.cy=(T.h-v.h)/2}
// how far a picture k times the size of the screen can lean before a corner shows (radians)
export function bankRoom(w,h,k){let a=0,b=.09;const fits=t=>w*Math.cos(t)+h*Math.sin(t)<=w*k-2&&w*Math.sin(t)+h*Math.cos(t)<=h*k-2;if(!fits(0))return 0;for(let i=0;i<9;i++){const m=(a+b)/2;if(fits(m))a=m;else b=m}return a}
// Put the drone's picture on the screen: closer or further, and leaning.
export function aloft(g,v,[x,y,w,h]){const d=v.dr,k=v.s*Math.max(d.z,1.001/1.18);g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x+w/2,y+h/2);g.rotate(d.b);g.scale(k,k);g.drawImage(v.out,-v.w/2-(v.cx-Math.round(v.cx)),-v.h/2-(v.cy-Math.round(v.cy)),v.w,v.h);g.restore()}
