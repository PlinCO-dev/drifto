// sanity-checks every course: no self-overlap, sane curvature, horizontal start & finish
import {COURSES} from '../js/data.js';import {buildTrack} from '../js/track.js';let bad=0;
for(const c of COURSES){const t=buildTrack(c);let sep=1e9,at=0;for(let i=0;i<t.n;i+=2)for(let j=i+60;j<t.n;j+=2){if(t.loop&&i+t.n-j<60)continue;const d=Math.hypot(t.x[i]-t.x[j],t.y[i]-t.y[j]);if(d<sep){sep=d;at=[t.x[i]|0,t.y[i]|0]}}
  let k=0,ka;t.k.forEach((v,i)=>{if(Math.abs(v)>k){k=Math.abs(v);ka=[t.x[i]|0,t.y[i]|0]}});let edge=1e9;for(let i=0;i<t.n;i++)if(i>t.s0-40&&(t.loop||i<t.s1))edge=Math.min(edge,t.y[i],c.h-t.y[i],t.x[i],c.w-t.x[i]);
  const ok=sep>c.hw*2+90&&1/k>c.hw+20&&edge>c.hw+90&&Math.abs(t.ty[t.s0])<.12&&(t.loop||Math.abs(t.ty[t.s1])<.12);if(!ok)bad++;
  console.log(ok?'ok ':'BAD',c.id.padEnd(8),'len',t.len|0,'minSep',sep|0,at,'minRadius',1/k|0,ka,'edge',edge|0,'ty',t.ty[t.s0].toFixed(2),t.ty[t.s1].toFixed(2),'walls',(t.wl.filter(v=>v).length+t.wr.filter(v=>v).length)/t.n/2,'bridge',t.bridge.reduce((a,b)=>a+b,0))}
process.exit(bad?1:0)
