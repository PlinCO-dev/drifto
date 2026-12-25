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
