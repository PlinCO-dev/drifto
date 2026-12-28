// Online 1v1: two stand-in people on two devices, each seeing the other through a delayed line. The chaser's gas help has to be
// lighter than in practice and let them run closer, without running into the leader. node test/duel.mjs
import {CARS,EBISU} from '../js/data.js';import {buildTrack} from '../js/track.js';import {makeCar,stepCar,stepScore,DT} from '../js/physics.js';import {tuned} from '../js/tuner.js';
import {newDuel,lineUp,judge,mark,chaseGas,ONLINE,tow} from '../js/practice.js';import {packCar,unpackCar,heard,stepRemote,newRemote,bump} from '../js/netcode.js';
let bad=0;const ck=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}},T=buildTrack(EBISU),full={engine:3,gear:3,tyres:3,angle:3,weight:3};
// a driver: leans into the bends by `lean`, holds `line` (share of the half width), or copies the car ahead; steering lags and wobbles
const wheel=(c,o,h,t)=>{const k=T.k[T.I(c.i+Math.round(c.spd*.25/T.d))],b=Math.abs(k)>1/900,z=(b?Math.sign(k)*h.lean:0)-(c.lat/T.hw-(h.copy&&o?o.lat/T.hw:b?Math.sign(k)*h.line:0))*.45+.1*Math.sin(t*2.1+h.lean*9);c.st=(c.st||0)+(z-(c.st||0))*.06;return{steer:c.st,gas:h.lift&&Math.sin(t*1.3)>.8?.2:1,brake:0,hb:false}};
const LEAD=[{lean:.38,line:0},{lean:.3,line:.25},{lean:.42,line:-.2,lift:1}],CHASE=[{lean:.38,line:0},{lean:.32,line:-.25},{lean:.38,copy:1}];
function run(help,lk,ck_,lead,chase,tcs,delay){const mk=k=>makeCar(k,T,0),dev=[0,1].map(me=>{const cars=[mk(lk),mk(ck_)],d=newDuel(...cars);lineUp(d,T);cars[1-me].net=newRemote();Object.assign(cars[me],{assist:1,help:1,tcs,st:0});return{me,d,c:cars[me],o:cars[1-me],q:[],over:false}});
  let t=0,hits=0,was=-9,gap=0,n=0,close=0,ease=0,k=0;
  while(!dev.every(v=>v.over)&&t<160){t+=DT;k++;for(const v of dev){while(v.q.length&&v.q[0][0]<=t){const[,b]=v.q.shift();heard(v.o,unpackCar(b),t)}
      stepRemote(v.o,T,t,DT);const ev=[];tow(v.d,DT);let inp=wheel(v.c,v.o.net.p?v.o:null,v.me?chase:lead,t);if(v.me&&help){inp=chaseGas(v.c,v.o,inp,help===2?ONLINE:undefined);ease+=(inp.ease||0)*DT}
      stepCar(v.c,inp,T,DT,ev);stepScore(v.c,DT);bump(v.d.cars[0],v.d.cars[1],ev);if(v.me)for(const e of ev)if(e.t==='hit'&&e.o&&e.p>.2){if(t-was>1)hits++;was=t}
      if(!v.over)v.over=judge(v.d,T,t,DT,ev);if(k%6===0){const w=dev[1-v.me];w.q.push([t+delay+Math.random()*delay*.4,packCar(v.c,t)])}}
    const g=dev[0].c.s-dev[1].c.s;if(t>4){n++;gap+=g;if(Math.hypot(dev[0].c.x-dev[1].c.x,dev[0].c.y-dev[1].c.y)<135)close++}}
  return{hits,gap:gap/n,close:close/n,ease:ease/t,m:mark(dev[1].d.sum[1]),seen:Math.abs(mark(dev[0].d.sum[1])-mark(dev[1].d.sum[1])),t}}
const S15=CARS.find(c=>c.id==='s15'),FD=CARS.find(c=>c.id==='fd3s'),out={};
for(const help of[0,1,2]){const a=out[help]={hits:0,gap:0,close:0,ease:0,m:0,seen:0,t:0};let n=0;
  for(const[l,c]of[[S15,FD],[S15,S15],[tuned(S15,full),tuned(FD,full)]])for(const L of LEAD)for(const C of CHASE)for(const tcs of[1,2]){const r=run(help,l,c,L,C,tcs,.06);n++;for(const k in a)a[k]+=r[k]}
  for(const k in a)a[k]/=n;console.log(['no help ','practice','online  '][help],`hits ${a.hits.toFixed(2)} a run, gap ${a.gap.toFixed(0)}px, within 1.5 cars ${(a.close*100).toFixed(0)}%, gas held back ${(a.ease*100).toFixed(1)}%, chase mark ${a.m.toFixed(0)}, the two devices differ by ${a.seen.toFixed(1)}`)}
ck(out[2].gap<out[1].gap-5&&out[2].close>out[1].close,'closer than practice');ck(out[2].ease<out[1].ease,'lighter than practice');ck(out[2].hits<.35,'without running into them',out[2].hits);
console.log(bad?'':'ok duel');process.exit(bad?1:0);
