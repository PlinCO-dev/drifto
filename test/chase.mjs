// 1v1 chase: with the wheel left to the driver and the gas flat down, the car must not run into the one it is chasing, and must
// still get close and stay sideways. Every opponent, every TCS mode, three ways of driving. "off" is without the help.
import {CARS,EBISU} from '../js/data.js';import {buildTrack} from '../js/track.js';import {makeCar,stepCar,stepScore,collide,drive,DT} from '../js/physics.js';import {tuned} from '../js/tuner.js';
import {BOTS,duelBot,newDuel,lineUp,judge,nextRun,mark,chaseGas} from '../js/practice.js';
let bad=0;const ck=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}},T=buildTrack(EBISU),full={engine:3,gear:3,tyres:3,angle:3,weight:3};
const WHO={steady:.38,wide:-.2,copy:0};
const wheel=(c,o,who)=>{const k=T.k[T.I(c.i+Math.round(c.spd*.25/T.d))],b=Math.abs(k)>1/900,z=(b?Math.sign(k)*(who==='copy'?.38:Math.max(.3,WHO[who])):0)-(c.lat/T.hw-(who==='copy'?o.lat/T.hw:who==='wide'&&b?Math.sign(k)*WHO.wide:0))*.45;c.st=(c.st||0)+(z-(c.st||0))*.06;return{steer:c.st,gas:1,brake:0,hb:false}};
const run=(help,q,tcs,who,car)=>{const me=makeCar(car,T,0),d=newDuel(me,duelBot(T,q)),b=d.cars[1];Object.assign(me,{assist:1,help:1,tcs});nextRun(d);d.pts=[];lineUp(d,T);me.st=0;let t=0,over=false,hits=0,was=-9,gap=0,n=0,dr=0,bend=0,hard=0;
  while(!over){t+=DT;const ev=[];let inp=wheel(me,b,who);if(help)inp=chaseGas(me,b,inp);stepCar(me,inp,T,DT,ev);stepCar(b,drive(b.ai,b,T,d.cars,me,DT),T,DT,ev);const e2=[];collide(me,b,e2);for(const e of e2)if(e.p>.2){if(t-was>1)hits++;was=t;hard=Math.max(hard,e.p)}
    if(t>4){n++;gap+=b.s-me.s;if(Math.abs(T.k[me.i])>1/900){bend++;dr+=me.drift}}over=judge(d,T,t,DT,[...ev,...e2])}
  return{hits,hard,gap:gap/n,dr:dr/bend,m:mark(d.sum[0]),t}};
for(const help of[0,1])for(const[nm,car]of[['stock S15',CARS[2]],['full Hellcat',tuned(CARS.find(c=>c.id==='hcat'),full)]])for(const tcs of[0,1,2]){let a={hits:0,hard:0,gap:0,dr:0,m:0},n=0,worst=0;for(let q=0;q<BOTS.length;q++)for(const who in WHO){const r=run(help,q,tcs,who,car);n++;for(const k in a)a[k]=k==='hard'?Math.max(a[k],r[k]):a[k]+r[k];worst=Math.max(worst,r.hits)}
  console.log(`${help?'on ':'off'} ${nm.padEnd(13)} TCS ${tcs}: hits per run ${(a.hits/n).toFixed(2)} (most ${worst})  gap ${(a.gap/n).toFixed(0)}px  sideways ${(a.dr/n*100).toFixed(0)}%  mark ${(a.m/n).toFixed(0)}`);
  if(help){ck(a.hits/n<.35,nm,tcs,'runs into the leader',a.hits/n);ck(a.dr/n>.55,nm,tcs,'stays sideways',a.dr/n)}}
console.log(bad?'':'ok chase');process.exit(bad?1:0);
