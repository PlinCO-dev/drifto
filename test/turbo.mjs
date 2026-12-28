// The turbos letting go: who has one, that each sounds clean, equally loud and different, and that it fires on every shift under boost.
import {CARS,EBISU} from '../js/data.js';import {TURBO,release,valve} from '../js/turbo.js';import {buildTrack} from '../js/track.js';import {makeCar,makeAI,drive,stepCar,DT} from '../js/physics.js';
let bad=0;const ck=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}},SR=48000,T=buildTrack(EBISU);
const has=CARS.filter(c=>c.turbo&&c.id!=='hcat').map(c=>c.id).sort();ck(String(has)===String(Object.keys(TURBO).filter(k=>k!=='roar').sort()),'every turbo car and no other',has);
const prints=[];for(const id of[...has,'roar']){const p=TURBO[id],d=release(id,SR,1),W=2400;let top=0;for(let i=0;i+W<=d.length;i+=240){let s=0;for(let j=0;j<W;j++)s+=d[i+j]**2;top=Math.max(top,Math.sqrt(s/W))}
  ck(d.every(Number.isFinite),id,'numbers');const peak=d.reduce((a,v)=>Math.max(a,Math.abs(v)),0);ck(peak<1,id,'clips',peak);ck(Math.abs(20*Math.log10(top/.2))<2.5,id,'loudness',top);ck(Math.abs(d.at(-1))<.005&&Math.abs(d[0])<.02,id,'clicks at the ends');
  // the loudness above the engine, 10 ms at a time, and what the recordings showed of it
  const e=[];for(let i=0;i+480<=d.length;i+=480){let s=0;for(let j=1;j<480;j++)s+=(d[i+j]-d[i+j-1])**2;e.push(Math.sqrt(s/480))}const M=Math.max(...e),at=[];e.forEach((v,i)=>{if(v>M*.12&&v===Math.max(...e.slice(Math.max(0,i-3),i+4))&&Math.min(...e.slice(Math.max(0,i-9),i+1))<v*.5)at.push(i)});
  const cen=a=>{a|=0;let s=0,m=0;for(let k=4;k<512;k++){let x=0,y=0;for(let i=0;i<1024;i++){const w=d[a+i]*(.5-.5*Math.cos(Math.PI*i/512));x+=w*Math.cos(Math.PI*k*i/512);y+=w*Math.sin(Math.PI*k*i/512)}const q=x*x+y*y;s+=q;m+=q*k}return m/s*SR/1024},f0=(cen(200)+cen(1300))/2,part=u=>{const i=e.length*u|0;return e.slice(i,i+8).reduce((a,v)=>a+v,0)/8/M};
  if(p.kind==='flutter'){const g=at.slice(1).map((v,i)=>(v-at[i])*10);ck(at.length>=6&&at.length<=12,id,'beats',at.length);ck(g.every(v=>v>=60&&v<=210)&&g.at(-1)<g[0],id,'beats should start slow and quicken',g)}
  else if(p.kind==='chirp'){const hz=t=>{const a=Math.round(t*SR)-600;let F=0,B=0;for(let f=280;f<1100;f+=10){let x=0,y=0;for(let i=0;i<1200;i++){const w=(d[a+i]||0)*(.5-.5*Math.cos(Math.PI*i/600));x+=w*Math.cos(2*Math.PI*f*i/SR);y+=w*Math.sin(2*Math.PI*f*i/SR)}if(x*x+y*y>B){B=x*x+y*y;F=f}}return F};
    p.notes.forEach(([t,a,b,len],i)=>{const f=hz(t+len*.25),g=hz(t+len*.8);ck(f>g&&Math.abs(f/(a*(b/a)**(.25**p.bend))-1)<.15,id,'note',i,'should fall from',a,f,g)})}
  else{ck(at.length<=3,id,'chopped',at.length);const a=cen(d.length*.3),b=cen(d.length*.7);ck(Math.abs(Math.log2(a/b))<.35,id,'the rush should hold its pitch',a,b);ck(part(.75)<.25,id,'fade',part(.75))}
  const beats=at.length;prints.push([id,p.kind,f0,d.length]);
  ck(release(id,SR,0).some((v,i)=>v!==d[i]),id,'takes differ');console.log(id.padEnd(6),p.kind.padEnd(8),`${(d.length/SR).toFixed(2)}s, ${beats} beat${beats>1?'s':''}, starts near ${f0.toFixed(0)} Hz, peak ${peak.toFixed(2)}`)}
for(const a of prints)for(const b of prints)if(a[0]<b[0]&&a[1]===b[1])ck(a[1]==='chirp'||Math.abs(Math.log(a[2]/b[2]))+Math.abs(Math.log(a[3]/b[3]))>.14,a[0],b[0],'sound alike');
// on the road, seen once a frame as the game does
let shifts=0,fired=0,extra=0;for(const id of has){const c=makeCar(CARS.find(q=>q.id===id),T,0),v=valve(id);c.ai=makeAI(.9,1,.3);let g=1;for(let t=0;t<40;t+=DT*2){for(let k=0;k<2;k++)stepCar(c,drive(c.ai,c,T,[c],null,DT),T,DT);const up=c.gear>g&&c.boost>.3,p=v(c,DT*2);g=c.gear;if(p&&p[1]>8!==(c.gas<.3))extra+=100;if(up){shifts++;if(p)fired++}else if(p)extra++}}
console.log(`${fired} of ${shifts} shifts under boost let go, and ${extra} lifts of the gas`);ck(fired>=shifts*.95&&shifts>20,'every shift');
{const v=valve('hcat');ck(!v({gear:1,gas:1,boost:1},.02)&&!v({gear:2,gas:0,boost:1},.02),'the Hellcat has none')}
// the shop: three sounds at level 1, five at level 2, all eight or more at level 3, never one twice, and only what the level allows
{const{soundsOf,soundFor}=await import('../js/turbo.js'),{kitted}=await import('../js/tuner.js');for(const c of CARS){if(c.id==='hcat')continue;const k=kitted(c),L=soundsOf(c.id,k),n=l=>L.filter(([,q])=>q<=l).length;
  ck(n(0)===(k?0:1)&&n(1)===3&&n(2)===5&&n(3)>=8&&new Set(L.map(q=>q[0])).size===L.length&&L.every(([q])=>TURBO[q]),c.id,'sounds',L);const last=L.at(-1)[0];ck(soundFor(c.id,3,last,k)===last&&soundFor(c.id,1,last,k)===L[0][0]&&soundFor(c.id,0,'',k)===(k?'':c.id)&&soundFor(c.id,3,'__proto__',k)===L[0][0],c.id,'choice')}}
console.log(bad?'':'ok turbo');process.exit(bad?1:0);
