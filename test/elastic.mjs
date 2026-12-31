// The practice train as a rubber band: even gaps all the way down the line, and a car that has dropped back eases up to the one
// ahead instead of lunging at it. node test/elastic.mjs [js folder]
import {pathToFileURL} from 'node:url';const J=process.argv[2]?pathToFileURL(process.argv[2]).href:new URL('../js',import.meta.url).href;
const {EBISU}=await import(J+'/data.js'),{buildTrack}=await import(J+'/track.js'),{stepCar,collide,drive,DT}=await import(J+'/physics.js'),{addBots}=await import(J+'/practice.js');
const T=buildTrack(EBISU),rms=a=>Math.sqrt(a.reduce((x,y)=>x+y*y,0)/a.length),av=a=>a.reduce((x,y)=>x+y,0)/a.length,pc=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor(a.length*p)];
const step=cars=>{let b=0;for(const c of cars)stepCar(c,drive(c.ai,c,T,cars,null,DT),T,DT,[]);for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){const e=[];collide(cars[i],cars[j],e);b+=e.length}return b};
const len=(a,b)=>a.spec.hl+b.spec.hl;
const cars=[];addBots(T,cars);const g=cars.map(()=>[]),ac=cars.map(()=>[]),v0=cars.map(c=>c.sv);let bump=0;
for(let k=0;k<130/DT;k++){bump+=step(cars);if(k*DT<20)continue;if(k%24===0)cars.forEach((c,q)=>{ac[q].push((c.sv-v0[q])/.2);v0[q]=c.sv;if(q)g[q].push((cars[q-1].s-c.s)/len(c,cars[q-1]))});}
const m=g.slice(1).map(av),lurch=ac.map(rms);
console.log('gap to the car ahead, car lengths',m.map((v,q)=>`${v.toFixed(2)} (${pc(g[q+1],.05).toFixed(2)}-${pc(g[q+1],.95).toFixed(2)})`).join('  '),' speed changes px/s² leader first',lurch.map(v=>v.toFixed(0)).join(' '),' touches',bump);
// drop the fourth car back at six places round the lap, and watch it return
const D=[];for(let r=0;r<6;r++){const cars=[];addBots(T,cars);for(let k=0;k<(20+r*7)/DT;k++)step(cars);const c=cars[3],o=cars[2];for(let k=0;k<2.6/DT;k++){step(cars);c.vx*=1-1.3*DT;c.vy*=1-1.3*DT}
  const g0=(o.s-c.s)/len(c,o);let top=0,near=9,back=0,b=0;for(let k=0;k<20/DT;k++){b+=step(cars);const g=(o.s-c.s)/len(c,o);top=Math.max(top,c.sv-o.sv);near=Math.min(near,g);if(!back&&g<m[2]*1.25)back=k*DT}D.push({g0,top,near,back,b})}
const z=k=>av(D.map(d=>d[k]));console.log(`dropped back to ${z('g0').toFixed(1)} lengths: closes at up to ${z('top').toFixed(0)} px/s (${Math.max(...D.map(d=>d.top)).toFixed(0)} into a hairpin), back in line after ${z('back').toFixed(1)}s, nearest ${Math.min(...D.map(d=>d.near)).toFixed(2)} lengths, touches ${D.reduce((a,d)=>a+d.b,0)}`);
if(!process.argv[2]){let bad=0;const ck=(v,n)=>{if(!v){bad++;console.log('FAIL',n)}};const a=m[0];ck(m.every(v=>Math.abs(v-a)<.16),'even gaps');ck(a>1.2&&a<1.55,'gap');ck(Math.max(...lurch.slice(1))<lurch[0]*1.25,'no more abrupt than the leader');ck(z('top')<130,'eases back');ck(D.every(d=>d.back>0&&d.back<14),'gets back');ck(!bump&&D.reduce((a,d)=>a+d.b,0)<3,'clean');console.log(bad?'BAD':'ok elastic');process.exit(bad?1:0)}
