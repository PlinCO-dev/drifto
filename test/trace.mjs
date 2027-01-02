// Leaderboard times: real runs in slow and fast cars must pass the server's path check, forged ones must not.
import {CARS,FLEET,COURSES} from '../js/data.js';import {specOf} from '../js/diehard.js';import {buildTrack} from '../js/track.js';import * as P from '../js/physics.js';import * as U from '../js/tuner.js';import {pack,unpack,drove,at,HZ,REC} from '../js/trace.js';
let bad=0,top=0,least=9,size=0;const ok=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}};
const go=(T,spec,slot)=>{const c=P.makeCar(spec,T,slot),ev=[],rec=[],goal=T.loop?T.n*T.c.laps:T.raceLen;c.assist=1;let st=0,t=0,last=-9;
  while(t<900){t+=P.DT;const k=T.k[T.I(c.i+Math.round(c.spd*.25/T.d))],b=Math.abs(k)>1/900,sd=Math.sign(k),L=spec.nitro&&b&&(c.nos>=1&&Math.abs(k)>1/600||c.nt>0)?sd*T.hw*.6:0,w=(b?sd*.38:0)-(c.lat-L)/T.hw*.45;st+=(w-st)*.06;const nos=!!spec.nitro&&!!c.spot&&t-last>3;if(nos)last=t;
    P.stepCar(c,{steer:c.nt&&c.spot?Math.sign(c.lat)*.5:st,gas:1,brake:0,hb:false,nos},T,P.DT,ev);const done=c.prog>=goal;while(t*REC>=rec.length/3)rec.push(Math.round(c.x),Math.round(c.y),Math.round(c.a*100));if(done)return{t,rec}}return null};
for(const C of COURSES){const T=buildTrack(C);{const r=go(T,U.tuned(specOf(null,FLEET.at(-1)),{...U.spread(15),boost:3,nitro:3}),0);ok(r&&drove(C,unpack(pack(r.rec)),r.t,true),C.id,'the quickest won car refused')}
  for(const[n,spec,slot]of[['slow',U.tuned(CARS[0]),5],['fast',U.tuned(CARS.find(c=>c.id==='zb2')||CARS.reduce((a,b)=>b.top>a.top?b:a),{...U.spread(15),nitro:3}),0]]){const r=go(T,spec,slot);ok(r,C.id,n,'did not finish');if(!r)continue;const f=pack(r.rec),o=unpack(f);size=Math.max(size,f.length);
    let len=0;for(let i=1;i<o.n;i++){const d=Math.hypot(o.x[i]-o.x[i-1],o.y[i]-o.y[i-1]);top=Math.max(top,d*HZ);len+=d}const whole=(T.loop?T.n*C.laps:T.raceLen)*T.d;least=Math.min(least,len/whole);
    ok(drove(C,o,r.t),C.id,n,'real run refused');const p=at(o,r.t/2),q=Math.round(r.t/2*REC)*3;ok(Math.hypot(p[0]-r.rec[q],p[1]-r.rec[q+1])<45,C.id,'ghost is off the path',Math.hypot(p[0]-r.rec[q],p[1]-r.rec[q+1]));
    const pick=(k,m=o.n)=>{const I=[];for(let i=0;i<m;i+=k)I.push(Math.min(o.n-1,Math.round(i)));return{n:I.length,x:I.map(i=>o.x[i]),y:I.map(i=>o.y[i]),a:I.map(i=>o.a[i])}};
    const x3=pick(3),half=pick(1,o.n/2);ok(!drove(C,o,r.t*.8),C.id,'shorter time on the same path');ok(!drove(C,x3,x3.n/HZ),C.id,n,'three times the speed');ok(!drove(C,half,half.n/HZ),C.id,'half the course');
    const s={n:o.n,x:[...o.x],y:[...o.y],a:o.a};for(let i=0;i<s.n;i++){const q=i/(s.n-1);s.x[i]=o.x[0]+(o.x[s.n-1]-o.x[0])*q;s.y[i]=o.y[0]+(o.y[s.n-1]-o.y[0])*q}ok(!drove(C,s,r.t),C.id,'straight line');
    const e=COURSES[(COURSES.indexOf(C)+1)%COURSES.length];ok(!drove(e,o,r.t),C.id,'accepted on',e.id)}}
ok(unpack('zz')===null&&unpack('')===null&&unpack(null)===null,'bad text');
console.log(`top speed ${top|0} px/s, least road covered ${(least*100).toFixed(0)}%, largest ${(size/1024).toFixed(1)} KB, failures ${bad}`);if(bad)process.exit(1);
