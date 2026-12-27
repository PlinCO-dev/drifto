// Crowd talk: remarks per minute with it on and on aggressive, over six-car races with two tCs in the field.
import {CARS,COURSES} from '../js/data.js';import {buildTrack} from '../js/track.js';import * as P from '../js/physics.js';import * as U from '../js/tuner.js';
import {emotes,heckle,newTalk,LINES} from '../js/crowd.js';
const {DT}=P,tc=CARS.findIndex(c=>c.id==='ant10'),out=[];
for(const loud of[false,true]){const a={min:0,crowd:0,said:0,face:0,finger:0,kinds:new Set};
  for(const id of['lake','haruna','iroha','tsubaki']){const i=COURSES.findIndex(c=>c.id===id),T=buildTrack(COURSES[i]),goal=T.loop?T.n*2:T.raceLen,rv=U.rivals(i),pool=CARS.filter(c=>rv.levels.includes(U.levelOf(c)));
    const cars=[0,1,2,3,4].map(q=>{const c=P.makeCar(U.tuned(q===1?CARS[tc]:pool[(q*3)%pool.length],{engine:3,gear:3}),T,q,6);c.ai=P.makeAI(rv.skill+.03*(q%3),q+1,rv.agg);return c}),h=P.makeCar(U.tuned(CARS[tc],{engine:3,gear:3,tyres:3}),T,5);h.assist=1;h.tcs=1;h.help=rv.help;cars.push(h);
    const spots=[];for(let n=0,l=-1e9;n<T.n;n++)if(Math.abs(T.k[n])>1/700&&(n-l)*T.d>600){spots.push({i:n});l=n}
    const t=newTalk();let s=0,say=null;const seen=new Set;while(!h.done&&s<150){s+=DT;const L=cars.filter(c=>!c.done);for(const c of L){const q=T.k[T.I(c.i+Math.round(c.spd*.25/T.d))],w=(Math.abs(q)>1/900?Math.sign(q)*.38:0)-c.lat/T.hw*.45;if(!c.ai)c.st=(c.st||0)+(w-(c.st||0))*.06;P.stepCar(c,c.ai?P.drive(c.ai,c,T,L,h,DT):{steer:c.st,gas:1,brake:0,hb:false},T,DT,[]);P.stepScore(c,DT);if(c.prog>=goal)c.done=s}
      for(let x=0;x<L.length;x++)for(let y=x+1;y<L.length;y++)P.collide(L[x],L[y],[]);
      const R=[...cars].sort((x,y)=>(x.done||1e6-x.prog)-(y.done||1e6-y.prog));emotes(cars,DT,R[0],loud);heckle(t,h,R.indexOf(h)+1,6,spots,T,DT,loud);
      if(t.say&&t.say!==say){a.crowd++;a.kinds.add(t.say.k)}say=t.say;for(const c of cars){if(c.emo&&!seen.has(c.emo)){seen.add(c.emo);c.emo.n?a.finger++:a.face++}if(c.say&&!seen.has(c.say)){seen.add(c.say);a.said++}}}
    a.min+=s/60}
  out.push(a);const f=v=>(v/a.min).toFixed(1);a.all=(a.crowd+a.said+a.face+a.finger)/a.min;console.log(loud?'aggressive':'on        ',`per minute: ${a.all.toFixed(1)}  crowd ${f(a.crowd)}  passed cars ${f(a.said)}  faces ${f(a.face)}  tC fingers ${f(a.finger)}  about: ${[...a.kinds].join(' ')}`)}
const [on,ag]=out;if(on.finger||!ag.finger||ag.all<on.all*1.5||ag.crowd<=on.crowd||[...ag.kinds].some(k=>!LINES[k])){console.log('FAIL crowd talk modes');process.exit(1)}
