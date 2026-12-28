// The turbos letting go: who has one, that each sounds clean, equally loud and different, and that it fires on every shift under boost.
import {CARS,EBISU} from '../js/data.js';import {TURBO,release,valve} from '../js/turbo.js';import {buildTrack} from '../js/track.js';import {makeCar,makeAI,drive,stepCar,DT} from '../js/physics.js';
let bad=0;const ck=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}},SR=48000,T=buildTrack(EBISU);
const has=CARS.filter(c=>c.turbo&&c.id!=='hcat').map(c=>c.id).sort();ck(String(has)===String(Object.keys(TURBO).sort()),'every turbo car and no other',has);
const prints=[];for(const id of has){const p=TURBO[id],d=release(id,SR,1),W=2400;let top=0;for(let i=0;i+W<=d.length;i+=240){let s=0;for(let j=0;j<W;j++)s+=d[i+j]**2;top=Math.max(top,Math.sqrt(s/W))}
  ck(d.every(Number.isFinite),id,'numbers');const peak=d.reduce((a,v)=>Math.max(a,Math.abs(v)),0);ck(peak<1,id,'clips',peak);ck(Math.abs(20*Math.log10(top/.2))<2.5,id,'loudness',top);ck(Math.abs(d.at(-1))<.005&&Math.abs(d[0])<.02,id,'clicks at the ends');
  // beats: peaks of the loudness, 4 ms at a time
  const e=[];for(let i=0;i+192<=d.length;i+=192){let s=0;for(let j=0;j<192;j++)s+=d[i+j]**2;e.push(Math.sqrt(s/192))}const M=Math.max(...e);let beats=0,low=true;for(const v of e){if(low&&v>M*.22){beats++;low=false}if(v<M*.1)low=true}
  ck(p.kind==='flutter'?beats>=5:beats<=3,id,p.kind,'beats',beats);const zc=(a,b)=>{a|=0;b=a+1024;let s=0,m=0;for(let k=4;k<512;k++){let x=0,y=0;for(let i=0;i<1024;i++){const w=d[a+i]*(.5-.5*Math.cos(Math.PI*i/512));x+=w*Math.cos(Math.PI*k*i/512);y+=w*Math.sin(Math.PI*k*i/512)}const q=x*x+y*y;s+=q;m+=q*k}return m/s*SR/1024},f0=zc(200);if(p.kind==='blow'&&!p.twin)ck(zc(d.length*.5|0,d.length*.75|0)<f0,id,'should fall in pitch');prints.push([id,p.kind,f0,d.length]);
  ck(release(id,SR,0).some((v,i)=>v!==d[i]),id,'takes differ');console.log(id.padEnd(6),p.kind.padEnd(8),`${(d.length/SR).toFixed(2)}s, ${beats} beat${beats>1?'s':''}, starts near ${f0.toFixed(0)} Hz, peak ${peak.toFixed(2)}`)}
for(const a of prints)for(const b of prints)if(a[0]<b[0]&&a[1]===b[1])ck(Math.abs(Math.log(a[2]/b[2]))+Math.abs(Math.log(a[3]/b[3]))>.14,a[0],b[0],'sound alike');
// on the road, seen once a frame as the game does
let shifts=0,fired=0,extra=0;for(const id of has){const c=makeCar(CARS.find(q=>q.id===id),T,0),v=valve(id);c.ai=makeAI(.9,1,.3);let g=1;for(let t=0;t<40;t+=DT*2){for(let k=0;k<2;k++)stepCar(c,drive(c.ai,c,T,[c],null,DT),T,DT);const up=c.gear>g&&c.boost>.3,p=v(c,DT*2);g=c.gear;if(up){shifts++;if(p)fired++}else if(p)extra++}}
console.log(`${fired} of ${shifts} shifts under boost let go, and ${extra} lifts of the gas`);ck(fired>=shifts*.95&&shifts>20,'every shift');
{const v=valve('hcat');ck(!v({gear:1,gas:1,boost:1},.02)&&!v({gear:2,gas:0,boost:1},.02),'the Hellcat has none')}
console.log(bad?'':'ok turbo');process.exit(bad?1:0);
