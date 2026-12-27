// Online play, the parts without a screen or a socket: what a car sends, and how the others work out where it is right now.
// Every device drives its own car. Twenty times a second it sends where that car is; everybody else carries the car forward
// along its curve from the last message, so it is shown where it is, not where it was, and any error is eased away.
import {locate,lateral} from './track.js';
import {collide} from './physics.js';
export const SEATS=4,RATE=20,SIZE=48;
export const CODE='BCDFGHJKLMNPQRSTVWXZ23456789',LEN=4; // no vowels: codes never spell anything, and nothing looks like 0, O, 1 or I
export const cleanCode=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,LEN);
export const codeOk=s=>s.length===LEN&&[...s].every(c=>CODE.includes(c));
const LAG=.35,EASE=.12,LOST=1.5,SNAP=170; // seconds a car is carried forward at most, time to ease an error away, silence before it fades out; px: a bigger error than this just jumps
const cl=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>{a=(a+Math.PI)%(Math.PI*2);return(a<0?a+Math.PI*2:a)-Math.PI};
export function packCar(c,t){const b=new ArrayBuffer(SIZE),d=new DataView(b);d.setUint8(1,(c.drift?1:0)|(c.hb?2:0)|(c.nt>0?4:0)|(c.air?8:0)|(c.brake>.1?16:0));d.setUint8(2,c.gear);d.setUint8(3,cl(c.rpm,0,1)*255);
  [t,c.x,c.y,c.vx,c.vy,c.a,c.slip].forEach((v,i)=>d.setFloat32(4+i*4,v||0));d.setInt32(32,c.prog);d.setInt32(36,c.score);d.setFloat32(40,c.h||0);d.setUint16(44,c.i);d.setUint8(46,cl(c.gas,0,1)*255);return b}
export function unpackCar(b){if(b.byteLength!==SIZE)return null;const d=new DataView(b),f=d.getUint8(1),v=[0,1,2,3,4,5,6].map(i=>d.getFloat32(4+i*4)),h=d.getFloat32(40);if(![...v,h].every(Number.isFinite))return null;
  return{seat:d.getUint8(0),drift:!!(f&1),hb:!!(f&2),nt:f&4?1:0,air:!!(f&8),brake:f&16?1:0,gear:cl(d.getUint8(2),1,6),rpm:d.getUint8(3)/255,t:v[0],x:v[1],y:v[2],vx:v[3],vy:v[4],a:v[5],slip:v[6],prog:d.getInt32(32),score:d.getInt32(36),h,i:d.getUint16(44),gas:d.getUint8(46)/255}}
export const newRemote=()=>({p:null,tr:0,ex:0,ey:0,ea:0,et:0});
// where the car is at race time t, if it keeps turning the way it was
function ahead(r,t){const p=r.p,u=cl(t-p.t,0,LAG),v=Math.hypot(p.vx,p.vy),th=Math.atan2(p.vy,p.vx),w=p.air?0:r.tr,q=th+w*u;
  const x=Math.abs(w)>.02?v/w*(Math.sin(q)-Math.sin(th)):p.vx*u,y=Math.abs(w)>.02?-v/w*(Math.cos(q)-Math.cos(th)):p.vy*u;return{x:p.x+x,y:p.y+y,a:p.a+w*u,vx:v*Math.cos(q),vy:v*Math.sin(q)}}
// a message about car c has come in; now: race time on this device
export function heard(c,p,now){const r=c.net,o=r.p;if(o&&p.t<=o.t)return;let tr=0;if(o){const v=Math.hypot(p.vx,p.vy);tr=v>40&&p.t-o.t<.5?cl(wrap(Math.atan2(p.vy,p.vx)-Math.atan2(o.vy,o.vx))/(p.t-o.t),-3,3)*.6+r.tr*.4:0}
  const f=o?ahead(r,now):null,k=o?Math.exp(-Math.max(0,now-r.et)/EASE):0;r.p=p;r.tr=tr;const q=ahead(r,now);if(f){r.ex=f.x+r.ex*k-q.x;r.ey=f.y+r.ey*k-q.y;r.ea=wrap(f.a+r.ea*k-q.a)}r.et=now;if(!o||c.lost||Math.hypot(r.ex,r.ey)>SNAP)r.ex=r.ey=r.ea=0}
export function stepRemote(c,T,t,dt){const r=c.net,p=r.p;c.bt=Math.max(0,(c.bt||0)-dt);c.hit=Math.max(0,c.hit-dt*3);if(!p){c.lost=t>3;return}
  const q=ahead(r,t),k=Math.exp(-Math.max(0,t-r.et)/EASE);c.lost=t-p.t>LOST;c.x=q.x+r.ex*k;c.y=q.y+r.ey*k;c.a=wrap(q.a+r.ea*k);c.vx=c.lost?0:q.vx;c.vy=c.lost?0:q.vy;
  let g=c.i-p.i;if(T.loop){g=((g%T.n)+T.n)%T.n;if(g>T.n/2)g-=T.n}const i=c.i=c.pi=locate(T,c.x,c.y,Math.abs(g)>25?T.I(p.i):c.i);let di=i-p.i;if(T.loop){if(di>T.n/2)di-=T.n;if(di<-T.n/2)di+=T.n}
  c.prog=p.prog+di;c.lat=lateral(T,c.x,c.y,i);c.s=c.prog*T.d+(c.x-T.x[i])*T.tx[i]+(c.y-T.y[i])*T.ty[i];c.sv=(c.vx*T.tx[i]+c.vy*T.ty[i])/Math.max(.4,1-T.k[i]*c.lat);
  c.spd=Math.hypot(c.vx,c.vy);c.vf=c.vx*Math.cos(c.a)+c.vy*Math.sin(c.a);c.age=t;for(const n of['drift','hb','nt','brake','gear','gas','slip','h'])c[n]=p[n];c.rpm+=(p.rpm-c.rpm)*Math.min(1,dt*12);c.air=p.air?{net:1}:null;if(!c.done)c.score=p.score}
// Contact between two people's cars: each device moves only its own car, by its own share. The other device does the same.
export function bump(a,b,ev){if(a.net&&b.net)return;const o=a.net?a:b;if(o.lost||!o.net.p)return;const k=[o.x,o.y,o.vx,o.vy];collide(a,b,ev);[o.x,o.y,o.vx,o.vy]=k}
