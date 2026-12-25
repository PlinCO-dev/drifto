// Headless: every car, driven by the computer, must finish every course cleanly. Also probes the drift model by hand.
import {CARS,COURSES} from '../js/data.js';import {buildTrack} from '../js/track.js';import {makeCar,stepCar,stepScore,makeAI,drive,DT} from '../js/physics.js';
let bad=0;
for(const c of COURSES){const T=buildTrack(c),laps=c.laps||1,goal=T.loop?T.n*laps:T.raceLen;let row=[];
  for(const s of CARS){const car=makeCar(s,T,0),ai=makeAI(.9,3),ev=[];let t=0,dr=0,mx=0;while(car.prog<goal&&t<300){stepCar(car,drive(ai,car,T,[car],null,DT),T,DT,ev);stepScore(car,DT);t+=DT;if(car.drift)dr+=DT;mx=Math.max(mx,Math.abs(car.slip));if(!Number.isFinite(car.x)){t=999;break}}
    if(t>=300)bad++;row.push(`${s.id}:${t.toFixed(0)}s hits${ev.filter(e=>e.t==='hit').length} dr${(dr/t*100).toFixed(0)}% ${(car.score/1000).toFixed(0)}k`)}
  console.log(c.id.padEnd(7),row.join(' | '))}
// hands off: the lane gyro must help, never drive the course for you
{const T=buildTrack(COURSES[2]),c=makeCar(CARS[0],T,0),ev=[];c.assist=1;let t=0;for(;c.prog<T.raceLen&&t<90;t+=DT)stepCar(c,{steer:0,gas:1,brake:0,hb:false},T,DT,ev);const h=ev.filter(e=>e.t==='hit').length;console.log('hands-off, one full run: '+t.toFixed(0)+'s, rail hits',h,'progress',(c.prog/T.raceLen*100|0)+'%');if(h<4)bad++}
// open-pad drift: flick with handbrake, hold gas, then countersteer out
const T={...buildTrack(COURSES[0])};T.hw=1e6;
for(const id of['ae86','jza80','r34']){const s=CARS.find(c=>c.id===id),c=makeCar(s,T,0);const log=[];let t=0;const run=(d,i)=>{for(let e=t+d;t<e;t+=DT)stepCar(c,i,T,DT);log.push(`v${c.spd|0} slip${(c.slip*57|0)} ${c.drift?'D':'g'}`)};
  run(4,{steer:0,gas:1,brake:0,hb:false});run(.25,{steer:1,gas:1,brake:0,hb:true});run(.5,{steer:1,gas:1,brake:0,hb:false});run(1,{steer:.5,gas:1,brake:0,hb:false});run(1,{steer:1,gas:1,brake:0,hb:false});run(1.5,{steer:0,gas:1,brake:0,hb:false});run(.4,{steer:-.6,gas:1,brake:0,hb:false});run(.8,{steer:0,gas:1,brake:0,hb:false});console.log(id,log.join(' > '))}
process.exit(bad?1:0)
