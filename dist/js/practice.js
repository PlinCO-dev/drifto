// Practice at Ebisu: free laps with a pack of computer drifters who never stop. No DOM.
import {CARS} from './data.js';import {kit} from './dims.js';import {tuned} from './tuner.js';import {makeCar,makeAI} from './physics.js';
// the regulars: car, team livery (liveries.js: TEAMS), paint, how good they are
export const BOTS=[['s15','aoi','#1a3fb0',.9],['rps13','kitsune','#f0701e',.75],['fd3s','momiji','#f4f4f0',.85],['ae86','raijin','#2c2e38',.65],['jza80','matcha','#58c8a8',.8],['r34','yoru','#5a3a94',.8]];
export function addBots(T,cars,n=BOTS.length){BOTS.slice(0,n).forEach(([id,team,paint,skill],q)=>{const base=CARS.find(c=>c.id===id),s={...tuned(base,{engine:1,gear:1,tyres:1,angle:2}),art:kit(id)},c=makeCar(s,T,0,n);
  // already out on the course: three pairs, a third of a lap apart
  const at=Math.round(T.n*(.14+.29*(q>>1))-(q&1)*9),i=T.I(at),off=(q&1?1:-1)*T.hw*.42;Object.assign(c,{x:T.x[i]-T.ty[i]*off,y:T.y[i]+T.tx[i]*off,a:Math.atan2(T.ty[i],T.tx[i]),i,pi:i,prog:at,s:at*T.d,lat:off,vx:T.tx[i]*230,vy:T.ty[i]*230,spd:230,sv:230});
  c.paint=paint+'|'+team;c.ai=makeAI(skill,q+1,.35);c.ai.t=20;c.name=base.code;c.col='#dfe6f4';c.bot=team;cars.push(c)})}
// Everybody is on a different lap. Count the bots as less than half a lap from the player, so they see each other as neighbours.
export function sameLap(cars,me,T){for(const c of cars){if(c===me||!c.bot)continue;const d=c.prog-me.prog,m=d>T.n/2?-T.n:d<-T.n/2?T.n:0;if(m){c.prog+=m;c.s+=m*T.d}}}
// lap clock for a player. Answers the lap time when one is completed.
export function lapClock(c,T,t){const n=Math.floor(c.prog/T.n);if(c.lap0==null){if(n>=0&&c.prog>=0){c.lap0=t;c.laps=n}return 0}
  if(n<=c.laps)return 0;const s=t-c.lap0;c.laps=n;c.lap0=t;c.lastLap=s;if(!c.bestLap||s<c.bestLap)c.bestLap=s;return s}
