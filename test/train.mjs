// How the practice regulars run together, on the measures read off GoPro's "Twelve Car Tandem Drift" (overhead shot, 0:27-0:32):
// one file on one line, closer together than the film because the player asked for lead-and-second spacing all the way down.
// The film: 1.0-2.2 car lengths between centres (1.7 on average), 30-57 degrees sideways (44 on average).
import {pathToFileURL} from 'node:url';const J=process.argv[2]?pathToFileURL(process.argv[2]).href:new URL('../js',import.meta.url).href;
const {EBISU}=await import(J+'/data.js'),{buildTrack}=await import(J+'/track.js'),{stepCar,collide,drive,DT}=await import(J+'/physics.js'),{addBots}=await import(J+'/practice.js');
const T=buildTrack(EBISU),cars=[];addBots(T,cars);const Lc=cars.reduce((a,c)=>a+c.spec.hl*2,0)/cars.length,N=T.n,by=cars.map(()=>new Float32Array(N).fill(NaN)),flip=cars.map(()=>[]),old=cars.map(()=>0);
let gaps=[],ang=[],side=0,pn=0,spd=[],bump=0,rail=0,slow=0,most=0,mn=0;const prog=cars.map(c=>c.prog);
const LIM=125;for(let t=0;t<LIM;t+=DT){const ev=[];for(const c of cars)stepCar(c,drive(c.ai,c,T,cars,null,DT),T,DT,ev);for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){const e=[];collide(cars[i],cars[j],e);bump+=e.length}rail+=ev.filter(e=>e.t==='hit').length;if(t<20)continue;
  const P=[...cars].sort((a,b)=>a.s-b.s);let run=1,best=1;for(let i=1;i<P.length;i++){run=P[i].s-P[i-1].s<Lc*2.6?run+1:1;best=Math.max(best,run)}most+=best;mn++;
  cars.forEach((c,q)=>{by[q][c.i]=c.lat;const sg=c.drift?Math.sign(c.slip):old[q];if(sg&&sg!==old[q]){if(old[q])flip[q].push(c.i);old[q]=sg}
    const k=Math.abs(T.k[c.i]);if(k<1/420)return;spd.push(c.spd/Lc);if(c.drift)ang.push(Math.abs(c.slip)*57.3);const o=c.ai.crew.front;if(!o)return;const g=o.s-c.s;if(g<Lc*4){pn++;gaps.push(Math.hypot(o.x-c.x,o.y-c.y)/Lc);if(Math.abs(o.lat-c.lat)>T.hw*.5)side++}})}
const av=a=>a.reduce((x,y)=>x+y,0)/a.length,pc=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor(a.length*p)];
let sp=0,sn=0;for(let i=0;i<N;i++){const v=by.map(b=>b[i]).filter(v=>!isNaN(v));if(v.length<3||Math.abs(T.k[i])<1/700)continue;const m=av(v);sp+=Math.sqrt(av(v.map(x=>(x-m)**2)));sn++}
const lap=cars.map((c,q)=>LIM/((c.prog-prog[q])/N)),R={gap:av(gaps),lo:pc(gaps,.05),hi:pc(gaps,.95),ang:av(ang),alo:pc(ang,.1),ahi:pc(ang,.9),side:side/pn*100,spread:sp/sn/Lc,train:most/mn,bump,rail,spd:av(spd),lap:av(lap)};
console.log(`linked in a row ${R.train.toFixed(1)} of ${cars.length}  gap ${R.gap.toFixed(2)} lengths (${R.lo.toFixed(2)}-${R.hi.toFixed(2)})  angle ${R.ang.toFixed(0)}° (${R.alo.toFixed(0)}-${R.ahi.toFixed(0)})  other half of the road from the car ahead ${R.side.toFixed(0)}%  off the shared line ${R.spread.toFixed(2)} lengths  bends at ${R.spd.toFixed(1)} lengths/s  lap ${R.lap.toFixed(1)}s  car to car ${bump}  rail ${rail}`);
if(!process.argv[2]){let bad=0;const ck=(v,m)=>{if(!v){bad++;console.log('FAIL',m)}};ck(R.train>5.2,'one train');ck(R.gap>1.1&&R.gap<1.5,'gap');ck(R.lo>.8&&R.hi<1.9,'gap range');ck(R.ang>39&&R.ang<50,'angle');ck(R.side<12,'one file');ck(R.spread<.35,'one line');ck(!bump&&!rail,'clean');console.log(bad?'BAD':'ok train');process.exit(bad?1:0)}
