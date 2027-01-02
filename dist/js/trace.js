// The path a car drove, packed small: 7.5 points a second, 5 bytes each (x, y, heading), as base64.
// It is what a leader's ghost replays, and what the server checks a finishing time against.
import {spline,STEP,ROUND} from './spline.js';
export const HZ=7.5,REC=15; // points a second in a trace, and in the game's own recording
const T2=Math.PI*2;
// rec: x, y, heading*100 at 15 a second
export function pack(rec){const n=Math.ceil(rec.length/6),b=new Uint8Array(n*5);for(let i=0;i<n;i++){const q=i*6,x=Math.max(0,Math.min(65535,rec[q])),y=Math.max(0,Math.min(65535,rec[q+1])),a=Math.round(((rec[q+2]/100/T2)%1+1)%1*256)&255;b.set([x&255,x>>8,y&255,y>>8,a],i*5)}
  let s='';for(let i=0;i<b.length;i+=4096)s+=String.fromCharCode(...b.subarray(i,i+4096));return btoa(s)}
export function unpack(t){try{const s=atob(t),n=s.length/5;if(!Number.isInteger(n)||n<8)return null;const o={n,x:new Float32Array(n),y:new Float32Array(n),a:new Float32Array(n)},B=i=>s.charCodeAt(i);for(let i=0;i<n;i++){const q=i*5;o.x[i]=B(q)|B(q+1)<<8;o.y[i]=B(q+2)|B(q+3)<<8;o.a[i]=B(q+4)/256*T2}return o}catch{return null}}
// where the ghost is t seconds after the start: [x, y, heading], or null once it has finished
export function at(o,t){const q=t*HZ,i=Math.floor(q),f=q-i;if(q<0||i>=o.n-1)return null;let d=o.a[i+1]-o.a[i];if(d>Math.PI)d-=T2;else if(d<-Math.PI)d+=T2;return[o.x[i]+(o.x[i+1]-o.x[i])*f,o.y[i]+(o.y[i+1]-o.y[i])*f,o.a[i]+d*f]}
// ---- could this path have been driven? ----
const FAST=860,WON=1200,NEAR=520,SHORT=.8,ROAD=150,ON=.7; // px a second no car on sale reaches, and none of the won ones (diehard.js), how far off the road a corner hop can stray, least share of the road that has to be covered, how close counts as on the road, least share of the run spent there
const lines=new Map(),line=c=>{let l=lines.get(c.id);if(!l){const s=spline(c.pts,c.loop,STEP,c.round||ROUND),n=s.pts.length,s0=Math.round((c.loop?260:420)/s.d),s1=c.loop?s0+n*c.laps:n-1-Math.round(300/s.d);l={n,p:i=>s.pts[i%n],s0,s1,d:s.d};lines.set(c.id,l)}return l};
export function drove(c,o,secs,won,more=1){const fast=(won?WON:FAST)*more;if(!o||Math.abs(o.n-secs*HZ)>5)return false;const l=line(c),dist=(i,p)=>Math.hypot(o.x[i]-p[0],o.y[i]-p[1]);
  if(dist(0,l.p(l.s0))>450||dist(o.n-1,l.p(l.s1))>400)return false;let k=l.s0,len=0;const step=Math.round(400/l.d);
  for(let i=0;i<o.n;i++){if(i){const d=Math.hypot(o.x[i]-o.x[i-1],o.y[i]-o.y[i-1]);if(d>fast/HZ)return false;len+=d}if(k<l.s1&&dist(i,l.p(k))<NEAR)k+=step}
  if(k<l.s1||len<=(l.s1-l.s0)*l.d*SHORT)return false;
  const pts=[],by=Math.max(1,Math.round(90/l.d));for(let q=l.s0;q<l.s1&&q<l.s0+l.n;q+=by)pts.push(l.p(q));let on=0;for(let i=0;i<o.n;i++)if(pts.some(p=>dist(i,p)<ROAD))on++;
  return on/o.n>=ON}
