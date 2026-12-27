// Practice at Ebisu: the course is the real size, the regulars keep lapping and sliding, laps are timed, and nobody gets stuck.
import {CARS,COURSES,EBISU} from '../js/data.js';import {buildTrack} from '../js/track.js';import {makeCar,stepCar,stepScore,collide,markTandem,pairUp,drive,makeAI,DT} from '../js/physics.js';
import {BOTS,LEVEL,TOUGH,addBots,sameLap,lapClock,duelBot,newDuel,lineUp,judge,nextRun,totals,mark,leads,chaseGas} from '../js/practice.js';import {TEAMS,forCar} from '../js/liveries.js';import {KITTED,DIM,kit} from '../js/dims.js';import {SHAPES} from '../js/shapes.js';import {clean} from '../js/save.js';
let bad=0;const ck=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}},T=buildTrack(EBISU),m=T.len/18;
ck(Math.abs(m-991)<15,'length',m);ck(!COURSES.includes(EBISU)&&COURSES.length===14,'not a career stage');let K=0;for(const k of T.k)K=Math.max(K,Math.abs(k));ck(1/K>T.hw,'tightest bend',1/K);
{let near=1e9;for(let i=0;i<T.n;i+=2)for(let j=i+40;j<T.n;j+=2)if(T.n-j+i>40)near=Math.min(near,Math.hypot(T.x[i]-T.x[j],T.y[i]-T.y[j]));ck(near>2*(T.hw+14)+12,'roads overlap',near)}
ck(T.wl.some(v=>v>20)&&!T.wr.some(v=>v),'wall on the left only');
for(const[id,team]of BOTS){ck(KITTED.includes(id)&&DIM[kit(id)]&&SHAPES[kit(id)],id,'kit');ck(TEAMS[team]&&!forCar(id).includes(team),team,'team colours stay out of the shop')}
ck(new Set(BOTS.map(b=>b[1])).size===BOTS.length&&BOTS.length>=5,'all different');
ck(clean({v:3,best:{'ebisu:lap':{t:50}}}).best['ebisu:lap']?.t===50&&!clean({v:3,best:{'ebisu:lap':{t:1}}}).best['ebisu:lap'],'best lap is kept');
const steady=c=>{const k=T.k[T.I(c.i+Math.round(c.spd*.25/T.d))],b=Math.abs(k)>1/900,z=(b?Math.sign(k)*.38:0)-c.lat/T.hw*.45;c.st=(c.st||0)+(z-(c.st||0))*.06;return{steer:c.st,gas:1,brake:0,hb:false}};
// free laps, with nobody in the way and with a player in the middle of it
for(const mode of['alone','TCS 1','TCS 0']){const cars=[];addBots(T,cars);const me=mode==='alone'?null:makeCar(CARS[2],T,0);if(me){me.assist=1;me.help=1;me.tcs=+mode.at(-1);cars.push(me)}
  let hop=0,rail=0,bump=0,mine=0,was=-9,sl=0,ang=0,big=0,bend=0,tan=0,still=0,near=0,laps=[];const LIM=mode==='alone'?160:200,st=cars.map(()=>0),dist=cars.map(()=>0);
  for(let t=0;t<LIM;t+=DT){const ev=[];if(me){sameLap(cars,me,T);me.door=me.tcs===0;pairUp(cars,DT,T)}
    cars.forEach((c,q)=>{const p=c.prog;stepCar(c,c===me?steady(c):drive(c.ai,c,T,cars,me,DT),T,DT,ev);stepScore(c,DT);dist[q]+=c.prog-p;st[q]=c.spd<40?st[q]+DT:0;still=Math.max(still,st[q]);if(c!==me&&t>5&&Math.abs(T.k[c.i])>1/900){bend++;if(c.drift){sl++;ang+=Math.abs(c.slip);if(Math.abs(c.slip)>.6)big++;if(cars.some(o=>o!==c&&o.drift&&o.slip*c.slip>0&&Math.abs(o.s-c.s)<175))tan++}}});
    if(me){const s=lapClock(me,T,t);if(s)laps.push(s);if(cars.some(c=>c!==me&&Math.abs(c.s-me.s)<500))near+=DT}for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){const e2=[];collide(cars[i],cars[j],e2);if(e2.length){if(cars[j]!==me)bump++;else{if(t-was>1)mine++;was=t}}}markTandem(cars);
    for(const e of ev){if(e.t==='jump')hop++;if(e.t==='hit'&&e.c!==me)rail++}}
  const per=dist.slice(0,BOTS.length).map(d=>LIM*T.n/d);
  console.log(`${mode}: bots lap in ${Math.min(...per).toFixed(1)}-${Math.max(...per).toFixed(1)}s  mine ${laps.slice(1).map(v=>v.toFixed(1)).join(' ')||'-'}  sliding in bends ${(sl/bend*100).toFixed(0)}%  angle ${(ang/sl*57.3).toFixed(0)}° (over 34° ${(big/bend*100).toFixed(0)}%)  tandem ${(tan/bend*100).toFixed(0)}%  hops ${hop}  bots on the rail ${rail}  bot to bot ${bump}  shunts with me ${mine}  with the player ${(near/LIM*100).toFixed(0)}%`);
  ck(Math.max(...per)<(me?52:42),'quick',Math.max(...per));ck(still<4,'stuck',still);ck(sl/bend>.9&&tan/bend>.75,'they slide in trains');ck(bump<=3,'they do not touch each other',bump);ck(hop>5,'the jump');if(me)ck(laps.length>=2,'laps timed');else ck(!bump&&!rail,'clean on their own')}
// 1v1: a plain steady driver against each of them
const by=[[],[],[]];BOTS.forEach((b,q)=>{const me=makeCar(CARS[2],T,0),d=newDuel(me,duelBot(T,q));me.assist=1;me.help=1;me.tcs=1;let time=[];
  do{lineUp(d,T);ck(d.cars[d.run].s>d.cars[1-d.run].s,'leader starts in front');me.st=0;let t=0,over=false;while(!over){t+=DT;const ev=[];for(const c of d.cars)stepCar(c,c===me?(leads(d,me)?steady(c):chaseGas(me,d.cars[1],steady(c))):drive(c.ai,c,T,d.cars,me,DT),T,DT,ev);collide(d.cars[0],d.cars[1],ev);over=judge(d,T,t,DT,ev)}time.push(t)}while(nextRun(d));
  const s=totals(d);by[LEVEL[q]].push(s[1]);console.log(`1v1 ${b[0]} ${TOUGH[LEVEL[q]]}: me ${s[0]}, them ${s[1]}  runs ${time.map(v=>v.toFixed(0)).join(' ')}s`);ck(d.over&&d.pts.length===2&&s.every(v=>v>20&&v<=200)&&time.every(v=>v<70),'two marked runs',s,time)});
{const m=by.map(v=>v.reduce((a,b)=>a+b)/v.length);ck(m[0]+10<m[1]&&m[1]+8<m[2],'easy, medium, hard',m)}
console.log(bad?'':'ok practice');process.exit(bad?1:0);
