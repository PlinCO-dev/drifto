// A clumsy human stand-in: on/off keyboard steering with a little anticipation, decisions every 120 ms acting on 160 ms old information.
// node test/clumsy.mjs [path to another js folder] -> compare handling versions
import path from 'node:path';const dir=path.resolve(process.argv[2]||new URL('../js',import.meta.url).pathname);
const {CARS,COURSES}=await import(dir+'/data.js'),{buildTrack}=await import(dir+'/track.js'),{makeCar,stepCar,stepScore,DT,wrap}=await import(dir+'/physics.js');
const {human}=await import('./human.mjs');
const tot={t:0,hits:0,lat:0,n:0,score:0,dr:0,spin:0,jerk:0,dnf:0};
for(const c of COURSES){const T=buildTrack(c),goal=T.loop?T.n:T.raceLen,o={t:0,hits:0,lat:0,n:0,score:0,dr:0,spin:0,jerk:0,dnf:0};
  for(const id of['ae86','s15','jza80','r34','evo6']){const car=makeCar(CARS.find(q=>q.id===id),T,0),ev=[],hand=human(T,wrap,DT);car.assist=+(process.argv[3]??1);let t=0,pw=0;
    while(car.prog<goal&&t<150){stepCar(car,hand(car),T,DT,ev);stepScore(car,DT);t+=DT;o.lat+=Math.abs(car.lat);o.n++;if(car.drift)o.dr+=DT;if(Math.abs(car.slip)>1.25)o.spin+=DT;o.jerk+=Math.abs(car.w-pw);pw=car.w}
    if(t>=150)o.dnf++;o.t+=t;o.hits+=ev.filter(e=>e.t==='hit').length;o.score+=car.score}
  console.log(c.id.padEnd(7),fmt(o,5));for(const k in tot)tot[k]+=o[k]}
function fmt(o,n){return`time ${(o.t/n).toFixed(1)}s  rail hits ${(o.hits/n).toFixed(1)}  off-centre ${(o.lat/o.n).toFixed(1)}px  drifting ${(o.dr/o.t*100).toFixed(0)}%  over-rotated ${(o.spin/n).toFixed(2)}s  yaw jitter ${(o.jerk/o.t).toFixed(1)}  drift pts ${(o.score/n).toFixed(0)}  dnf ${o.dnf}`}
console.log('ALL    ',fmt(tot,COURSES.length*5));
