// Door to door: how the field drives while TCS is off. abreast = sliding level with another car (under 62 px along the road);
// line = nose to tail. node test/door.mjs [js folder] [train: the old formation]
import path from 'node:path';const dir=path.resolve(process.argv[2]||new URL('../js',import.meta.url).pathname),D=process.argv[3]!=='train',N=+(process.env.N||4),only=process.env.ONLY?.split(',');
const {CARS,COURSES}=await import(dir+'/data.js'),{buildTrack}=await import(dir+'/track.js'),P=await import(dir+'/physics.js'),{DT}=P,A={};let bad=0,k=0;
for(const c of COURSES){if(only&&!only.includes(c.id))continue;k++;const T=buildTrack(c),goal=T.loop?T.n*Math.min(2,c.laps):T.raceLen,o={sw:0,dr:0,ab:0,line:0,ang:0,hit:0,bump:0,t:0,dnf:0,lat:0,pk:0};
  for(const seed of[0,4]){const cars=Array.from({length:N},(_,q)=>{const k=P.makeCar(CARS[(q*5+seed)%CARS.length],T,q);k.ai=P.makeAI([.75,.8,.78,.83,.8,.76][q%6],q+1+seed,+(process.env.AGG||0));k.door=D;return k}),ev=[];let t=0;
    while(cars.some(c=>!c.done)&&t<260){const live=cars.filter(c=>!c.done);t+=DT;P.catchUp(live,DT);if(D)P.pairUp(cars,DT,T);for(const q of live){P.stepCar(q,P.drive(q.ai,q,T,live,null,DT),T,DT,ev);if(q.prog>=goal)q.done=t}
      for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++)P.collide(live[i],live[j],ev);
      for(const q of live){if(Math.abs(T.k[q.i])<1/900||q.prog<60)continue;o.sw++;if(!q.drift)continue;o.dr++;o.ang+=Math.abs(q.slip);const near=live.filter(e=>e!==q&&e.drift&&e.slip*q.slip>0);const b=near.find(e=>Math.abs(e.s-q.s)<62);if(b){o.ab++;o.lat+=Math.abs(b.lat-q.lat)}else if(near.some(e=>Math.abs(e.s-q.s)<165))o.line++}}
    o.dnf+=cars.filter(c=>!c.done).length;o.t+=Math.min(...cars.map(c=>c.done||260))/2;o.hit+=ev.filter(e=>e.t==='hit'&&!e.o).length;o.bump+=ev.filter(e=>e.o).length}
  const r={ab:o.ab/o.sw,line:o.line/o.sw,dr:o.dr/o.sw,ang:o.ang/o.dr*57.3,hit:o.hit/N/2,bump:o.bump/N/2,t:o.t};for(const q in r)A[q]=(A[q]||0)+r[q];bad+=o.dnf;
  console.log(c.id.padEnd(7),`drifting ${(r.dr*100).toFixed(0)}%  door to door ${(r.ab*100).toFixed(0)}%  in line ${(r.line*100).toFixed(0)}%  angle ${r.ang.toFixed(0)}°  apart ${(o.lat/o.ab||0).toFixed(0)}px | time ${o.t.toFixed(0)}s rails ${r.hit.toFixed(1)} bumps ${r.bump.toFixed(1)} dnf ${o.dnf}`)}
console.log(`AVERAGE door to door ${(A.ab/k*100).toFixed(0)}%  in line ${(A.line/k*100).toFixed(0)}%  angle ${(A.ang/k).toFixed(0)}°  time ${(A.t/k).toFixed(1)}  rails ${(A.hit/k).toFixed(1)}  bumps ${(A.bump/k).toFixed(1)}`);
if(D&&!only&&(bad||A.ab/k<.5||A.line>A.ab)){console.log('FAIL');process.exit(1)}
