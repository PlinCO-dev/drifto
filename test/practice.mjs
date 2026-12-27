// Practice at Ebisu: the course is the real size, the regulars keep lapping and sliding, laps are timed, and nobody gets stuck.
import {CARS,COURSES,EBISU} from '../js/data.js';import {buildTrack} from '../js/track.js';import {makeCar,stepCar,stepScore,collide,markTandem,pairUp,drive,makeAI,DT} from '../js/physics.js';
import {BOTS,addBots,sameLap,lapClock} from '../js/practice.js';import {TEAMS,forCar} from '../js/liveries.js';import {KITTED,DIM,kit} from '../js/dims.js';import {SHAPES} from '../js/shapes.js';import {clean} from '../js/save.js';
let bad=0;const ck=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}},T=buildTrack(EBISU),m=T.len/18;
ck(Math.abs(m-991)<15,'length',m);ck(!COURSES.includes(EBISU)&&COURSES.length===14,'not a career stage');let K=0;for(const k of T.k)K=Math.max(K,Math.abs(k));ck(1/K>T.hw,'tightest bend',1/K);
{let near=1e9;for(let i=0;i<T.n;i+=2)for(let j=i+40;j<T.n;j+=2)if(T.n-j+i>40)near=Math.min(near,Math.hypot(T.x[i]-T.x[j],T.y[i]-T.y[j]));ck(near>2*(T.hw+14)+12,'roads overlap',near)}
ck(T.wl.some(v=>v>20)&&!T.wr.some(v=>v),'wall on the left only');
for(const[id,team]of BOTS){ck(KITTED.includes(id)&&DIM[kit(id)]&&SHAPES[kit(id)],id,'kit');ck(TEAMS[team]&&!forCar(id).includes(team),team,'team colours stay out of the shop')}
ck(new Set(BOTS.map(b=>b[1])).size===BOTS.length&&BOTS.length>=5,'all different');
ck(clean({v:3,best:{'ebisu:lap':{t:50}}}).best['ebisu:lap']?.t===50&&!clean({v:3,best:{'ebisu:lap':{t:1}}}).best['ebisu:lap'],'best lap is kept');
for(const tcs of[1,0]){const cars=[];addBots(T,cars);const me=makeCar(CARS[2],T,0);me.ai=makeAI(.45,9,.2);me.ai.t=20;cars.push(me);let hop=0,rail=0,bump=0,sl=0,bend=0,tan=0,still=0,laps=[];
  const LIM=240,st=cars.map(()=>0),p0=cars.map(c=>c.prog),dist=cars.map(()=>0);
  for(let t=0;t<LIM;t+=DT){const ev=[];sameLap(cars,me,T);for(const c of cars)c.door=tcs===0;if(tcs===0)pairUp(cars,DT,T);
    cars.forEach((c,q)=>{const was=c.prog;stepCar(c,drive(c.ai,c,T,cars,me,DT),T,DT,ev);stepScore(c,DT);dist[q]+=c.prog-was;st[q]=c.spd<40?st[q]+DT:0;still=Math.max(still,st[q]);if(Math.abs(T.k[c.i])>1/500){bend++;if(c.drift){sl++;if(c.tan)tan++}}});
    const s=lapClock(me,T,t);if(s)laps.push(s);for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++)collide(cars[i],cars[j],ev);markTandem(cars);
    for(const e of ev){if(e.t==='jump')hop++;if(e.t==='hit')e.o?bump++:rail++}}
  const per=dist.map(d=>LIM*T.n/d),dt=laps.slice(1);
  console.log(`TCS ${tcs}: lap ${Math.min(...per).toFixed(1)}-${Math.max(...per).toFixed(1)}s  mine ${dt.map(v=>v.toFixed(1)).join(' ')}  sliding in bends ${(sl/bend*100).toFixed(0)}%  tandem ${(tan/bend*100).toFixed(0)}%  hops ${hop}  rails ${rail} bumps ${bump}  longest standstill ${still.toFixed(1)}s`);
  ck(still<4,'stuck',still);ck(laps.length>=2,'laps timed');ck(sl/bend>.6,'they drift');ck(hop>5,'the jump');ck(cars.every(c=>Number.isFinite(c.x+c.y)&&Math.abs(c.prog-me.prog)<=T.n*.51),'one pack')}
console.log(bad?'':'ok practice');process.exit(bad?1:0);
