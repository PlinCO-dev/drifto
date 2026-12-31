// Practice at Ebisu: free laps with a pack of computer drifters who never stop. No DOM.
import {CARS} from './data.js';import {kit} from './dims.js';import {tuned} from './tuner.js';import {makeCar,makeAI} from './physics.js';
// the regulars: car, team livery (liveries.js: TEAMS), paint, how good they are. They all run as one train, in this order.
export const BOTS=[['s15','aoi','#1a3fb0',.9],['rps13','kitsune','#f0701e',.75],['fd3s','momiji','#f4f4f0',.85],['ae86','raijin','#2c2e38',.65],['jza80','matcha','#58c8a8',.8],['r34','yoru','#5a3a94',.8]];
export const LEVEL=[2,0,1,0,1,2],TOUGH=['Easy','Medium','Hard']; // how tough each one is in a 1v1
export const FAST=1.12,CAP=450,TRAIN=6,LOOSE=.6; // pace in the bends, the leader's top speed (px/s), cars per train, and how loose the rear is: lower means bigger angles
export const GAPS=[0,1.46,1.42,1.33,1.37,1.42]; // car lengths to aim for behind the car ahead. They work out the same all the way down the train; the slower cars aim a little closer
const bot=(T,q)=>{const[id,team,paint,skill]=BOTS[q],base=CARS.find(c=>c.id===id),full=tuned(base,{engine:3,gear:3,tyres:3,angle:3,weight:3}),c=makeCar({...full,art:kit(id)},T,0,1);
  c.paint=paint+'|'+team;c.ai=makeAI(skill,q+1,0);c.ai.t=20;c.age=20;c.name=base.code;c.col='#dfe6f4';c.bot=team;return c};
// already rolling, in one file on one line, a little way behind the start: a player sets off as the leader of the train.
// train: the file they make, and where each player is in it (physics.js: links)
export function addBots(T,cars,n=BOTS.length){const out=[],train={bots:out,pl:new Map()};for(let q=0;q<n;q++){const c=bot(T,q),id=q/TRAIN|0,k=q%TRAIN,side=1;
  Object.assign(c.spec,{power:c.spec.power*1.25,top:Math.max(c.spec.top,560)}); // the slow cars have to keep up
  const at=Math.round(T.s0+T.n*.5*id-(720+k*94)/T.d),i=T.I(at),off=0;Object.assign(c,{x:T.x[i]-T.ty[i]*off,y:T.y[i]+T.tx[i]*off,a:Math.atan2(T.ty[i],T.tx[i]),i,pi:i,prog:at-T.s0,s:(at-T.s0)*T.d,lat:off,vx:T.tx[i]*300,vy:T.ty[i]*300,spd:300,sv:300});
  c.loose=LOOSE;c.ai.crew={id,side,fast:FAST,cap:CAP,hang:.2,file:true,gap:GAPS[k],front:k?out[q-1]:null,train};out.push(c);cars.push(c)}}
// Everybody is on a different lap. Count the bots as less than half a lap from the player, so they see each other as neighbours.
export function sameLap(cars,me,T){for(const c of cars){if(c===me||!c.bot)continue;const d=c.prog-me.prog,m=d>T.n/2?-T.n:d<-T.n/2?T.n:0;if(m){c.prog+=m;c.s+=m*T.d}}}
// lap clock for a player. Answers the lap time when one is completed.
export function lapClock(c,T,t){const n=Math.floor(c.prog/T.n);if(c.lap0==null){if(n>=0&&c.prog>=0){c.lap0=t;c.laps=n}return 0}
  if(n<=c.laps)return 0;const s=t-c.lap0;c.laps=n;c.lap0=t;c.lastLap=s;c.helped=(c.towed||0)>1.5;c.towed=0;if(!c.helped&&(!c.bestLap||s<c.bestLap))c.bestLap=s;return s} // a lap in the chain's slipstream (helped) sets no best
// ---- 1v1: two runs of one lap. One leads and the other chases, then they swap. ----
// Lead: how sideways and how fast through the bends. Chase: how sideways, and how close to the leader. Both out of 100, less 5
// for touching a rail, and for the chaser 5 for running into the leader.
export const HIT=5;
export const newDuel=(a,b)=>({run:0,cars:[a,b],pts:[],sum:[],over:false});
const other=(d,c)=>d.cars[0]===c?d.cars[1]:d.cars[0];
export const leads=(d,c)=>d.cars[d.run]===c; // the first driver leads the first run
export function duelBot(T,q){const c=bot(T,q);const v=LEVEL[q];c.ai.crew={id:0,side:1,fast:.96+.04*v,hang:-.1+.13*v,gap:74+(2-v)*75,wait:130+v*50,foe:null};return c}
// The chaser's gas looks after itself: it eases off so as never to reach the leader faster than it can slow down, and settles a
// little behind, or closer when the two are on different halves of the road. Steering, and staying sideways, is up to the driver.
// back: gap to settle at in one line, px between centres; side: how much closer when on different halves; brk: how late it eases off,
// px/s2; band: how gradually; max: the most it takes away.
const PRACTICE={back:104,side:56,brk:90,band:14,max:1};
export const ONLINE={back:84,side:60,brk:170,band:6,max:.9}; // against a person: later and lighter, for a closer tandem
export function chaseGas(c,o,inp,H=PRACTICE){const g=o.s-c.s;if(g<-30||g>420||c.ai)return inp;const wide=lim((Math.abs(o.lat-c.lat)-66)/26,0,1),want=H.back-H.side*wide,d=g-want,v=o.sv+(d>0?Math.sqrt(2*H.brk*d):d*2.4),over=c.sv-v;
  return over>-H.band?{...inp,ease:lim((over+H.band)/(30+H.band),0,1)*H.max}:inp}
// Against a person nobody waits, so a chaser who drops back gets a tow: a little more engine and top speed, gone once they are close.
export function tow(d,dt){for(const c of d.cars){const o=other(d,c),g=leads(d,c)||c.net?0:lim((o.s-c.s-125)/260,0,1);c.cu=(c.cu||0)+(g*(.09+.06*(c.under||0))-(c.cu||0))*Math.min(1,dt*2)}}
// both on the line, leader in front
export function lineUp(d,T){d.cars.forEach((c,n)=>{const first=leads(d,c),f=makeCar(c.spec,T,first?0:1,6);
    Object.assign(c,f,{age:c.ai?20:0,wp:null,score:0,h:0,hop:0,cut:0,cu:0});if(c.ai){const q=c.ai.crew;q.foe=other(d,c);q.chase=!first;c.ai.sd=0;c.ai.cl=undefined;c.ai.on=c.ai.go=null}});
  d.sum=d.cars.map(()=>({n:0,v:0,off:0}));d.end=0}
// A place in the train is a place in its slipstream: the train runs flat out and waits for nobody, so a player among them or right
// behind gets just enough extra engine to hold on, whatever they drive. Straight behind a car the gas also eases off by itself; out to
// one side it only keeps the pass from being a lunge. reach: px behind a car where the tow starts, gap: where it aims for, most: extra pace
export const DRAFT={reach:700,gap:1.55,most:.34,out:.4,by:40},CHAIN={back:1.42,side:0,brk:80,band:14,max:1}; // gap, back: car lengths. out: seconds off to one side before it helps with a pass. by: how much faster than the car beside it goes by, px/s
export function draft(c,cars,T,inp,dt){const L=T.len,H=DRAFT;let o=null,g=H.reach;for(const x of cars){if(x===c||x.done)continue;const d=(((x.s-c.s)%L)+L*1.5)%L-L*.5;if(d>-46&&d<g){g=d;o=x}}
  let t=0,w=0,side=0;if(o?.bot&&c.sv>60){const len=c.spec.hl+o.spec.hl;side=Math.abs(o.lat-c.lat);w=lim((side-36)/18,0,1);const by=(c.out||0)>H.out&&g<260;
    t=lim(by?.7+(o.sv+30-c.sv)/70:(g-H.gap*len)/130+(o.sv-c.sv)/200,0,by?1.2:1)*H.most*lim(inp.gas*2-.2,0,1)*lim((H.reach-g)/200,0,1);
    if(g>0){const e=(chaseGas(c,{s:c.s+g,sv:o.sv,lat:c.lat},inp,{...CHAIN,back:CHAIN.back*len}).ease||0)*(1-w)+w*lim((c.sv-o.sv-H.by)/40,0,1)*lim((170-g)/40,0,1);if(e>.01)inp={...inp,ease:e}}}
  c.out=side>46?(c.out||0)+dt:Math.max(0,(c.out||0)-dt);c.cu=(c.cu||0)+(t-(c.cu||0))*Math.min(1,dt*2);if(c.cu>.03)c.towed=(c.towed||0)+dt;return inp}
const lim=(v,a,b)=>Math.max(a,Math.min(b,v));
export const mark=u=>u&&u.n>60?Math.round(lim(u.v/u.n*100-u.off,0,100)):0;
// one step of judging. Answers true when the run is over.
export function judge(d,T,t,dt,events){
  d.cars.forEach((c,n)=>{const u=d.sum[n],o=other(d,c),first=leads(d,c);if(c.prog<0||c.prog>=T.n)return;
    for(const e of events)if(e.t==='hit'&&(e.o?!first&&(e.c===c||e.o===c)&&e.p>.2:e.c===c&&e.p>.12)&&t-(u.at??-9)>1){u.off+=HIT;u.at=t}
    if(Math.abs(T.k[c.i])<1/900)return;const style=c.drift?lim(Math.abs(c.slip)/.5,0,1):0;u.n++;
    if(first)u.v+=style*lim((c.spd-90)/170,0,1);else{const g=o.s-c.s,near=o.prog>=T.n?u.last||0:g<-20?0:lim(1-(Math.hypot(o.x-c.x,o.y-c.y)-95)/260,0,1);u.last=near;u.v+=style*(.45+.55*near)}});
  const home=d.cars.filter(c=>c.prog>=T.n).length;if(home)d.end+=dt;return home===2||d.end>5||t>150}
// close a run: remember its marks, and either swap the drivers over or finish
export function nextRun(d){d.pts.push(d.sum.map(mark));if(d.run===1){d.over=true;return false}d.run=1;return true}
export const totals=d=>[0,1].map(n=>d.pts.reduce((a,p)=>a+p[n],0));
