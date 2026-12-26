// The S2000's finish-line draft: only that car, only near the finish, only with somebody ahead; it must win places, and a
// pass there must bring out its taunt. Also: the crowd's lines do not repeat until a list is used up.
import {CARS,COURSES} from '../js/data.js';import {buildTrack} from '../js/track.js';import * as P from '../js/physics.js';import * as U from '../js/tuner.js';import {emotes,JUNIOR,pick,LINES} from '../js/crowd.js';
let bad=0;const ok=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}};const ap=CARS.findIndex(c=>c.id==='ap1');ok(ap>=0,'no S2000');
const race=(T,k,on)=>{const lv=U.rivals(k),ids=[0,1,10,ap],cars=ids.map((i,q)=>{const c=P.makeCar(U.tuned(CARS[i],U.rivalParts(lv,q)),T,q);c.ai=P.makeAI(lv.skill+.03*q,q+1,lv.agg);return c}),me=cars[3],goal=T.loop?T.n*T.c.laps:T.raceLen;let t=0,n=0,taunt=0,on0=0,start=0,lost=0,e0=null;
  while(t<420&&cars.some(c=>!c.done)){t+=P.DT;P.catchUp(cars,P.DT,on?T:undefined);for(const c of cars){if(c.done&&c.prog>goal+60)continue;const i=P.drive(c.ai,c,T,cars,null,P.DT);if(c.done){i.gas=0}P.stepCar(c,i,T,P.DT);if(!c.done&&c.prog>=goal){c.done=t;c.place=++n}}
    for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)P.collide(cars[i],cars[j],[]);P.markTandem?.(cars);const left=(goal-me.prog)*T.d;if(!start&&left<5200)start=1+cars.filter(c=>c.s>me.s).length;
    if(on){for(const c of cars)if(c!==me)ok(!c.draft,'draft on',c.spec.id);if(me.draft){on0+=P.DT;ok(left<5300,'draft too early')}emotes(cars,P.DT,[...cars].sort((a,b)=>b.s-a.s)[0]);if(me.emo&&me.emo!==e0&&me.emo.s===JUNIOR.s)taunt++;e0=me.emo}}
  return{won:start-(me.place||4),place:me.place||4,start,taunt,on0}};
let A=0,B=0,C=0,D=0,N=0;for(const k of[0,1,2,3,4,5]){const T=buildTrack(COURSES[k]),a=race(T,k,false),b=race(T,k,true);A+=a.won;B+=b.won;C+=b.taunt;D+=b.on0;N++;console.log(COURSES[k].id.padEnd(8),`places gained in the last stretch ${a.won} -> ${b.won} (from ${b.start} to ${b.place}), drafting ${b.on0.toFixed(1)}s, taunts ${b.taunt}`)}
ok(B>A,'the draft wins no places',A,B);ok(C>0,'no taunt');console.log(`total ${A} -> ${B}, taunts ${C}`);
for(const[k,L]of Object.entries(LINES)){const s=L.map(()=>pick('t'+k,L));ok(new Set(s).size===L.length,k,'repeats');ok(pick('t'+k,L)!==s.at(-1),k,'back to back')}
if(bad)process.exit(1);
