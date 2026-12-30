// The two rewards nobody is told about. Every third full run through the career hands over one of the cars that otherwise only
// drive at Ebisu, picked at random, until all six are won; the Diehard livery counts them. And a golden livery on every regular
// car brings out the carbon Mk5. Nothing in the game may mention either before it has been won. No DOM.
import {CARS,FLEET,COURSES} from './data.js';import {TEAMS,TEAM,isGold} from './liveries.js';import {tuned} from './tuner.js';
export const EVERY=3,KITS=FLEET.filter(c=>TEAM[c.id]).map(c=>c.id),MK5='a90';
export const FULL={engine:3,gear:3,tyres:3,angle:3,weight:3};
const cleared=save=>COURSES.every(c=>save.career[c.id]);
export const runsDone=save=>save.run-1+(cleared(save)?1:0);
export const owed=save=>Math.max(0,Math.min(KITS.length,Math.floor(runsDone(save)/EVERY))-save.kits.length);
export const allGold=save=>CARS.every(c=>isGold(save,c.id,COURSES.length));
// is car i the player's to drive?
export const mineCar=(save,i)=>i<CARS.length||save.kits.includes(FLEET[i]?.id)||FLEET[i]?.id===MK5&&save.mk5;
export const extras=save=>FLEET.map((_,i)=>i).filter(i=>i>=CARS.length&&mineCar(save,i));
// what is due now: the cars themselves are drawn here, and only handed over by grant()
export function rewards(save,rnd=Math.random){const L=[],left=KITS.filter(k=>!save.kits.includes(k)),at=id=>FLEET.findIndex(c=>c.id===id);
  for(let n=owed(save);n>0;n--)L.push({kind:'diehard',car:at(left.splice(Math.floor(rnd()*left.length),1)[0])});
  if(!save.mk5&&allGold(save))L.push({kind:'mk5',car:at(MK5)});return L}
export function grant(save,p){const id=FLEET[p.car].id;if(p.kind==='mk5')save.mk5=true;else if(!save.kits.includes(id))save.kits.push(id);save.parts[id]={...FULL}}
// ---- what has been done to each car, for the prize-giving ----
const BODY={
 ae86_k:['Bolt-on arches, 62 mm wider on each side','Vented bonnet, deep lip, side skirts and diffuser','Carbon GT wing on tall stands','White four-spoke drift wheels'],
 rps13_k:['Bolt-on arches, 70 mm wider on each side','Vented bonnet, deep lip, side skirts and diffuser','Carbon GT wing, wider than the car it came from','Polished five-spoke drift wheels'],
 s15_k:['Bolt-on arches, 74 mm wider on each side','Vented bonnet, deep lip, side skirts and diffuser','Tall, wide carbon GT wing','Gold six-spoke drift wheels'],
 fd3s_k:['Bolt-on arches, 78 mm wider on each side, the widest of the six','Deep lip, side skirts and diffuser','Tall, wide carbon GT wing','White five-spoke drift wheels'],
 jza80_k:['Bolt-on arches, 72 mm wider on each side','Vented bonnet, deep lip, side skirts and diffuser','The tallest carbon GT wing of the six','Gold five-spoke drift wheels'],
 r34_k:['Bolt-on arches, 64 mm wider on each side','Vented bonnet, deep lip, side skirts and diffuser','Tall carbon GT wing','Gunmetal six-spoke drift wheels'],
 a90:['Every body panel in woven carbon fibre. Your paint colour tints the lacquer','Wide body, 88 mm wider on each side','Street Hunter style wing: an arched, high-kick blade on two stands, over a ducktail','Bonnet ducts, deep splitter, side skirts and diffuser','2JZ engine swap with one big turbo'],
};
const up=(a,b)=>`${b>a?'+':''}${Math.round(100*(b/a-1))}%`;
export function mods(id){const c=FLEET.find(c=>c.id===id),t=tuned(c,FULL),b=FLEET.find(q=>q.id===c.as);
  return[...BODY[id],...(TEAM[id]?[`${TEAMS[TEAM[id]].name} team colours, worn by no other car`,`Wider track: ${up(b.grip,c.grip)} grip over the standard ${b.code}`]:[]),
    `Engine and gearbox at level 3: ${up(c.power,t.power)} power, ${up(c.top,t.top)} top speed`,`Tyres, angle kit and weight at level 3: ${up(c.grip,t.grip)} grip, ${up(c.mass,t.mass)} weight, ${Math.round(t.angle*57.3)}° more slide angle`]}
