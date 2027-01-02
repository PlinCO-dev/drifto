import {EMOTES,PHRASES,SAYINGS,SAY_GAP} from './chat.js';
import {DIALS,SHOP,has,fitted as dialOf,spec as dialSpec} from './dials.js';import {sizeOf,drawGauge} from './gauges.js';
import {icon} from './icons.js';import {bodyOf,CARS,FLEET,COURSES,TIERS,PAINTS,EBISU} from './data.js';import {addBots,sameLap,lapClock,BOTS,LEVEL as GRADE,TOUGH,duelBot,newDuel,lineUp,judge,nextRun,totals,leads,mark,chaseGas,ONLINE,tow,draft} from './practice.js';
import {buildTrack,spline} from './track.js';
import {makeWorld} from './world.js';import {mk} from './canvas.js';
import {makeCar,gridOrder,stepCar,stepScore,collide,markTandem,pairUp,catchUp,handicap,makeAI,drive,DT,GEARS} from './physics.js';
import {SOUNDS,soundsOf,soundFor} from './turbo.js';import {tuned,groups,levelOf,LEVELS,PARTS,MAX,ALL,rivals,rivalParts,rivalText,total,prize,PASS_PLACE,FIELD,UPGRADES,UNLOCK,openLevel,costOf,gateOf,boostOf,kitted,blown,tuneOf} from './tuner.js';
import {newTalk,heckle,emotes} from './crowd.js';import {nosMax} from './physics.js';
import {WHEELS,NOTICE,LEVEL_AT,levelFor,levelsOpen,byLevel,SMOKES,ITEMS,item,mine,worn,wear,smokeAt,harder} from './wheels.js';import {AFTER,KITS,mods,mineCar,extras,rewards,grant,specOf,nextAt,runsDone} from './diehard.js';import {progress} from './progress.js';import {TEAMS,LIVERIES,TEAM,livery,coat,forCar,canPlain,owns,wearing,goldWins} from './liveries.js';import {ceremony} from './ceremony.js';
import {awake,keepAwake,state as awakeState} from './awake.js';
import * as sv from './save.js';import {KEY} from './save.js';
import * as rec from './records.js';
import {pack,at,REC} from './trace.js';
import {cleanName,nameOk,scoreOk,timeOk,msOf} from './rules.js';
import {loadAssets,need,drawBig,drawThumb,carSheet,loadFace,loadKits,glint,text} from './assets.js';
import {setNav,read,pollPads,pads,padsBlocked,rumble,devName,isTouch,isMobile,touch,bindTouch,resetTouch} from './input.js';
import {tilt,tiltOn,tiltOff,needsAsk} from './tilt.js';
import {track,drone,aloft} from './camera.js';import {HD,canHD,artOf,load as loadHD,fine} from './hd.js';
import * as net from './net.js';
import {crowd,hubOn,iAm,invite,decline} from './hub.js';import {newRemote,heard,stepRemote,bump,cleanCode,codeOk,RATE,SEATS} from './netcode.js';
import {openBoss,bossTyped,bossWarn,bossTools,bossKeys} from './boss.js';import * as added from './mods-load.js';import {STOCK} from './data.js';import {M} from './mech.js';import {makeView,sizeView,drawWorld,hud,fmt,PCOL,smokeSet} from './render.js';
import * as snd from './audio.js';
const $=s=>document.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const cv=$('#game'),cx=cv.getContext('2d');
// ---- saved settings and records ----
const save=sv.clean(sv.raw);HD.on=save.hd&&canHD;
if(sv.raw&&sv.raw.v!==3)try{for(const k of Object.keys(localStorage))if(k.startsWith(KEY+'-ghost-'))localStorage.removeItem(k)}catch{} // from before the courses were extended: they no longer fit
for(const[k,b]of Object.entries(sv.raw?.v===3&&sv.raw.best||{}))if(k.endsWith(':drift')&&COURSES[parseInt(k)]&&b?.s)rec.add(COURSES[parseInt(k)].id,{name:'P1',car:'',score:b.s});
if(save.kits.some(k=>!(sv.raw?.edge?.[k]>0)))sv.store(save); // the speed drawn for a car won before they had one has to stick
let saving=true;const persist=()=>{const ok=sv.store(save);if(!ok&&saving)note('This browser is not letting the game save. Private browsing can cause this');saving=ok};
snd.vol.music=save.mvol;snd.vol.sfx=save.svol;touch.autoGas=save.autoGas;
COURSES.forEach((c,i)=>{const t=save.best[i+':time']?.t;if(t&&!rec.board.fast()[c.id]?.length)rec.merge({_fast:{[c.id]:[{name:save.names[0]||'P1',car:'',ms:msOf(t)}]}})}); // best times from before there was a list
const MODES={race:['Touge race','Beat the pack to the line.'],drift:['Drift attack','Highest drift score wins. Style over speed.'],time:['Time attack','Just you, the clock and your ghost.']};
let R=null,world=null,screen='load',slots=[null,null,null,null],lastDev=isTouch?'t':'k1',paused=false,loading=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
// how a car is painted: its colour, plus the livery it wears
const dress=(id,k)=>coat(id,k==='diehard'?k+Math.max(1,save.kits.length):k); // the livery as painted: the Diehard one counts, a team car falls back on its team colours
const look=(i,paint,liv,wh)=>{const id=FLEET[i].id,k=dress(id,liv??wearing(save,id,COURSES.length)),w=wh??worn(save,FLEET[i].id).w;return PAINTS[paint][1]+(k||w?'|'+k:'')+(w?'|'+w:'')};
// what the online room is told about wheels and smoke, and back again
const fitCode=car=>{const o=worn(save,car);return`${o.w}.${o.s}.${+o.big}`},fitOf=t=>{const[w,s,b]=/^[a-z]*\.[a-z]*\.[01]$/.test(t)?t.split('.'):['','','0'];return{w:Object.hasOwn(WHEELS,w)?w:'',s:Object.hasOwn(SMOKES,s)?s:'',big:b==='1'}};
// ---- race setup ----
const courseOf=k=>k==='ebisu'?EBISU:COURSES[k];let asked=0; // if a second course is asked for while one is loading, the last one asked for is kept
async function getWorld(k,prog){const my=++asked;if(world?.k===k)return world;world=null;
  const T=buildTrack(courseOf(k)),W=makeWorld(T,(await import('./assets.js')).A.propPx);await W.load(prog);const w={k,T,W};if(my===asked)world=w;return w}
const slick=R=>!!(R?.T.c.wet||R?.T.c.snow); // no squeal from the tyres there
function newRace(w,mode,humans,field,attract,online){
  added.useMech(online);const eb=w.k==='ebisu',free=mode==='practice';const lv=stage!==null&&!attract&&!online?rivalsAt(stage):rivals(eb?6:w.k);
  const{T,W}=w,cars=[],n=humans.length+field;const recK=w.k+':'+mode;
  const used=new Set(humans.map(h=>h.car)),pool=CARS.map((_,i)=>i).filter(i=>!used.has(i)&&(attract||lv.levels.includes(levelOf(FLEET[i])))).sort(()=>Math.random()-.5);
  {const s2=CARS.findIndex(c=>c.id==='ap1'),i=pool.indexOf(s2);if(i>0){pool.splice(i,1);pool.unshift(s2)}} // the S2000 shows up wherever its class races
  const vs=free&&foe>=0&&drill==='solo'&&!attract;if(eb){if(vs)humans=humans.slice(0,2);else addBots(T,cars,field);field=0}
  const grid=Array.from({length:field},(_,q)=>tuned(FLEET[pool[q%pool.length]],attract?null:rivalParts(lv,q)));
  for(const[q,g]of gridOrder(grid).entries()){const c=makeCar(grid[g],T,q,n);c.paint=PAINTS[(q*3+1+w.k)%PAINTS.length][1];c.ai=makeAI((attract?.75:lv.skill*M.rivals)+Math.random()*.08,q+1,attract?.3:lv.agg);c.name=c.spec.code;c.col='#dfe6f4';cars.push(c)}
  const pl=humans.map((h,q)=>{const c=makeCar(myCar(h.car),T,field+q,n);c.help=lv.help;if(free)c.bestLap=0;c.paint=look(h.car,h.paint);c.puff=worn(save,FLEET[h.car].id);c.col=PCOL[h.slot];c.tag='P'+(h.slot+1);c.name='P'+(h.slot+1);c.dev=h.dev;cars.push(c);return{...h,dial:dialOf(save,FLEET[h.car].id),carI:h.car,car:c,col:PCOL[h.slot],view:makeView(),talk:newTalk(),rec:[]}});
  if(online){cars.length=0;online.players.forEach((p,q)=>{const me=p.seat===online.you,k=FLEET[p.car],c=me?pl[0].car:{};Object.assign(c,makeCar(me?myCar(p.car,online.tuned?p.parts:{}):tuned(specOf(null,k),online.tuned?p.parts:{}),T,q,online.players.length));c.paint=me?look(p.car,p.paint,p.liv):friendLook(p);c.name=c.tag=p.name;c.col=PCOL[p.seat];c.seat=p.seat;if(!me){c.net=newRemote();c.puff=fitOf(p.fit)}else c.puff=worn(save,k.id);cars.push(c)});pl[0].col=PCOL[online.you]}
  if(!attract&&(!free||online)){for(const p of pl)p.car.tune=tuneOf(save.parts[p.car.spec.id]);if(online)for(const c of cars)c.tune=online.tuned?tuneOf(online.players.find(p=>p.seat===c.seat).parts):0;handicap(online?cars:pl.map(p=>p.car),online)}
  R={T,W,k:w.k,online,mode,cars,humans:pl,rank:[...cars],laps:T.loop?T.c.laps:1,t:attract||free?0:-3.6,time:0,state:attract||free?'run':'count',smoke:[],sparks:[],over:false,endT:0,attract,reduced,placed:0,showGhost:save.ghost&&!online,best:mode==='time'?save.best[recK]?.t:0,recK,top:attract||free?null:rec.top(T.c.id),quick:attract||free?null:rec.fastest(T.c.id),stage:attract?null:stage};
  if(attract){R.humans=[{car:cars[0],col:'#fff',view:makeView(),attract:1}];for(let i=0;i<120*7;i++)simStep(DT)}
  if(mode==='time'&&pl.length===1){try{R.ghost=JSON.parse(localStorage.getItem(KEY+'-ghost-'+w.k))}catch{}if(R.ghost&&!(R.ghost.f?.length>6))R.ghost=null}
  if(free){R.laps=Infinity;R.showGhost=false;R.drill=drill;for(const p of pl)p.car.bestEver=save.best['ebisu:lap']?.t||0;roomSign();if(online){R.rank=[...cars];R.duel=newDuel(...cars);lineUp(R.duel,T);R.state='count'}if(vs){const me=pl[0].car,b=pl[1]?.car||duelBot(T,foe);if(!pl[1])cars.push(b);R.rank=[...cars];R.duel=newDuel(me,b);lineUp(R.duel,T);R.t=-3.6;R.state='count'}}
  if(!attract&&!free&&stage===null&&!online){const r=R;rec.ghost(T.c.id,mode==='drift'?'drift':'time').then(g=>{r.leader=g})}
  if(!attract)snd.engines(pl.map(p=>p.car.spec),slick(R));else snd.engines([]);layout();return R}
let countN=4,shownAt=0;
function simStep(dt){
  const ev=[],{T}=R,hear=!R.attract||R.hear;R.t+=R.attract&&R.t<0?0:dt;const go=R.t>=0;if(R.state==='count'){const n=Math.ceil(-R.t);if(n<countN&&n<=3&&n>0){countN=n;snd.beep(520,.16)}if(go){R.state='run';countN=4;snd.beep(1040,.45)}}
  const free=R.mode==='practice';if(free&&R.humans[0])sameLap(R.cars,R.humans[0].car,T);
  if(go&&R.duel&&R.online)tow(R.duel,dt);
  if(go&&R.cars.length>1&&!free)catchUp(R.cars,dt,T);
  if(!R.attract){const door=save.tcs===0;for(const c of R.cars)c.door=door&&!c.ai?.crew;if(go&&(door||R.door))pairUp(R.cars,dt,T);R.door=door} // TCS off: the whole field drifts door to door
  for(const c of R.cars){if(c.net){stepRemote(c,T,R.t,dt);if(go&&!c.lost)fx(c,dt);continue}let inp;const p=R.humans.find(h=>h.car===c&&!R.attract);
    if(c.done){const past=c.prog-(T.loop?0:T.raceLen);c.ai||=makeAI(.5,2);inp=drive(c.ai,c,T,R.cars,null,dt);if(!T.loop){inp.gas=0;inp.hb=false;inp.brake=past>4?1:.4;if(c.vf<8){inp.brake=0}}else if(c.spd>220)inp.gas=0}
    else if(p){c.assist=1;c.tcs=save.tcs;c.eb=save.eb;inp=p.inp||(p.inp=read(p.dev,solo()));}else inp=drive(c.ai,c,T,R.cars,R.attract?null:R.lead,dt);
    if(p&&go&&R.duel&&!leads(R.duel,c))inp=chaseGas(c,R.duel.cars[R.duel.run],inp,R.online?ONLINE:undefined);
    if(p&&go&&free&&!R.duel)inp=draft(c,R.cars,T,inp,dt); // a place in the chain holds itself open
    if(!go)inp={...inp,brake:1,gas:0,hb:false,steer:inp.steer,rev:inp.gas};
    if(go||R.attract)stepCar(c,inp,T,dt,ev);else{c.rpm+=((inp.rev?.75:.2)-c.rpm)*dt*7;c.gas=inp.rev;c.steer=0}
    if(!c.done&&go)stepScore(c,dt);if(free&&p&&!R.duel){const s=lapClock(c,T,R.t);if(s){snd.beep(1320,.25,.12,'triangle');const b=save.best['ebisu:lap']?.t;if(s>15&&!c.helped&&(!b||s<b)){save.best['ebisu:lap']={t:s};persist();c.pop={txt:b?'NEW BEST LAP':'LAP '+fmt(s),t:1.4}}}}
    if(go)fx(c,dt);
    const goal=T.loop?T.n*R.laps:T.raceLen;if(!c.done&&c.prog>=goal&&!R.attract){c.done=R.t;c.place=++R.placed;if(c.combo){c.score+=Math.round(c.combo*c.mult);c.combo=0}if(R.online){tellDone(c);places()}if(p){snd.beep(1320,.5,.2,'triangle');rumble(p.dev,.5,.8,250)}}}
  for(let i=0;i<R.cars.length;i++)for(let j=i+1;j<R.cars.length;j++)(R.online?bump:collide)(R.cars[i],R.cars[j],ev);
  markTandem(R.cars);if(R.duel&&go&&!R.over&&!R.duel.shut){const e=judge(R.duel,T,R.t,dt,ev);if(R.online)markOwn(e);else if(e)duelRun()}
  for(const e of ev){const hs=R.humans.filter(h=>h.car===e.c||h.car===e.o);if(e.t==='hit'){if(e.p>.12){for(let i=0;i<4+e.p*14;i++)R.sparks.push({x:e.x,y:e.y,vx:(Math.random()-.5)*260,vy:(Math.random()-.5)*260,h:5,vh:50+Math.random()*60,t:0,l:.2+Math.random()*.35});if(hs.length&&hear)snd.thud(e.p);if(hs.length&&!R.attract){for(const h of hs){h.view.shake=Math.max(h.view.shake,e.p);rumble(h.dev,e.p,.6,160)}}}}
    else if(e.t==='nos'||e.t==='jump'||e.t==='land'){if(hs.length&&!R.attract){if(e.t==='nos')snd.nos();else snd.thud(e.t==='land'?.7:.25);for(const h of hs){if(e.t==='land'&&!reduced)h.view.shake=Math.max(h.view.shake,.5);rumble(h.dev,.7,.8,220)}}
      if(e.t==='land')for(let i=0;i<16;i++)R.smoke.push({x:e.c.x,y:e.c.y,vx:(Math.random()-.5)*190,vy:(Math.random()-.5)*150,t:0,l:.5+Math.random()*.5,s:3,g:7,up:6,a:.6,z:0})}
    else if(e.t==='shift'&&hs.length&&!R.attract){if(e.c.boost>.5&&e.c.spec.turbo){const c=e.c;for(let i=0;i<3;i++)R.sparks.push({x:c.x-Math.cos(c.a)*c.spec.hl+Math.random()*3,y:c.y-Math.sin(c.a)*c.spec.hl-1,vx:-Math.cos(c.a)*40,vy:-Math.sin(c.a)*40,h:2,vh:0,t:0,l:.12+Math.random()*.08,fl:1})}}}
  for(const L of[R.smoke,R.sparks])for(let i=L.length-1;i>=0;i--){const p=L[i];p.t+=dt;if(p.t>p.l){L[i]=L.at(-1);L.pop();continue}p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.vh!==undefined){p.h+=p.vh*dt;p.vh-=380*dt;if(p.h<0){p.h=0;p.vh*=-.4}}else{p.vx*=1-dt*2;p.vy*=1-dt*2}}
  R.lead=R.humans.length?R.humans.reduce((a,b)=>b.car.prog>a.car.prog?b:a).car:null}
const solo=()=>R&&R.humans.filter(h=>h.dev?.[0]==='k').length===1;
function fx(c,dt){if(c.air){c.wp=null;return}if(c.nt>0&&Math.random()<dt*90){const a=c.a,s=(Math.random()-.5)*c.spec.hwid;R.sparks.push({x:c.x-Math.cos(a)*c.spec.hl-Math.sin(a)*s*.6,y:c.y-Math.sin(a)*c.spec.hl+Math.cos(a)*s*.6-2,vx:c.vx-Math.cos(a)*170,vy:c.vy-Math.sin(a)*170,h:2,vh:0,t:0,l:.16+Math.random()*.12,fl:2})}
  const col=c.puff?.s?smokeAt(c.puff.s,R.t):undefined,T=R.T,ca=Math.cos(c.a),sa=Math.sin(c.a),as=Math.abs(c.slip),sl=(c.drift&&as>.12)||(c.hb&&c.spd>60)||(c.gas>.8&&c.spd<70&&c.spd>4&&R.t<1.6);
  const ar=-c.spec.axR,tr=c.spec.hwid-3,w=[-tr,tr].map(s=>[c.x-ca*ar-sa*s,c.y-sa*ar+ca*s]);
  if(sl){if(c.wp)w.forEach((q,i)=>R.W.skid(c.wp[i][0],c.wp[i][1],q[0],q[1],.10+Math.min(.12,as*.14)));c.wp=w;c.sm=(c.sm||0)+dt*(14+34*Math.min(1,as*1.4))*(c.spd>40?1:.7);
    if(c.bot||c.puff?.big){ // the practice regulars, and anybody on big smoke tyres: an unbroken bank of smoke along the outside of the bend. Only drawn up near a player.
      c.sm+=dt*Math.max(0,c.spd-230)*.2;
      if(!R.humans.some(h=>Math.abs(h.car.x-c.x)+Math.abs(h.car.y-c.y)<1100)){c.sm=0;return}
      const ux=c.vx/c.spd,uy=c.vy/c.spd,on=ca*ux+sa*uy,out=Math.min(1,as*1.6)*70/(Math.hypot(ca-on*ux,sa-on*uy)||1),ox=-(ca-on*ux)*out,oy=-(sa-on*uy)*out; // it rolls off the outside of the bend, where the tail points, and leaves the cars behind in the clear
      while(c.sm>1){c.sm-=.62;if(R.smoke.length>1100)break;const q=w[Math.random()*2|0];R.smoke.push({x:q[0]+(Math.random()-.5)*6,y:q[1]-2,vx:c.vx*.1+ox+(Math.random()-.5)*50,vy:c.vy*.1+oy+(Math.random()-.5)*50,t:0,l:.5+Math.random()*.6,s:5+Math.random()*5,g:9+Math.random()*7,up:12+Math.random()*18,a:.56+Math.min(.24,as*.26),z:Math.random()<.06,big:1,col})}return}
    while(c.sm>1){c.sm--;if(R.smoke.length>520)break;const q=w[Math.random()*2|0];R.smoke.push({x:q[0],y:q[1]-2,vx:c.vx*.22+(Math.random()-.5)*34,vy:c.vy*.22+(Math.random()-.5)*34,t:0,l:.7+Math.random()*.7,s:2+Math.random()*3,g:6+Math.random()*4,up:8+Math.random()*10,a:.62,z:Math.random()<.45,col})}}
  else{c.wp=null;if((T.c.wet||T.c.snow)&&c.spd>150&&Math.random()<dt*22&&R.smoke.length<420){const q=w[Math.random()*2|0];R.smoke.push({x:q[0],y:q[1],vx:c.vx*.1,vy:c.vy*.1,t:0,l:.4,s:0,g:3,up:4,a:.4,z:true})}}}
function ranking(){const f=c=>c.done?1e7-c.place:c.prog+((c.x-R.T.x[c.i])*R.T.tx[c.i]+(c.y-R.T.y[c.i])*R.T.ty[c.i])/R.T.d;R.rank=[...R.cars].sort((a,b)=>f(b)-f(a))}
// ---- viewports ----
let ins={l:0,r:0,t:0,b:0},dpr=1;
// High def cars: finer art, fetched as it is needed
function setHD(on){save.hd=on;HD.on=on&&canHD;layout();for(const c of $$('#slots canvas, #r-car, #sh-car, #o-me'))fine(c,204,216)}
// a race waits a moment for its cars' fine art, but starts without it on a slow line
const hdReady=ids=>HD.on?Promise.race([Promise.allSettled([...new Set(ids)].map(i=>loadHD('cars',i))),new Promise(r=>setTimeout(r,5000))]):0;
function layout(){dpr=Math.min(3,devicePixelRatio||1);const W=innerWidth,H=innerHeight;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);const cs=getComputedStyle($('#safe'));ins={l:parseFloat(cs.paddingLeft)*dpr,r:parseFloat(cs.paddingRight)*dpr,t:parseFloat(cs.paddingTop)*dpr,b:parseFloat(cs.paddingBottom)*dpr};
  if(!R)return;R.dpr=dpr;R.barW=W>H&&!canFull?110:162;const w=cv.width,h=cv.height,n=R.humans.length,g=n>1?Math.max(2,Math.round(3*dpr)):0,wide=w>h*1.05;
  const X=(w-g)/2|0,Y=(h-g)/2|0;const B=n===1?[[0,0,w,h]]:n===2?(wide?[[0,0,X,h],[X+g,0,w-X-g,h]]:[[0,0,w,Y],[0,Y+g,w,h-Y-g]]):[[0,0,X,Y],[X+g,0,w-X-g,Y],[0,Y+g,X,h-Y-g],[X+g,Y+g,w-X-g,h-Y-g]];
  R.humans.forEach((p,i)=>{p.box=B[i];const[x,y,a,b]=B[i];p.ins={l:x?0:ins.l,t:y?0:ins.t,r:x+a>=w-2?ins.r:0,b:y+b>=h-2?ins.b:0};sizeView(p.view,a,b,p.attract&&!reduced?1.18:1)});R.free=n===3?B[3]:null}
addEventListener('resize',layout);addEventListener('orientationchange',()=>setTimeout(layout,200));
function draw(dt,alpha){
  if(!R){cx.fillStyle='#10182a';cx.fillRect(0,0,cv.width,cv.height);return}
  R.time+=dt;ranking();cx.imageSmoothingEnabled=false;if(R.humans.length>1){cx.fillStyle='#f4f4ee';cx.fillRect(0,0,cv.width,cv.height)}
  if(R.ghost){const q=R.t*15,i=Math.floor(q),f=R.ghost.f,n=f.length/3;R.ghostAt=q>=0&&i<n-1?[0,1].map(k=>f[i*3+k]+(f[i*3+3+k]-f[i*3+k])*(q-i)).concat(f[i*3+2]/100):null}
  R.leadAt=R.leader?at(R.leader.tr,R.t):null;
  if(!R.attract&&!paused&&R.state==='run')if(save.talk){const free=R.mode==='practice';if(!free)emotes(R.cars,dt,R.rank[0],save.talk>1);for(const p of R.humans)heckle(p.talk,p.car,free?1:R.rank.indexOf(p.car)+1,free?1:R.cars.length,R.W.spots,R.T,dt,save.talk>1)}
  for(const p of R.humans){const v=p.view;if(p.attract&&!reduced)drone(v,R.cars,dt,R.T,document.body.classList.contains('idle'));else track(v,p.car,paused?0:dt,R.T,.40,R.cars);const g=drawWorld(v,R,alpha,cx,p.box);if(v.dr){aloft(cx,v,p.box);continue}if(!R.attract&&screen==='race')hud(g,v,R,p,p.ins);if(v.direct)g.restore();else cx.drawImage(v.out,0,0,v.out.width,v.out.height,p.box[0],p.box[1],v.w*v.s,v.h*v.s)
    if(R.humans.length>1){cx.fillStyle='#f4f4ee';}}
  if(R.humans.length>1){const g=Math.max(2,Math.round(3*dpr));cx.fillStyle='#f4f4ee';const[,,a,b]=R.humans[0].box;if(a<cv.width)cx.fillRect(a,0,g,cv.height);if(b<cv.height)cx.fillRect(0,b,cv.width,g)}
  if(R.free){const[x,y,a,b]=R.free,s=Math.max(1,Math.round(b/210)),w=Math.ceil(a/s),h=Math.ceil(b/s);const f=R.fcv||(R.fcv=mk(2,2));if(f.width!==w||f.height!==h){f.width=w;f.height=h}const g=f.getContext('2d');g.fillStyle='#17489c';g.fillRect(0,0,w,h);g.strokeStyle='#f4f4ee';g.strokeRect(4.5,4.5,w-9,h-9);
    const m=R.W.mini,k=Math.max(1,Math.floor((h-24)/m.cv.height));g.imageSmoothingEnabled=false;const ox=14,oy=(h-m.cv.height*k)>>1;g.drawImage(m.cv,ox,oy,m.cv.width*k,m.cv.height*k);for(const c of R.cars){g.fillStyle=c.col;g.fillRect(Math.round((c.x*m.k+m.o)*k)+ox-2,Math.round((c.y*m.k+m.o)*k)+oy-2,5,5)}
    const X=ox+m.cv.width*k+10;R.rank.slice(0,Math.floor((h-24)/18)).forEach((c,i)=>text(g,`${i+1} ${c.name}`,X,14+i*18,{col:c.col}));cx.drawImage(f,0,0,w,h,x,y,w*s,h*s)}}
// ---- main loop ----
const levelDot=$('#level i');let last=0,acc=0,recT=0,nosN=-1;
// Some phones turn the screen off without telling the page. They do stop drawing, so no frames for two seconds counts as well.
let still=0;setInterval(()=>{if(++still>4)snd.sleep(true)},500);
for(const n of['pagehide','freeze'])addEventListener(n,()=>snd.sleep(true),true);addEventListener('pageshow',()=>{if(!document.hidden)snd.sleep(false)});
function frame(now){requestAnimationFrame(frame);still=0;if(!document.hidden)snd.sleep(false);const dt=Math.min(.05,(now-last)/1000||0);last=now;pollPads();keepAwake(now,note);
  if(R&&!paused&&!loading){if(R.humans.length===1&&!R.attract)whoDrives(R.humans[0]);for(const p of R.humans)if(!R.attract){p.inp=R.online&&screen!=='race'?{steer:0,gas:0,brake:1,hb:false}:read(p.dev,solo());if(p.inp.lost&&!p.lost&&!R.over)pause(true);p.lost=p.inp.lost}
    if(R.online&&!R.over){const T1=(net.now()-R.online.at)/1000;if(T1-R.t>.6)R.t=T1-DT;acc=T1-R.t;for(let i=0;acc>=DT&&i<30;i++){simStep(DT);acc-=DT}acc=Math.max(0,Math.min(DT,acc)); // the room's clock drives the race
      const c=R.humans[0].car;if(R.t>0&&R.t-(R.sent||0)>=1/RATE-.004){R.sent=R.t;net.sendCar(c,R.t)}}
    else{acc+=dt;while(acc>=DT){simStep(DT);acc-=DT}}
    if(!R.attract){for(const p of R.humans){const c=p.car;while(R.mode!=='practice'&&R.t>=0&&(c.done||R.t)*REC>=p.rec.length/3&&p.rec.length<60000)p.rec.push(Math.round(c.x),Math.round(c.y),Math.round(c.a*100))}
      R.humans.forEach((p,i)=>{snd.engineSet(i,p.car,!p.car.done);const c=p.car;if(c.drift&&c.spd>100&&(p.rt=(p.rt||0)+dt)>.1){p.rt=0;rumble(p.dev,.05,Math.min(.45,Math.abs(c.slip)*.5),110)}});
      if(R.online){const c=R.humans[0].car;if(!R.over&&(c.done&&R.t-c.done>2.5||R.online.over))finish()}const left=R.online?1:R.humans.filter(p=>!p.car.done).length;if(left<R.humans.length)R.endT+=dt;if(!R.over&&!R.online&&(!left&&R.endT>2.2&&R.humans.every(p=>R.t-p.car.done>2)||R.endT>45))finish()}
    else{if(R.cars.some(c=>c.prog>R.T.raceLen*(R.T.loop?2:1)-20))newRace(world,'race',[],4,true);
      // the demo is heard only while the menu has faded out: the car the camera is on, and the one nearest to it
      const on=R.hear=screen==='title'&&document.body.classList.contains('idle')&&!document.hidden,a=R.cars[0];if(on&&!R.heard)R.heard=[a,[...R.cars].filter(c=>c!==a).sort((x,y)=>Math.abs(x.s-a.s)-Math.abs(y.s-a.s))[0]].filter(Boolean);snd.demo(on,R,R.heard||[],slick(R))}}
  if(screen==='race'&&R&&!R.attract){const q=R.humans.find(p=>p.dev==='t'),n=q?Math.floor(q.car.nos):0;if(q&&n!==nosN){nosN=n;$('#tnos b').textContent=n;$('#tnos').classList.toggle('off',n<1)}}
  if(tilt.live&&screen==='race')levelDot.style.transform=`translateX(${tilt.steer*levelDot.parentNode.clientWidth*.44}px)`;
  if(screen==='trophy')drawTrophy(now);else draw(dt,paused?0:acc)}
// 1v1: one run is over. Swap the cars over, or show who won. Nothing is paid.
// Online, each device marks its own driver and the room collects the marks, swaps the runs and calls the end.
function markOwn(end){const d=R.duel,me=R.humans[0].car;d.shut=end;if(d.sent?.run===d.run||!end&&me.prog<R.T.n)return;d.sent={t:'mark',run:d.run,m:mark(d.sum[d.cars.indexOf(me)])};me.combo=0;me.pop={txt:d.run?'DONE':'SWAP OVER',t:2};snd.beep(1320,.5,.2,'triangle');net.send(d.sent)}
function duelSwap(m){const d=R.duel;if(d.run===m.run)return;d.pts=[m.marks[0]];d.run=1;d.shut=false;lineUp(d,R.T);for(const c of d.cars)if(c.net)c.net=newRemote();R.online.at=m.at;R.sent=-99;R.t=Math.min((net.now()-m.at)/1000,0)-DT;R.state='count';countN=4;acc=0;R.smoke.length=0;snd.beep(880,.3)}
function duelEnd(m){const d=R.duel;if(R.over)return;if(m)d.pts=m.marks;else while(d.pts.length<2)d.pts.push(d.pts.length===d.run?d.sum.map(mark):[0,0]);d.left=m?.left;d.over=R.over=true;for(const c of d.cars){c.done=Math.max(R.t,1);c.combo=0}snd.beep(1320,.5,.2,'triangle');snd.engines([]);show('results')}
function duelRun(){const d=R.duel;if(nextRun(d)){lineUp(d,R.T);R.t=-3.6;R.state='count';countN=4;R.smoke.length=0;snd.beep(880,.3);return}
  R.over=true;for(const c of d.cars){c.done=R.t;if(c.combo)c.combo=0}snd.beep(1320,.5,.2,'triangle');snd.engines([]);show('results')}
function finish(){if(R.mode==='practice')return;R.over=true;bank();snd.engines([]);if(R.prizes.length)award(R.prizes,'results');else show('results')}
// ---- interface ----
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
function show(s){screen=s;if(s==='title')snd.mood(0);if(!['garage','shop','cars','online'].includes(s))snd.revStop();$('#note').hidden=true;shownAt=performance.now();for(const e of $$('.screen'))e.hidden=e.id!==s;document.body.dataset.s=s;const tp=R&&!R.attract&&s==='race'&&R.humans.some(h=>h.dev==='t');$('#touch').hidden=!tp;if(tp)$('#tnos').hidden=!nosMax(R.humans.find(h=>h.dev==='t').car.spec);if(!tp)resetTouch();awake(s==='loading'||s==='online'&&!!net.room()||s==='trophy'||s==='race'&&R&&!R.attract);holdTurn();aboutMe();({career:rCareer,practice:rPractice,trophy:rTrophy,savedata:rSave,title:rTitle,cars:rCars,shop:rShop,records:rRecords,setup:rSetup,progress:rProgress,boss:openBoss,online:rOnline,garage:rGarage,results:rResults,pause:rPause}[s]||(()=>{}))();focusFirst()}
const items=()=>$$('.screen:not([hidden]) [data-n]').filter(e=>e.offsetParent&&!e.disabled);
const firstItem=()=>{const L=items();return L.find(e=>e.matches('[data-first]'))||L[0]}; // only what can be seen: a hidden part of the screen may have its own
function focusFirst(){const e=firstItem();e?.focus({preventScroll:true,focusVisible:true})}
function move(dir){const L=items(),a=document.activeElement;if(!L.includes(a))return focusFirst();if(a.type==='range'&&(dir==='left'||dir==='right')){a.value=+a.value+(dir==='left'?-1:1);a.oninput();return}const r=a.getBoundingClientRect(),X=r.left+r.width/2,Y=r.top+r.height/2;let b=null,bs=1e9;
  for(const wide of screen==='online'?[0,1]:[0]){if(b)break; // in a room, left and right also cross to the panel next door
  for(const e of L){if(e===a)continue;const q=e.getBoundingClientRect(),dx=q.left+q.width/2-X,dy=q.top+q.height/2-Y,[p,o]=dir==='left'?[-dx,dy]:dir==='right'?[dx,dy]:dir==='up'?[-dy,dx]:[dy,dx];if(p<6||(dir==='left'||dir==='right')&&!wide&&(q.bottom<=r.top||q.top>=r.bottom))continue;const s=p+Math.abs(o)*(dir==='up'||dir==='down'?.7:3);if(s<bs){bs=s;b=e}}}
  if(!b&&a.type==='range'&&dir==='up')b=firstItem(); // left and right move the slider, so give it a way out
  if(b){b.focus({focusVisible:true});b.scrollIntoView({block:'nearest',inline:'nearest'});snd.ui('mv')}}
let leaveAt=-1e4; // B is the handbrake too: one press must not cost somebody their room
setNav((dev,a,rep)=>{snd.unlock();if(asking&&a!=='typed'){askNav(dev,a,rep);return}if(loading||stir()&&!(a==='ok'&&document.activeElement.id==='t-set'))return;if(a==='typed')return screen==='boss'?bossTyped():screen==='results'?$('#r-again').focus({focusVisible:true}):screen==='online'?(document.activeElement.id==='o-key'?joinTyped():$('#o-make').focus({focusVisible:true})):0;lastDev=dev;
  if(screen==='results'&&(rep||performance.now()-shownAt<900))return; // thumbs are still on the stick and gas
  if(screen==='race'){if((a==='start'||(a==='back'&&dev==='k1'))&&!rep)pause(true);return}
  if(screen==='pause'&&(a==='start'||a==='back'))return pause(false);
  if(screen==='garage')return garageNav(dev,a,rep);
  if(a==='tune'||a==='cars')return;
  if(dev[0]==='g'&&screen!=='boss'&&document.activeElement.matches('input:not([type=range])')&&a!=='start'&&a!=='back'){if(!rep||a!=='ok')padType(document.activeElement,a);return}
  if(a==='ok'||a==='start'){if(!rep){const e=document.activeElement;if(items().includes(e)){snd.ui('ok');e.click()}else focusFirst()}}
  else if(a==='back'){if(screen==='online'&&net.room()&&dev[0]==='g'&&performance.now()-leaveAt>3000){leaveAt=performance.now();return note('Press again to leave the room')}const bk=$('.screen:not([hidden]) [data-back]');if(bk)bk.click();else if(screen==='title'){if(!$('#t-tog').hidden){snd.ui('back');setOpen(false);$('#t-set').focus({focusVisible:true})}}else if(screen==='setup'){snd.ui('back');show('title')}else if(screen==='results')$('#r-menu').click()}else move(a)});
for(const n of['pointerup','touchend','click','keydown'])addEventListener(n,()=>snd.audible()||snd.unlock(),{capture:true,passive:true});
addEventListener('pointerdown',e=>{snd.unlock();lastDev=e.pointerType==='touch'?'t':'k1'},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)snd.sleep(true);else snd.unlock();if(document.hidden&&screen==='race'&&!R?.online)pause(true)});
function pause(on){if(R?.online&&!R.over){if(screen==='race'||screen==='pause')show(on?'pause':'race');return} // nobody can stop an online race: this only opens the menu
  if(on===paused||!R||R.attract||R.over)return;paused=on;if(on){R.humans.forEach((p,i)=>snd.engineSet(i,p.car,false));show('pause')}else show('race')}
$('#tpause').onclick=()=>pause(true);
const LEVEL=['off','balanced','aggressive'],TALK=['off','on','aggressive'];
// settings: a switch for each choice, on the title and in the pause menu. All of them are remembered.
const sw=(attr,l,on)=>`<button data-n ${attr} role="switch" aria-checked="${!!on}"><span>${l}</span><b>${on?'on':'off'}</b></button>`;
const slide=(k,l,v,lo=0)=>`<label class="vol"><span>${l}</span><input data-n data-v="${k}" type="range" min="${lo}" max="10" step="1" value="${v}" aria-label="${l} ${lo?'strength':'volume'}"><b>${v||'off'}</b></label>`;
const flip=(b,on)=>{b.setAttribute('aria-checked',!!on);b.querySelector('b').textContent=on?'on':'off'};
function toggles(el){el.innerHTML=slide('mvol','Music',save.mvol)+slide('svol','Sound',save.svol)+slide('eb','Handbrake',save.eb,1)+(canFull?sw('data-full','Full screen',wantFull):'')+(isTouch?sw('data-tilt','Tilt steering',wantTilt)+sw('data-k="autoGas"','Auto gas',save.autoGas):'')+`<button data-n class="tune"><span>Next song</span><b>${snd.song()?.name||'mix'}</b></button>`+`<button data-n class="stab" data-talk><span>Crowd talk</span><b>${TALK[save.talk]}</b></button>`+(canHD?sw('data-hd','High def cars',save.hd):'')+sw('data-k="ghost"','Leader ghost',save.ghost)+`<button data-n class="stab" data-tcs><span>TCS</span><b>${LEVEL[save.tcs]}</b></button>`+(el.id==='t-tog'?'<button data-n id="t-adv" class="adv"><span>Advanced settings</span></button>':'');const av=el.querySelector('#t-adv');if(av)av.onclick=()=>show('boss');
  el.querySelector('.tune').onclick=()=>{snd.nextSong();for(const b of $$('.tune b'))b.textContent=snd.song().name};
  for(const e of $$('[data-v]',el))e.oninput=()=>{const v=+e.value,k=e.dataset.v;save[k]=v;persist();e.nextElementSibling.textContent=v||'off';if(k==='eb')return;snd.vol[k==='mvol'?'music':'sfx']=v;snd.setVol();if(k==='svol')snd.ui('mv')};
  const tk=el.querySelector('[data-talk]'),st=el.querySelector('[data-tcs]');tk.onclick=()=>{save.talk=(save.talk+1)%3;persist();tk.lastElementChild.textContent=TALK[save.talk];
    if(R){for(const p of R.humans)if(p.talk&&!save.talk)p.talk.say=null;for(const c of R.cars){if(!save.talk)c.say=null;if(save.talk<2)c.emo=null}}}; // off: nobody says a word
  const hq=el.querySelector('[data-hd]');if(hq)hq.onclick=()=>{setHD(!save.hd);persist();hq.setAttribute('aria-checked',save.hd);hq.lastElementChild.textContent=save.hd?'On':'Off'};
  st.onclick=()=>{save.tcs=(save.tcs+1)%3;persist();st.lastElementChild.textContent=LEVEL[save.tcs]};
  const f=el.querySelector('[data-full]'),t=el.querySelector('[data-tilt]');if(f)f.onclick=fullFlip;if(t)t.onclick=tiltFlip;
  for(const b of $$('[data-k]',el))b.onclick=()=>{const k=b.dataset.k;save[k]=!save[k];persist();
    if(R)R.showGhost=save.ghost;snd.vol.music=save.mvol;snd.vol.sfx=save.svol;touch.autoGas=save.autoGas;$('#tgas').hidden=save.autoGas;snd.setVol();flip(b,save[k])}}
// Tilt steering takes the joystick's place while it is on. The choice is kept for each player name (save.tilts), and as the
// default for this device (save.tilt). wantTilt is what the switches show; askTilt: a saved choice is waiting for a tap,
// because iPhones only show their permission prompt straight from one.
let wantTilt=save.tilt,askTilt=false;
const tiltName=()=>save.names[(slots.find(s=>s?.dev==='t')||(R&&!R.attract&&R.humans.find(h=>h.dev==='t')))?.slot??0];
function keepTilt(on){save.tilt=on;const n=tiltName();if(n)save.tilts[n]=on;persist()}
function tiltShow(){for(const b of $$('[data-tilt]'))flip(b,wantTilt);$('#touch').classList.toggle('tilting',tilt.live);if(tilt.live)resetTouch()}
let noteT=0;function note(t){const e=$('#note');e.textContent=t;e.hidden=false;clearTimeout(noteT);noteT=setTimeout(()=>e.hidden=true,4500)}
async function tiltStart(byHand){wantTilt=true;askTilt=false;const p=tiltOn();tiltShow();const err=await p;if(err===null)return;
  if(err==='tap'){askTilt=true;setTimeout(()=>note('Tap the screen to allow tilt steering'),60)}else if(err){wantTilt=false;if(err!=='quiet')setTimeout(()=>note(err),60)}else if(byHand)keepTilt(true);tiltShow()} // a refusal never overwrites a saved choice: the next visit asks again
function tiltStop(){wantTilt=askTilt=false;tiltOff();tiltShow()}
function tiltFlip(){if(wantTilt&&!askTilt){tiltStop();keepTilt(false)}else tiltStart(true)}
// bring back the choice of whoever holds the phone
function tiltFor(){if(!isTouch)return;const n=tiltName(),on=(n?save.tilts[n]:undefined)??save.tilt;if(on===wantTilt&&(!on||tilt.on||askTilt))return;if(!on)return tiltStop();if(needsAsk()){wantTilt=askTilt=true;tiltShow()}else tiltStart()}
$('#ttilt').onclick=tiltFlip;
if(isTouch)addEventListener('click',e=>{if(askTilt&&!e.target.closest?.('[data-tilt],input')){tiltStart();heldTap=true;setTimeout(()=>heldTap=false)}},true);let heldTap=false;
tiltFor();
for(const b of $$('[data-ico]'))b.insertAdjacentHTML('afterbegin',icon(b.dataset.ico));
// the settings stay folded away until the gear is pressed
function setOpen(on){$('#t-tog').hidden=!on;$('#t-set').setAttribute('aria-expanded',on);$('#title').classList.toggle('open',on);if(on)$('#t-tog').scrollIntoView({block:'nearest'})}
$('#t-set').onclick=()=>setOpen($('#t-tog').hidden);
// Left alone for three seconds, the title menu fades out and the demo behind it has the screen to itself. The first touch, key,
// button or move of the mouse only brings the menu back. It stays while the settings are open or a message is showing.
// A press on Settings, or on anything while the menu is still fading, does what it says as well.
const IDLE=3000,FADE=600;let stirred=performance.now(),wokeAt=-1e9,idleAt=0,fading=false;
const meant=b=>b&&(fading||b.id==='t-set');
function stir(){const t=stirred=performance.now();if(document.body.classList.contains('idle')){document.body.classList.remove('idle');wokeAt=t;fading=t-idleAt<FADE}return screen==='title'&&t-wokeAt<120}
for(const n of['pointerdown','pointermove','wheel','keydown','input','focusin'])addEventListener(n,stir,{capture:true,passive:true});
addEventListener('click',e=>{if(screen==='title'&&performance.now()-wokeAt<700&&e.detail){e.preventDefault();e.stopImmediatePropagation();wokeAt=-1e9;
  const b=$$('#title button').find(b=>{const r=b.getBoundingClientRect();return r.width&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom});if(meant(b))b.click()}},true);
setInterval(()=>{if(screen!=='title'){document.body.classList.remove('idle');stirred=performance.now()}else if(!$('#t-tog').hidden||!$('#note').hidden||document.hidden)stirred=performance.now();else if(performance.now()-stirred>=IDLE&&!document.body.classList.contains('idle')){document.body.classList.add('idle');idleAt=performance.now()}},200);
function rTitle(){stirred=performance.now();setOpen(false);toggles($('#t-tog'));padNote();const n=cleared();$('#t-stage').textContent=(save.run>1?`run ${save.run}, `:'')+(n>=COURSES.length?'complete':`stage ${n+1} of ${COURSES.length}`);$('#t-pct').textContent=progress(save).pct+'%'}
// progress: everything there is to unlock, ticked off
function rProgress(){const P=progress(save),runs=runsDone(save);$('#p-pct').textContent=P.pct+'%';
  $('#p-all').innerHTML=`<div class="runbar"><b>${P.have} of ${P.of} unlocked</b><progress max="${P.of}" value="${P.have}" aria-label="Unlocked"></progress><small>Career finished ${runs===1?'once':runs+' times'}</small></div>`;
  $('#p-list').innerHTML=P.groups.map(g=>`<section class="tally"><h3>${g.name} <b>${g.have} of ${g.of}</b></h3><p>${g.info}</p><ul>${g.items.map(q=>`<li data-n tabindex="-1" class="${q.have?'ok':''}"><i aria-hidden="true">${q.have?'✓':''}</i><b>${q.name}</b>${q.note?`<span>${q.note}</span>`:''}<em class="sr">${q.have?'unlocked':'locked'}</em></li>`).join('')}</ul></section>`).join('')}
function padNote(){const n=pads().length;for(const e of $$('.padnote'))e.textContent=padsBlocked?'Controllers are blocked in this embedded view. Run the game from its own address to use them.':n?`${n} controller${n>1?'s':''} connected`:'Press any button on a controller to connect it'}
addEventListener('gamepadconnected',()=>{padNote();if(screen==='garage')rGarage()});addEventListener('gamepaddisconnected',()=>{padNote()});
$('#t-go').onclick=()=>{stage=null;drill='';show('setup')};$('#t-prac').onclick=()=>{stage=null;drill='';show('practice')};$('#t-net').onclick=()=>show('online');$('#t-career').onclick=()=>{drill='';const P=due(save.cars[0],save.paints[0]);if(P.length)award(P,'career');else show('career')};$('#t-prog').onclick=()=>show('progress');$('#p-back').onclick=()=>{snd.ui('back');show('title')};$('#t-save').onclick=()=>show('savedata');$('#t-how').onclick=()=>show('how');$('#how-back').onclick=()=>show('title');
// full screen: on by default. Browsers only allow it from a tap, click or key, so the first one switches it on.
// Leaving it by hand is respected for the rest of the visit; the button also changes the default.
const root=document.documentElement,FS=root.requestFullscreen||root.webkitRequestFullscreen,canFull=!!FS&&(document.fullscreenEnabled??document.webkitFullscreenEnabled??true)!==false,inFull=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
let wantFull=save.full;
function fullShow(){for(const b of $$('[data-full]'))flip(b,wantFull)}
async function goFull(){try{await FS.call(root,{navigationUI:'hide'});navigator.keyboard?.lock?.(['Escape']).catch(()=>{});holdTurn()}catch{}}
function holdTurn(){const o=window.screen.orientation;try{if(inFull()&&screen==='race')o?.lock?.(o.type)?.catch(()=>{});else o?.unlock?.()}catch{}} // no flipping mid-race while the phone is tipped
function fullFlip(){save.full=wantFull=!wantFull;persist();fullShow();if(wantFull)goFull();else if(inFull())(document.exitFullscreen||document.webkitExitFullscreen).call(document)}
const asksMotion=()=>askTilt||heldTap; // iPad: one tap can only open one of the two, and the motion prompt needs it more
document.body.classList.toggle('canfull',canFull);$('#tfull').onclick=()=>wantFull&&!inFull()?goFull():fullFlip();
if(canFull){const first=e=>{if(!wantFull||inFull()||e.target.closest?.('[data-full],#tfull,[data-tilt],input')||e.key==='Escape'||asksMotion())return;goFull()};addEventListener('click',first,true);addEventListener('keydown',first,true);
  for(const n of['fullscreenchange','webkitfullscreenchange'])document.addEventListener(n,()=>{$('#tfull').setAttribute('aria-checked',inFull());if(!inFull()&&wantFull&&!document.hidden){wantFull=false;fullShow();if(screen==='race')pause(true)}})}
$('#t-home').hidden=!(/iPhone|iPod/.test(navigator.userAgent)&&!canFull&&!navigator.standalone&&window===window.top);
// ---- career: every course in order, top three to go on ----
let stage=null; // the stage being driven, or null in a quick race
let foe=-1; // practice: who the 1v1 is against, or -1 for free laps
let drill=''; // practice at Ebisu: 'solo' from the title, 'room' while waiting in an online room
const rivalsAt=k=>rivals(harder(k,save.run)),reached=()=>save.run>1?COURSES.length:cleared(); // reached: stages cleared at one time or another, for what the shops sell
const cleared=()=>{let n=0;while(n<COURSES.length&&save.career[COURSES[n].id])n++;return n},courseK=()=>drill?'ebisu':stage??save.course,MEDAL=[,'1st','2nd','3rd'];
// how far this run is: a mark for every stage, in the colour of the place, and how the run before it went
function runBar(n=cleared()){const N=COURSES.length,L=Object.values(save.last),w=Object.values(save.career).filter(p=>p===1).length;return`<div class="runbar"><b>${save.run>1?`Run ${save.run}`:'Run 1'}: ${n} of ${N} stages cleared${w?`, ${w} won`:''}</b><span class="legs" aria-hidden="true">${COURSES.map((c,i)=>`<i class="${save.career[c.id]?'m'+save.career[c.id]:i===n?'now':''}"></i>`).join('')}</span>${save.run>1?`<small>Run ${save.run-1} complete${L.length===N?`: ${L.filter(p=>p===1).length} won, ${L.filter(p=>p===2).length} second, ${L.filter(p=>p===3).length} third`:''}</small>`:''}</div>`}
// the way to the next level of wheels, once the shop is open
function wheelBars(){const lv=levelsOpen(save);if(save.run<2)return'';if(lv>=3)return'<div class="runbar"><b>Every wheel level is open</b></div>';const to=LEVEL_AT[lv];return`<div class="runbar"><b>Wheel level ${lv+1}: ${pt(save.purse)} of ${pt(to)} career points</b><progress max="${to}" value="${save.purse}"></progress><small>Counts drift points and prize money from career stages since run 2 began. Spending does not lower it.</small></div>`}
// what it takes to open the wheel and tyre shop, ticked off as it is done
function wheelSteps(){const n=done()?COURSES.length:cleared(),N=COURSES.length;return`<div class="shutn steps"><b>How to open this shop</b><ol><li class="${n>=N?'ok':''}">Finish in the top three on all ${N} career stages. <em>${n} of ${N} done</em></li><li>Press <b>Start run 2</b> at the top of the Career screen.</li></ol><p>That opens tyres, smoke and level 1 wheels. Level 2 wheels open at ${pt(LEVEL_AT[1])} career points and level 3 at ${pt(LEVEL_AT[2])}: drift points and prize money from career stages, counted from the start of run 2. Quick races, practice and online do not count. You can try things on until then.</p></div>`}
function rCareer(){const n=cleared(),wins=Object.values(save.career).filter(p=>p===1).length,at=Math.min(n,COURSES.length-1),sel=save.stage<=n?save.stage:at;
  {const c=FLEET[save.cars[0]],w=goldWins(save.wins[c.id],COURSES.length);$('#k-gold').textContent=w>=COURSES.length?`★ The ${c.code} has won every stage and wears gold if you like`:`★ Won in the ${c.code}: ${w} of ${COURSES.length}. Win them all in one car and it earns the golden livery`}
  $('#k-title').textContent=save.run>1?`Career, run ${save.run}`:'Career';{const b=$('#k-run');b.hidden=n<COURSES.length;b.textContent=`Start run ${save.run+1}`;b.onclick=()=>{if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Press again to start over';snd.ui('mv');note(`Run ${save.run+1}: all ${COURSES.length} stages again${save.run===1?', with stronger rivals':''}. You keep your points, cars and gold wins`+(save.run===1?', and the wheel and tyre shop opens':''));return}save.fin=true;save.run++;save.last=save.career;save.career={};save.stage=0;persist();snd.fanfare();rCareer();note(save.run===2?'The wheel and tyre shop is open':`Run ${save.run} begins`);focusFirst()};b.dataset.sure=''}
  $('#k-prog').innerHTML=runBar(n)+wheelBars();
  $('#k-done').textContent=`${n} of ${COURSES.length} cleared`;$('#k-info').textContent=n>=COURSES.length?wins===n?'Every stage won. The mountain is yours'+(save.run>1?'. Start another run whenever you like.':'. Start a second run for stronger rivals and the wheel and tyre shop.'):`Career complete, ${wins} won. Come back for first place on the rest, or start another run.`:(save.run>1?'The rivals have been practising. ':'')+`Finish in the top three against ${FIELD} rivals to open the next stage. Every stage is faster and rougher than the last.`;
  $('#stages').innerHTML=COURSES.map((c,i)=>{const r=rivalsAt(i),p=save.career[c.id],open=i<=n;return`<button data-n class="leg t${c.diff}" data-i="${i}" ${open?'':'aria-disabled="true"'} ${i===sel?'data-first':''}><img src="assets/courses/${c.id}.png" alt="" width="320" height="180"><b>${i+1}</b><strong>${c.name}</strong><span>${open?rivalText(r).slice(8):`Clear stage ${i} first`}${save.last[c.id]?`<br>Last run ${MEDAL[save.last[c.id]]}`:''}</span><i class="${p?'m'+p:''}">${p?MEDAL[p]+((save.wins[FLEET[save.cars[0]].id]||0)>>i&1?' ★':''):open?`Win ${pt(prize(i,1))}`:'Locked'}</i></button>`}).join('');
  for(const b of $$('.leg'))b.onclick=()=>{const i=+b.dataset.i;if(i>n){snd.ui('back');note(`Finish in the top three on stage ${n+1} first`);return}goStage(i)}}
function goStage(i){drill='';stage=save.stage=i;persist();slots=[null,null,null,null];show('garage');join(lastDev)}
$('#q-back').onclick=()=>{snd.ui('back');show('title')};$('#k-back').onclick=()=>{snd.ui('back');show('title')};
// prize money for a finished stage. A better place than before pays the difference, a repeat pays a quarter.
function careerPay(){const k=R.stage,id=COURSES[k].id,was=save.career[id]||9,place=Math.min(9,...R.humans.filter(h=>h.car.done).map(h=>h.car.place));R.place=place;R.prize=0;R.opened=false;if(place>PASS_PLACE)return;
  const full=prize(k,place),had=was<=PASS_PLACE?prize(k,was):0;R.prize=Math.round((place<was?full-had:full/4)*M.money);const n=cleared();if(place<was)save.career[id]=place;
  if(place===1){const h=R.humans.find(h=>h.car.done&&h.car.place===1),c=FLEET[h.carI].id;save.wins[c]=(save.wins[c]||0)|1<<k;const w=goldWins(save.wins[c],COURSES.length);R.gold=`${FLEET[h.carI].code} has won ${w} of ${COURSES.length} stages`}
  {const h=R.humans.find(h=>h.car.place===place);R.prizes=due(h.carI,h.paint)}R.opened=cleared()>n;save.pts+=R.prize;if(R.opened)save.stage=Math.min(k+1,COURSES.length-1)}
// ---- prize-giving: once for finishing the career, and once for every car that wins all fourteen stages ----
const done=()=>save.run>1||cleared()>=COURSES.length;let prizes=[],after='title',t0=0;
// ceremonies earned but not seen yet. They are ticked off as they are shown, so closing the page at the finish loses nothing.
function due(car,paint){const L=[];if(!done())return L;if(!save.fin)L.push({kind:'career',car,paint});FLEET.forEach((c,i)=>{if(!save.golds[c.id]&&owns(save,c.id,'gold',COURSES.length))L.push({kind:'gold',car:i,paint})});for(const p of rewards(save))L.push({...p,paint:p.kind==='mk5'?9:paint});return L}
function award(list,then){prizes=list;after=then;show('trophy')}
const SHOWN={career:p=>({jp:'優勝',title:'Mountain champion',btn:'Open the livery shop',info:(w=>`All ${COURSES.length} stages cleared, ${w?w+' of them won':'every one in the top three'}. The livery shop is now open. Start a second run from the career screen to open the wheel and tyre shop.`)(Object.values(save.career).filter(v=>v===1).length)}),
  gold:(p,k)=>({jp:'大勝利',title:`The ${k.code} strikes gold`,btn:'Wear the gold',info:`First place on all ${COURSES.length} stages in the ${k.name}. The golden livery is yours, for this car only.`}),
  diehard:(p,k)=>{const n=save.kits.length,left=KITS.length-n;return{jp:'完走',title:n>1?`Diehard award x${n}`:'Diehard award',btn:'See it in the shop',info:`You have finished the whole career ${runsDone(save)} times. That makes you a diehard, and a diehard gets a car nobody can buy: the ${k.code} of ${k.name}, straight from the Ebisu regulars.`,
    how:[['How it works',[`After ${AFTER} full runs through the career, every further one hands over one of the six Ebisu cars, picked at random.`,left?`${left} still ${left>1?'are':'is'} out there. The next comes with career finish ${nextAt(save)}.`:'That was the last one. You have them all.',n>1?`Your Diehard livery now reads x${n}. It fits every car you own.`:'The Diehard livery comes with it. It fits every car you own, and counts up with every award.']],['Upgrades and modifications',mods(k.id,save)]]}},
  mk5:(p,k)=>({jp:'最高',title:'Mk5 Supra, all carbon',btn:'See it in the shop',info:`Gold in all ${CARS.length} cars. Thank you for your dedication. Very few drivers will ever see this one, and it is yours.`,thanks:'Special thanks to TJ Hunt for all the help. And to Keep Moving Forward.',how:[['Upgrades and modifications',mods(k.id,save)]]})};
function rTrophy(){const p=prizes[0],k=FLEET[p.car];t0=performance.now();snd.fanfare();if(p.kind==='gold')save.golds[k.id]=true;else if(p.kind==='career')save.fin=true;else{grant(save,p);need([k.id]).catch(()=>{});loadFace(k.id);setTimeout(()=>screen==='trophy'&&prizes[0]===p&&revCar(p.car),1900)}persist();const o=SHOWN[p.kind](p,k);
  $('#y-jp').textContent=o.jp;$('#y-title').textContent=o.title;$('#y-info').textContent=o.info;$('#y-shop').textContent=o.btn;const T=$('#y-thanks');T.hidden=!o.thanks;T.textContent=o.thanks||'';
  const M=$('#y-more');M.hidden=!o.how;{const X=$('#y-text');X.scrollTop=0;if(o.how){X.dataset.n='';X.tabIndex=0;X.setAttribute('aria-label','About this award')}else{delete X.dataset.n;X.removeAttribute('tabindex');X.removeAttribute('aria-label')}}M.innerHTML=(o.how||[]).map(([t,L])=>`<h3>${t}</h3><ul>${L.map(v=>`<li>${v}</li>`).join('')}</ul>`).join('');$('#trophy').dataset.kind=p.kind}
function trophyNext(){prizes.shift();if(prizes.length)show('trophy');else show(after)}
$('#y-go').onclick=trophyNext;$('#y-shop').onclick=()=>{const p=prizes.shift();if(p.kind==='gold'){save.wear[FLEET[p.car].id]='gold';persist()}if(p.kind==='diehard'||p.kind==='mk5'){save.cars[0]=p.car;persist()}if(prizes.length)return show('trophy');shop={car:p.car,paint:p.paint,back:after,slot:null,tab:'liv',look:null};show('shop')};
function drawTrophy(now){const c=$('#y-cv'),p=prizes[0];if(!p)return;const W=innerWidth,H=innerHeight,s=Math.max(1,Math.min(W/250,H/230)),w=Math.round(W/s),h=Math.round(H/s);
  ceremony(fine(c,w,h),w,h,(now-t0)/1000,{id:FLEET[p.car].id,look:look(p.car,p.paint,p.kind==='gold'?'gold':undefined),kind:p.kind,n:save.kits.length,still:reduced})}
// ---- save data ----
function rSave(){const cars=Object.keys(save.parts).length;$('#v-info').textContent=`Progress saves by itself in this browser after every race, purchase and change of settings. Now: ${cleared()} career stages, ${pt(save.pts)} drift points, ${cars} upgraded car${cars===1?'':'s'}.`;makeCode()}
// the code is made as the screen opens: browsers only allow copying straight from the tap
let code='';const makeCode=()=>{code='';return sv.pack(save,rec.dump()).then(t=>code=t)};
$('#v-copy').onclick=async()=>{const t=code||await makeCode();try{await navigator.clipboard.writeText(t);note(`Save code copied, ${pt(t.length)} characters`)}catch{const e=$('#v-code');e.value=t;e.focus();e.select();note('Copy the code from the box')}};
$('#v-paste').onclick=async()=>{let t;try{t=await navigator.clipboard.readText()}catch{note('This browser does not allow that. Hold a finger on the box and choose Paste');return}$('#v-code').value=t;sure=-1e9;loadCode()};
const WHY={empty:()=>'Paste a save code first',none:()=>'That is not a save code. A code starts with DRIFTO',cut:o=>o.of?`The code was cut short: ${pt(o.got)} of ${pt(o.of)} characters arrived. Copy it again`:'The code was cut short. Copy it again',bad:()=>'Some of the code was changed on the way. Copy it again'};
let sure=-1e9;$('#v-code').oninput=()=>sure=-1e9;$('#v-load').onclick=()=>loadCode();
async function loadCode(){const o=await sv.unpack($('#v-code').value);if(o.why){sure=-1e9;note(WHY[o.why](o));return}
  if(performance.now()-sure>6000){sure=performance.now();note('This replaces the progress in this browser. To confirm, press Load this code');return}
  sure=-1e9;for(const k of Object.keys(save))delete save[k];Object.assign(save,o.save);tiltFor();rec.merge(o.records);persist();wantFull=save.full;setHD(save.hd);snd.vol.music=save.mvol;snd.vol.sfx=save.svol;touch.autoGas=save.autoGas;$('#tgas').hidden=save.autoGas;snd.setVol();$('#v-code').value='';show('title');note('Save loaded')};
$('#v-back').onclick=()=>{snd.ui('back');show('title')};
// course + mode
const TINFO=[,'Wide roads and gentle bends. Hold the slide and find the rhythm.','Longer passes that mix fast sweepers with hairpins.','Narrow, dark, wet or frozen. Every metre counts.'];
const KM=c=>(c.km??=spline(c.pts,c.loop,60).len*(c.loop?c.laps:1)*.44/3600).toFixed(1); // same scale as the speedometer
const mini=c=>{const p=spline(c.pts,c.loop,60).pts,m=Math.max(c.w,c.h);return`<svg viewBox="0 0 ${c.w/m*100} ${c.h/m*100}" aria-hidden="true"${c.fine?' class="fine"':''}><path d="M${p.map(q=>(q[0]/m*100).toFixed(1)+' '+(q[1]/m*100).toFixed(1)).join('L')}${c.loop?'Z':''}"/></svg>`};
function rSetup(){
  $('#modes').innerHTML=Object.entries(MODES).map(([k,[n]])=>`<button data-n role="radio" aria-checked="${save.mode===k}" data-m="${k}">${n}</button>`).join('');$('#mode-info').textContent=MODES[save.mode][1];
  const card=(c,i)=>{const b=save.best[i+':time']?.t,d=rec.top(c.id),q=rec.fastest(c.id);return`<button data-n class="course" data-c="${i}" ${i===save.course?'data-first':''} aria-label="${c.name}"><img src="assets/courses/${c.id}.png" alt="" width="320" height="180">${mini(c)}<span class="cn"><b lang="ja">${c.jp}</b><strong>${c.name}</strong></span><span class="ci">${c.info}</span><span class="cm"><i>${c.season}</i><i>${c.loop?c.laps+' laps':c.climb?'Hill climb':'Downhill'}</i><i>${KM(c)} km</i>${save.mode==='race'&&save.rivals?`<i>${rivalText(rivals(i))}</i>`:''}${b?`<i>Your best ${fmt(b)}</i>`:''}${q?`<i>Fastest ${fmt(q.ms/1000)} ${esc(q.name)}</i>`:''}${d?`<i>Drift record ${d.score} ${esc(d.name)}</i>`:''}</span></button>`};
  const tier=COURSES[save.course].diff,seen=save.tier||tier;
  $('#tiers').innerHTML=[1,2,3].map(t=>`<button data-n role="radio" class="t${t}" aria-checked="${t===seen}" data-t="${t}">${TIERS[t]} <b>${COURSES.filter(c=>c.diff===t).length}</b></button>`).join('');$('#tier-info').textContent=TINFO[seen]+(save.mode==='race'&&save.rivals?' Rivals get faster, better tuned and rougher from course to course.':'');
  $('#courses').innerHTML=COURSES.map((c,i)=>c.diff===seen?card(c,i):'').join('');
  for(const b of $$('#tiers button'))b.onclick=()=>{save.tier=+b.dataset.t;persist();rSetup();$(`#tiers [data-t="${save.tier}"]`).focus()};
  $('#opts').innerHTML=save.mode==='race'?`<button data-n id="o-r">Rivals <b>${save.rivals}</b></button>`:'';
  for(const b of $$('#modes button'))b.onclick=()=>{save.mode=b.dataset.m;persist();rSetup();$(`#modes [data-m=${save.mode}]`).focus()};
  for(const b of $$('.course'))b.onclick=()=>{save.course=+b.dataset.c;persist();slots=[null,null,null,null];show('garage');join(lastDev)};
  const r=$('#o-r');if(r)r.onclick=()=>{save.rivals=(save.rivals+1)%6;persist();r.lastElementChild.textContent=save.rivals}}
$('#s-back').onclick=()=>show('title');
// career: faster groups stay shut until enough drift points have been earned. Quick races are open to every car.
const shut=i=>stage!==null&&(i<CARS.length||FLEET[i].custom)&&levelOf(FLEET[i])>openLevel(save.earned),STREET=CARS.map((_,i)=>i).filter(i=>levelOf(FLEET[i])===0);
const shutText=i=>`${LEVELS[levelOf(FLEET[i])]} cars open at ${pt(UNLOCK[levelOf(FLEET[i])])} drift points earned`;
// garage: each device owns one card
// on phones and tablets there is one player: another device takes over the card instead of adding a player
function join(dev){if(slots.some(s=>s?.dev===dev))return;if(isMobile&&slots[0]){if(!slots[0].ready){slots[0].dev=dev;if(dev==='t')tiltFor();rGarage()}return}const i=slots.indexOf(null);if(i<0||drill&&foe>=0&&i>1)return;slots[i]={dev,slot:i,car:shut(save.cars[i])?STREET[i]:save.cars[i],paint:save.paints[i],ready:false};snd.ui('ok');if(dev==='t')tiltFor();revCar(slots[i].car);rGarage()}
function garageNav(dev,a,rep){const s=slots.find(q=>q?.dev===dev);if(!s){if((a==='ok'||a==='start')&&!rep)join(dev);else if(a==='back'&&!slots.some(Boolean))show(fromRace());return}
  // up and down walk through the rows; left and right change the one marked. Only Drive (or Start on a controller) starts the race.
  const row=s.row||'car',go=r=>{s.row=r;snd.ui('mv');rGarage();$(`.slot[data-i="${s.slot}"] .cur`)?.scrollIntoView({block:'nearest'})};
  if(a==='start'||a==='ok'){if(rep||s.ready)return;if(a==='start'||row==='go')ready(s,true);else if(row==='lot')openCars(s);else if(row==='tune')openShop(s);else go('go')}else if(a==='back'){if(rep)return;snd.ui('back');if(s.ready)ready(s,false);else leave(s)}
  else if(a==='tune'||a==='cars'){if(!rep&&!s.ready)a==='tune'?openShop(s):openCars(s)}
  else if(!s.ready){const d=a==='left'?-1:a==='right'?1:0;
    if(!d){const L=['car','paint','lot','go'],i=L.indexOf(row==='tune'?'lot':row)+(a==='up'?-1:1);if(L[i])go(L[i])}
    else if(row==='paint')pickPaint(s,(s.paint+d+PAINTS.length)%PAINTS.length);else if(row==='car')pickCar(s,d);else if(row!=='go')go(d<0?'lot':'tune')}}
function leave(s){slots[s.slot]=null;if(!slots.some(Boolean))show(fromRace());else rGarage()}
// custom cars stay out of online rooms: everybody there has to have the same cars
const inRoom=()=>!!(mySeat&&net.room()),seatCar=i=>i<STOCK?i:Math.max(0,CARS.findIndex(c=>c.id===bodyOf(FLEET[i].id)));
const lots=()=>{const L=extras(save),won=L.filter(i=>i<STOCK),own=inRoom()?[]:L.filter(i=>i>=STOCK);return[...groups(save.group),...(won.length?[['Won',won]]:[]),...(own.length?[['Custom',own]]:[])]};
const order=()=>lots().flatMap(g=>g[1]);
function pickCar(s,d){const o=order();s.car=o[(o.indexOf(s.car)+d+o.length)%o.length];save.cars[s.slot]=s.car;persist();snd.ui('mv');revCar(s.car);redo()}
const redo=()=>screen==='online'?rOnline():rGarage();
// a player's car as it really is: upgrades fitted, and the turbo sound picked for it
const soundNow=(k,o=save.parts[k.id])=>blown(k)?'':soundFor(k.as||k.id,o?.boost|0,save.gates[k.id],kitted(k)),myCar=(i,o=save.parts[FLEET[i].id])=>({...tuned(specOf(save,FLEET[i]),o),gate:soundNow(FLEET[i],o)});
const revCar=(i,gate)=>snd.rev(gate?{...myCar(i),gate}:myCar(i));
function pickPaint(s,p){s.paint=p;save.paints[s.slot]=p;persist();snd.ui('mv');redo()}
function ready(s,v){if(v&&shut(s.car)){snd.ui('back');note(`${shutText(s.car)}. You have earned ${pt(save.earned)}`);return}s.ready=v;if(v)snd.ui('ok');rGarage();const J=slots.filter(Boolean);if(J.length&&J.every(q=>q.ready))setTimeout(()=>{if(screen==='garage'&&!loading&&slots.filter(Boolean).every(q=>q.ready))start(slots.filter(Boolean))},350)}
const bar=(l,v)=>`<span>${l}</span><meter min="0" max="1" value="${v.toFixed(2)}"></meter>`;
const bars=k=>bar('Power',(k.power-230)/170)+bar('Speed',(k.top-360)/160)+bar('Grip',(k.grip-850)/320)+bar('Slide',1-(k.awd*.75+(k.mass-.7)*.75)+(k.angle||0));
const fitted=i=>total(save.parts[FLEET[i].id]),mkLine=i=>`${FLEET[i].make} <i class="lv lv${levelOf(FLEET[i])}">${LEVELS[levelOf(FLEET[i])]}</i>${fitted(i)?` Tuned ${fitted(i)}/${ALL}`:''}`;
const rivalled=()=>!drill&&(stage!==null||save.mode==='race'&&save.rivals>0);
function rGarage(){const c=courseOf(courseK()),need=drill?0:(stage!==null?rivalsAt(stage):rivals(courseK())).parts;$('#g-title').textContent=c.name;$('#g-sub').textContent=drill?foe>=0?'1v1 drift':'Practice':stage===null?MODES[save.mode][0]:`Stage ${stage+1}: top three`;
  $('#slots').classList.toggle('solo',isMobile);$('#slots').innerHTML=slots.map((s,i)=>{if(!s)return isMobile?'':`<button class="slot empty" data-i="${i}"><b>P${i+1}</b><span>${isTouch?'Press a button on a controller to join':'Press Space, Enter or a controller button to join'}</span></button>`;const k=FLEET[s.car],p=PAINTS[s.paint];
    const at=r=>s.dev!=='t'&&!s.ready&&(s.row||'car')===r?' cur':'';return`<section class="slot ${s.ready?'rdy':''} ${shut(s.car)?'shut':''}" style="--p:${PCOL[i]}" data-i="${i}"><header>${isMobile?'':`<b>P${i+1}</b>`}<input maxlength="10" value="${esc(save.names[i])}" placeholder="Your name" aria-label="Player ${i+1} name" autocapitalize="characters" autocomplete="off" spellcheck="false"><span>${devName(s.dev).replace('Controller','Pad')}</span>${isMobile?'':`<button class="x" data-a="leave" aria-label="Remove player ${i+1}">×</button>`}</header>
    <div class="stage${at('car')}"><button data-a="prev" aria-label="Previous car">←</button><canvas width="204" height="216"></canvas><button data-a="next" aria-label="Next car">→</button></div>
    <h3>${k.code} <small>${k.name}</small></h3><span class="mk">${mkLine(s.car)}</span>${shut(s.car)?`<span class="warn lock">${shutText(s.car)}. You have ${pt(save.earned)}</span>`:rivalled()&&need>total(save.parts[k.id])+2?`<span class="warn">Rivals are tuned ${need}/${ALL}. Upgrade to keep up</span>`:''}<p>${k.note}</p><p class="dim">${k.dim.len} × ${k.dim.wid} × ${k.dim.hgt} mm</p><div class="bars">${bars(tuned(specOf(save,k),save.parts[k.id]))}</div>
    <div class="chips${at('paint')}">${PAINTS.map((q,j)=>`<button data-p="${j}" style="background:${q[1]}" aria-label="${q[0]}" aria-pressed="${j===s.paint}"></button>`).join('')}</div><div class="two"><button class="${at('lot')}" data-a="lot">All cars</button><button class="${at('tune')}" data-a="tune">Tune</button></div><button class="go${at('go')}" data-a="ready">${s.ready?'Ready':shut(s.car)?'Locked':'Drive'}</button></section>`}).join('');
  for(const el of $$('.slot')){const i=+el.dataset.i,s=slots[i];if(!s){el.onclick=()=>{const used=slots.filter(Boolean).map(q=>q.dev),d=[...(isTouch?['t']:[]),'k1','k2',...pads().map(p=>'g'+p.index)].find(q=>!used.includes(q));if(d)join(d)};continue}
    const nm=el.querySelector('input');nm.onchange=()=>setName(i,nm.value,nm);
    for(const b of $$('[data-a]',el))b.onclick=()=>({lot:()=>!s.ready&&openCars(s),tune:()=>!s.ready&&openShop(s),leave:()=>leave(s),prev:()=>!s.ready&&pickCar(s,-1),next:()=>!s.ready&&pickCar(s,1),ready:()=>{if(isMobile&&s.dev!=='t'){s.dev='t';tiltFor()}ready(s,!s.ready)}})[b.dataset.a]();for(const b of $$('[data-p]',el))b.onclick=()=>!s.ready&&pickPaint(s,+b.dataset.p)}
  $('#slots').dataset.n=slots.filter(Boolean).length;padNote()}
const fromRace=()=>drill?'practice':stage===null?'setup':'career';$('#g-back').onclick=()=>show(fromRace());
setInterval(()=>{if(!['garage','results','shop','online'].includes(screen))return;const a=reduced?.6:performance.now()/1000*.9;for(const c of $$('#slots canvas, #r-car, #sh-car, #o-me')){if(!c.offsetParent)continue;if(c.id==='sh-car'){const g=fine(c,204,216);g.clearRect(0,0,204,216);const o=inWindow(),b=shop.tab==='wh'&&shop.look?.[0]==='w'?.2+(reduced?0:Math.sin(a*.8)*.35):a,lk=look(shop.car,shop.paint,shop.tab==='liv'?shop.look??undefined:undefined,o.w);if(shop.tab==='wh'&&(o.big||o.s))puffs(g,88-Math.cos(b)*46,124-Math.sin(b)*30,o.s,o.big,reduced?.6:performance.now()/1000);drawBig(g,FLEET[shop.car].id,lk,b);if(lk.split('|')[1]==='gold')glint(g,88,112,performance.now()/1000,1.6);continue}const s=c.id==='o-me'?mySeat:c.id?R.winner:slots[+c.closest('.slot').dataset.i];if(!s)continue;const g=fine(c,204,216);g.clearRect(0,0,204,216);c.id==='r-car'?drawBig(g,s.spec.id,s.paint,a):drawBig(g,FLEET[s.car].id,look(s.car,s.paint),a)}},90);
// ---- start / results ----
async function start(humans){loading=true;paused=false;{snd.mood(courseOf(courseK()).diff);const s=snd.nextSong();$('#l-song').textContent=save.mvol?`Music: ${s.name}, ${s.style.toLowerCase()}`:''}const ck=courseK(),c=courseOf(ck),how=drill;$('#l-jp').textContent=c.jp;$('#l-name').textContent=c.name;$('#l-tip').textContent=drill?foe>=0&&drill==='solo'?'Two runs of one lap: lead, then chase. Big slides score, and so does staying close.':`Free laps with ${BOTS.length} local drifters. No finish line: pause to leave.`:(stage===null?'':`Stage ${stage+1}. Finish in the top three. `)+TIPS[Math.random()*TIPS.length|0];const m=$('#l-bar');m.value=0;show('loading');await new Promise(r=>setTimeout(r,30));
  try{if(world?.k!==ck)R=null;const w=await getWorld(ck,p=>m.value=p);if(how)await loadKits();if(how!==drill||coming)return; // an online race began meanwhile, or the room is gone
    if(stage!==null&&(save.run>1||cleared()>=COURSES.length-1))for(const h of humans)loadFace(FLEET[h.car].id); // a prize-giving may be next
    await need(humans.map(h=>FLEET[h.car].id));await hdReady(humans.map(h=>artOf(FLEET[h.car].id,look(h.car,h.paint))));for(const h of humans)carSheet(FLEET[h.car].id,look(h.car,h.paint));newRace(w,how?'practice':stage===null?save.mode:'race',humans,how?BOTS.length:stage===null?save.mode==='race'?save.rivals:0:FIELD)}catch(e){console.error(e);loading=false;$('#l-tip').textContent='This course could not be loaded. Reload the page to try again.';return}
  loading=false;countN=4;acc=0;show('race')}
const TIPS=['Nitrous is the last upgrade. Fire it into the inside of a bend to hop the rail.','Tap the handbrake as you turn in, then hold the throttle.','Steer against the slide to straighten up.','Slide beside another car for a tandem bonus. Rivals will hold their half of the road.','Long slides build a multiplier. Touching a rail wipes it out.','Sliding close to the rail scores up to 80% more.','All-wheel-drive cars keep their grip in rain and snow.','Lift off before a hairpin. The orange paving means tight.'];
// ---- practice ----
function rPractice(){const L=BOTS.map((b,q)=>q).sort((a,b)=>GRADE[a]-GRADE[b]);$('#q-foes').innerHTML=L.map(q=>{const[id,team]=BOTS[q];return`<button data-n data-q="${q}"><canvas width="132" height="132"></canvas><span><b>${CARS.find(c=>c.id===id).code}</b>${TEAMS[team].name}</span><em class="l${GRADE[q]}">${TOUGH[GRADE[q]]}</em></button>`}).join('');
  for(const b of $$('#q-foes button'))b.onclick=()=>practice(+b.dataset.q);
  loadKits().then(()=>{if(screen==='practice')$$('#q-foes canvas').forEach((c,i)=>{const q=L[i];drawThumb(c.getContext('2d'),BOTS[q][0]+'_k',BOTS[q][2]+'|'+BOTS[q][1],.6)})}).catch(()=>{})}
const practice=q=>{foe=q;stage=null;drill='solo';slots=[null,null,null,null];show('garage');join(lastDev)};$('#q-free').onclick=()=>practice(-1);
function rDuel(){const d=R.duel,on=!!R.online,t=totals(d),a=on?d.cars.find(c=>c.dev):d.cars[0],b=d.cars.find(c=>c!==a),two=!on&&!!b.dev,quit=d.left===undefined?null:d.cars.find(c=>c.seat===d.left),w=quit?d.cars.find(c=>c!==quit):t[0]===t[1]?null:d.cars[t[0]>t[1]?0:1];R.winner=w||a;const nm=c=>on?c.name:c.dev?(two?save.names[R.humans.find(h=>h.car===c).slot]||c.name:save.names[R.humans[0].slot]||'You'):TEAMS[c.bot].name;
  $('#r-jp').textContent=!w?'引き分け':w.dev?'勝利':'完走';$('#r-title').textContent=!w?'A draw':two?`${nm(w)} wins`:w===a?'You win':`${nm(b)} wins`;
  $('#r-head').innerHTML='<th></th><th>Driver</th><th>Lead</th><th>Chase</th><th>Total</th>';$('#r-rows').innerHTML=[0,1].sort((x,y)=>t[y]-t[x]).map((n,i)=>`<tr class="${d.cars[n].dev?'me':''}"><td>${i+1}</td><td><i style="background:${d.cars[n].col}"></i>${esc(nm(d.cars[n]))} · ${d.cars[n].spec.code}</td><td>${d.pts[n][n]}</td><td>${d.pts[1-n][n]}</td><td>${t[n]}</td></tr>`).join('');
  $('#r-runs').innerHTML='<p>Lead: slide big and carry speed. Chase: slide just as big, right beside them. Rails and shunts cost 5.</p>'+(quit?`<p>${quit===a?'You':esc(nm(quit))} left the duel.</p>`:'')+`<p class="dim">${on?'Duels pay':'Practice pays'} no drift points.</p>`;
  $('#r-next').hidden=true;$('#r-car2').hidden=false;$('#r-again').classList.add('big');$('#r-again').setAttribute('data-first','');$('#r-next').removeAttribute('data-first');$('#r-again').textContent=on?'Back to the room':'Rematch';$('#r-menu').hidden=on;if(on)$('#r-car2').hidden=true;$('#r-menu').textContent='Practice menu';$('#r-quit').textContent=on?'Leave the room':'Main menu'}
function rResults(){if(R.duel)return rDuel();$('#r-head').innerHTML='<th></th><th>Driver</th><th>Time</th><th>Drift</th>';const D=R.mode==='drift';let rec_=R.newRec&&R.mode!=='time'?'New drift record':'';const L=[...R.cars].filter(c=>c.dev||c.net||R.mode==='race').sort(D?(a,b)=>b.score-a.score:(a,b)=>(a.done||1e6-a.prog)-(b.done||1e6-b.prog));R.winner=L[0];let rec=rec_;
  for(const p of R.humans){const c=p.car,b=save.best[R.recK]||{};if(R.mode==='time'&&c.done&&(!b.t||c.done<b.t)){save.best[R.recK]={t:c.done};rec='New course record';if(R.humans.length===1&&p.rec.length)try{localStorage.setItem(KEY+'-ghost-'+R.k,JSON.stringify({car:c.spec.id,f:p.rec}))}catch{}}}persist();rRuns();
  const w=L[0],me=R.humans.length===1?R.humans[0].car:null;$('#r-title').textContent=rec||(me?R.mode==='race'||R.online?w===me?(R.online&&L.some(c=>c.net&&!c.done&&!c.lost)?'First so far':'You win'):`You finished ${L.indexOf(me)+1} of ${L.length}`:D?'Run complete':'Run complete':`${w.name} wins`);if(R.stage!==null){const pl=R.place<=PASS_PLACE;$('#r-title').textContent=pl?R.opened&&R.stage===COURSES.length-1?save.run>1?`Run ${save.run} complete`:'Career complete':`Stage ${R.stage+1} clear, ${MEDAL[R.place]}`:'Top three needed to move on'}
  {const nx=R.stage!==null&&R.stage+1<COURSES.length&&R.stage+1<=cleared();$('#r-next').hidden=!nx;$('#r-car2').hidden=R.stage!==null;$('#r-again').classList.toggle('big',!nx);$('#r-again').toggleAttribute('data-first',!nx);$('#r-next').toggleAttribute('data-first',nx);$('#r-menu').textContent=R.stage!==null?'Career':'Change course';const o=!!R.online;$('#r-again').textContent=o?'Back to the room':'Race again';$('#r-menu').hidden=o;if(o)$('#r-car2').hidden=true;$('#r-quit').textContent=o?'Leave the room':'Main menu'}
  $('#r-jp').textContent=rec?'新記録':(me?w===me:w.dev)?(R.mode==='race'?'勝利':'完走'):'完走';
  $('#r-rows').innerHTML=L.map((c,i)=>`<tr class="${c.dev?'me':''}"><td>${i+1}</td><td><i style="background:${c.col}"></i>${esc(c.net||c.dev&&R.online?c.name+' · '+c.spec.code:c.dev?(isMobile?save.names[0]||'You':c.name)+' · '+c.spec.code:c.spec.code+' '+c.spec.name)}</td><td>${c.done?fmt(c.done):'–'}</td><td>${Math.round(c.score)}</td></tr>`).join('')}
$('#r-again').onclick=$('#p-again').onclick=()=>{paused=false;if(R.online)return quit('online');start(R.humans.map(h=>({dev:h.dev,slot:h.slot,car:h.carI,paint:h.paint})))};
const quit=to=>{if(to==='title'&&drill==='room')leaveRoom();if(R?.online){if(to==='title')leaveRoom();else{net.send({t:'out'});to='online'}}paused=false;snd.engines([]);if(to!=='garage')drill='';if(world)newRace(world,'race',[],4,true);show(to)};
$('#r-menu').onclick=()=>quit(fromRace());$('#p-menu').onclick=()=>{if(drill==='solo'){paused=false;seats()();return show('garage')}quit(drill==='room'?'online':fromRace())};$('#r-quit').onclick=$('#p-quit').onclick=()=>quit('title');
const seats=()=>{const h=R.humans.map(h=>({dev:h.dev,slot:h.slot,car:h.carI,paint:h.paint}));snd.engines([]);slots=[null,null,null,null];return()=>{for(const q of h)slots[q.slot]={...q,ready:false}}}; // everybody back into the garage as they were
$('#r-next').onclick=()=>{const sit=seats();goStage(R.stage+1);sit();rGarage()};
$('#r-car2').onclick=()=>{seats()();show('garage')};
// ---- drift points, names and records ----
const pt=n=>Math.round(n).toLocaleString('en-US');
function bank(){if(R.mode==='practice')return; // practice never pays
  R.runs=[];R.prizes=[];R.gold='';R.newRec=false;R.earned=0;const send=[],trial=added.trialMech();R.unranked='';
  for(const p of R.humans){const c=p.car,score=Math.round(c.score);R.earned+=score;if(!c.done||!scoreOk(score,c.done)&&!timeOk(c.done))continue;
    if(c.spec.custom||trial&&!R.online){R.unranked=c.spec.custom?'Custom cars do not go on the leaderboards':'Trial mechanics: this run does not go on the leaderboards';continue}
    const name=save.names[p.slot]||'P'+(p.slot+1),run={course:R.T.c.id,name,car:c.spec.id,score,secs:c.done,id:Array.from({length:16},()=>(Math.random()*36|0).toString(36)).join(''),f:timeOk(c.done)?pack(p.rec):undefined},best=rec.top(run.course);if(scoreOk(score,c.done)&&(!best||score>best.score))R.newRec=true;
    R.runs.push({run,slot:p.slot,...rec.add(run.course,run)});if(save.names[p.slot])send.push(run)}
  R.earned=Math.round(R.earned*M.money);const lvl=openLevel(save.earned);save.pts+=R.earned;save.earned+=R.earned;if(R.stage!==null){careerPay();save.earned+=R.prize;if(save.run>1){const w=levelsOpen(save);save.purse+=R.earned+R.prize;R.wheels=levelsOpen(save)>w?levelsOpen(save):0}}R.unlocked=openLevel(save.earned)>lvl?LEVELS[openLevel(save.earned)]:'';persist();sv.keepSafe();if(send.length)rec.send(send).then(rRuns)}
function setName(slot,v,el){const n=cleanName(v);if(n&&!nameOk(n)){note('Pick another name: 2 to 10 letters or numbers');el.value=save.names[slot];return false}save.names[slot]=n;el.value=n;persist();if((slots[slot]||(screen==='results'&&R.humans.find(h=>h.slot===slot)))?.dev==='t'){if(n&&save.tilts[n]===undefined&&wantTilt)save.tilts[n]=true;tiltFor()}return !!n}
function rRuns(){if(!R?.runs)return;const W=rec.board.all?.[R.T.c.id];
  $('#r-runs').innerHTML=`<p class="pts">+${pt(R.earned)} drift points <small>${pt(save.pts)} to spend in the tuner shop</small></p>${R.prize?`<p class="pts">+${pt(R.prize)} prize money</p>`:''}${R.unlocked?`<p class="pts">${R.unlocked} cars are now open in career</p>`:''}${R.wheels?`<p class="pts">Level ${R.wheels} wheels are now on sale</p>`:''}${R.gold?`<p>★ ${R.gold}</p>`:''}${R.unranked?`<p>${R.unranked}</p>`:''}${R.stage!==null?runBar()+wheelBars():''}`+R.runs.map((q,i)=>{const w=W?W.findIndex(x=>x.name===q.run.name&&x.score===q.run.score)+1:0,ms=msOf(q.run.secs),F=rec.board.times?.[R.T.c.id],u=F?F.findIndex(x=>x.name===q.run.name&&x.ms===ms)+1:0,at=(a,b)=>a?`, number ${a} of all players on this course`:b?`, number ${b} on this device`:'';
    return save.names[q.slot]?`<p>${esc(q.run.name)}: ${pt(q.run.score)}${at(w,q.place)}</p>${timeOk(q.run.secs)?`<p>Time ${fmt(q.run.secs)}${at(u,q.quick)}</p>`:''}`:`<label>${isMobile?'You':'P'+(q.slot+1)} scored ${pt(q.run.score)}. Name for the ${rec.board.all?'public ':''}records <input data-n data-i="${i}" maxlength="10" autocapitalize="characters" autocomplete="off" spellcheck="false"></label>`}).join('');
  for(const e of $$('#r-runs input'))e.onchange=()=>{const q=R.runs[+e.dataset.i];if(!setName(q.slot,e.value,e))return;rec.rename(q.run,save.names[q.slot]);q.run.name=save.names[q.slot];const f=document.activeElement===e;rec.send([q.run]).then(rRuns);rRuns();if(f)$('#r-again').focus()}}
// a controller types by turning the last letter: up and down change it, right adds one, left takes one away
const ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
function padType(e,a){const v=e.value.toUpperCase();if(a==='ok'){e.dispatchEvent(new Event('change'));(screen==='online'?$(e.id==='o-key'?'#o-join':'#o-make'):$('#r-again')).focus({focusVisible:true});return}if(a==='right')e.value=(v+'A').slice(0,10);else if(a==='left')e.value=v.slice(0,-1);else e.value=v?v.slice(0,-1)+ABC[(ABC.indexOf(v.at(-1))+(a==='up'?1:-1)+ABC.length)%ABC.length]:'A';snd.ui('mv')}
let who='all',by='time';
const BY={time:['Fastest times','The fastest run each driver has finished on every course, in any mode.'],drift:['Drift scores','The best drift score each driver has put in on every course.'],total:['Total drift points','Every drift point a driver has scored, all courses and runs added up.']};
function rRecords(){const B=rec.board;if(!B.all)rec.load().then(ok=>{if(ok&&screen==='records')rRecords()});const on=B.all&&who==='all';
  $('#d-by').innerHTML=Object.entries(BY).map(([k,[n]])=>`<button data-n role="radio" aria-checked="${by===k}" data-k="${k}">${n}</button>`).join('');
  $('#d-who').innerHTML=[['all','All players'],['mine','This device']].map(([k,n])=>`<button data-n role="radio" aria-checked="${(k==='all')===!!on}" data-k="${k}" ${k==='all'&&!B.all?'disabled':''}>${n}</button>`).join('');
  $('#d-info').textContent=BY[by][1]+(on?'':B.all?' Runs on this device only.':' Runs on this device only: the shared board is not reachable right now.');
  const code=id=>FLEET.find(c=>c.id===id)?.code||'',list=(L,v)=>L.length?`<ol>${L.map(r=>`<li><b>${esc(r.name)}</b><span>${esc(code(r.car))}</span><i>${v(r)}</i></li>`).join('')}</ol>`:'<p>No record yet. Be the first.</p>';
  const S=by==='time'?on?B.times:B.fast():on?B.all:B.mine(),v=by==='time'?r=>fmt(r.ms/1000):r=>pt(r.score);
  $('#boards').innerHTML=by==='total'?`<section class="board" data-n tabindex="0"><h3>All courses</h3>${list(on?B.totals:B.tot(),r=>pt(r.pts))}</section>`:COURSES.map(c=>`<section class="board t${c.diff}" data-n tabindex="0"><h3>${c.name} <small>${TIERS[c.diff]}</small></h3>${list(S[c.id]||[],v)}</section>`).join('');
  for(const b of $$('#d-who button'))b.onclick=()=>{who=b.dataset.k;rRecords();$(`#d-who [data-k=${who}]`)?.focus()};for(const b of $$('#d-by button'))b.onclick=()=>{by=b.dataset.k;rRecords();$(`#d-by [data-k=${by}]`)?.focus()}}
$('#t-rec').onclick=()=>show('records');$('#d-back').onclick=()=>{snd.ui('back');show('title')};
// ---- all cars, grouped ----
let lotFor=null,lotBack='garage';function openCars(s,back='garage'){lotFor=s;lotBack=back;show('cars')}
function rCars(){$('#c-by').innerHTML=[['make','By make'],['speed','By speed']].map(([k,n])=>`<button data-n role="radio" aria-checked="${save.group===k}" data-k="${k}">${n}</button>`).join('');
  $('#lot').innerHTML=lots().map(([n,L])=>`<section><h3>${n}</h3><div>${L.map(i=>`<button data-n class="car${shut(i)?' shut':''}" data-i="${i}" ${i===lotFor?.car?'data-first aria-current="true"':''}><canvas width="132" height="132"></canvas><b>${FLEET[i].code}</b><span>${FLEET[i].name}</span><span class="mk">${save.group==='make'?`<i class="lv lv${levelOf(FLEET[i])}">${LEVELS[levelOf(FLEET[i])]}</i>`:FLEET[i].make}${fitted(i)?' +'+fitted(i):''}</span></button>`).join('')}</div>${save.group==='speed'&&n!=='Won'&&n!=='Custom'&&shut(L[0])?`<p>${shutText(L[0])}</p>`:''}</section>`).join('');
  for(const b of $$('#lot .car')){const i=+b.dataset.i;drawThumb(b.querySelector('canvas').getContext('2d'),FLEET[i].id,look(i,lotFor?.paint??0),.7);b.onclick=()=>{if(shut(i)){snd.ui('back');note(shutText(i));return}if(lotFor){lotFor.car=i;save.cars[lotFor.slot]=i;persist()}snd.ui('ok');revCar(i);show(lotBack)}}
  for(const b of $$('#c-by button'))b.onclick=()=>{save.group=b.dataset.k;persist();rCars();$(`#c-by [data-k=${save.group}]`).focus()}}
$('#c-back').onclick=()=>{snd.ui('back');show(lotBack)};
// ---- tuner shop ----
let shop={car:0,paint:0,back:'title',slot:null,tab:'tune',look:null}; // look: the livery being tried on
function openShop(s,back='garage',tab='tune'){shop={...(s?{car:s.car,paint:s.paint,back,slot:s}:{car:save.cars[0],paint:save.paints[0],back,slot:null}),tab,look:null};show('shop')}
function rShop(){const k=FLEET[shop.car],own=save.parts[k.id]||{};$('#h-pts').textContent=pt(save.pts)+' points';$('#h-name').innerHTML=`${k.code} <small>${k.name}</small>`;$('#h-mk').innerHTML=mkLine(shop.car);$('#h-bars').innerHTML=bars(tuned(specOf(save,k),own));const liv=shop.tab==='liv',dl=shop.tab==='dial',wh=shop.tab==='wh';$('#h-title').textContent=liv?'Livery shop':dl?'Gauge shop':wh?'Wheels and tyres':'Tuner shop';$('#sh-dial').hidden=!dl;$('#parts').classList.toggle('dials',dl);for(const b of $$('#h-tabs button'))b.setAttribute('aria-checked',b.dataset.k===shop.tab);$('#h-bars').hidden=liv||dl||wh;$('#h-chips').hidden=!liv;$('#parts').classList.toggle('livs',liv||wh);if(wh)return rGear(k);if(liv)return rLivs(k);if(dl)return rDials(k);
  $('#parts').innerHTML=Object.entries({...UPGRADES,boost:boostOf(k)}).map(([id,p],i)=>{const n=own[id]|0,cost=costOf(k,id,n),last=id==='nitro'||id==='boost',need=total(own)<ALL&&(id==='nitro'||id==='boost'&&(kitted(k)||blown(k))),gate=gateOf(k,id,n)>reached()?gateOf(k,id,n):0;if(need)return`<button data-n class="part far nitro" data-p="${id}"><b>${p.name} <small lang="ja">${p.jp}</small></b><span></span><span class="inf">${p.info}</span><span class="fx">Opens when every other part is at level ${MAX}: ${total(own)}/${ALL}</span><em>Locked</em></button>`;return`<button data-n class="part${gate||cost>save.pts?' far':''}" data-p="${id}" ${i?'':'data-first'} ${n>=MAX?'aria-disabled="true"':''}><b>${p.name} <small lang="ja">${p.jp}</small></b><span class="pips" aria-label="Level ${n} of ${MAX}">${[0,1,2].map(q=>`<i class="${q<n?'on':''}"></i>`).join('')}</span><span class="inf">${p.info}</span><span class="fx">${gate?`Level ${n+1} opens after career stage ${gate}. You have cleared ${reached()}`:id==='nitro'?'2 shots at level 1, one more per level':last?boostText(k,own,n):p.fx(k)+' per level'}</span><em>${n>=MAX?'Maxed out':pt(cost)}</em></button>`}).join('')+rSounds(k,own);
  for(const b of $$('#parts .part[data-p]'))b.onclick=()=>buy(b.dataset.p);for(const b of $$('#parts .snd'))b.onclick=()=>pickSound(k,b.dataset.s)}
// what the next level of boost does for this car
function boostText(k,own,n){if(n>=MAX)return'';const s=specOf(save,k),a=tuned(s,{...own,boost:n}),b=tuned(s,{...own,boost:n+1}),up=total(own)>=ALL?`+${(100*(b.power/a.power-1)).toFixed(1)}% power, +${(100*(b.top/a.top-1)).toFixed(1)}% top speed`:`More power once every other part is at level ${MAX}`;
  return up+(blown(k)?'':`. Opens ${soundsOf(k.as||k.id,kitted(k)).filter(([,l])=>l===n+1).length} sounds`)}
// the turbo's voice: pressing one plays it, and fits it if the wastegate's level allows
function rSounds(k,own){if(blown(k))return'';const n=own.boost|0,on=soundNow(k,own);
  return`<h3 class="gh">Wastegate sound <small>press to hear it</small></h3><div class="snds">`+soundsOf(k.as||k.id,kitted(k)).map(([id,l],i)=>{const[t,d]=i?SOUNDS[id]:[kitted(k)?'Kit valve':'Original',kitted(k)?'Short and sharp. Comes with the kit.':`How the ${k.code} left the factory.`],ok=l<=n;
    return`<button data-n class="part snd${ok?'':' far'}${on===id?' me':''}" data-s="${id}" aria-pressed="${on===id}"><b>${t}</b><em>${on===id?'Fitted':ok?'Fit':kitted(k)&&!n?'Turbo kit':'Level '+l}</em><span class="inf">${d}</span></button>`}).join('')+'</div>'}
function pickSound(k,id){const own=save.parts[k.id]||{},l=soundsOf(k.as||k.id,kitted(k)).find(([s])=>s===id)[1];revCar(shop.car,id);
  if(l>(own.boost|0))note(kitted(k)?`Just a listen. Comes with turbo kit level ${l}`:`Just a listen. Opens with wastegate level ${l}`);else{$('#note').hidden=true;if(soundNow(k,own)!==id){save.gates[k.id]=id;persist()}}
  rShop();$(`#parts [data-s="${id}"]`).focus({focusVisible:true})}
function buy(id){const k=FLEET[shop.car],own=save.parts[k.id]??={},n=own[id]|0,cost=costOf(k,id,n);if(n>=MAX)return;if(total(own)<ALL&&(id==='nitro'||id==='boost'&&(kitted(k)||blown(k)))){snd.ui('back');note('Fit every other part to level 3 first');return}if(gateOf(k,id,n)>reached()){snd.ui('back');note(`Clear career stage ${gateOf(k,id,n)} first`);return}if(cost>save.pts){snd.ui('back');note(`${pt(cost-save.pts)} more drift points needed`);return}
  save.pts-=cost;own[id]=n+1;persist();snd.beep(660,.08,.12);setTimeout(()=>snd.ui('ok'),90);rShop();$(`#parts [data-p=${id}]`).focus({focusVisible:true});if(id==='boost')revCar(shop.car)}
// liveries: some for every car, some made for one. The first press tries one on, the second buys it.
function rLivs(k){const N=COURSES.length,open=done(),on=wearing(save,k.id,N),w=goldWins(save.wins[k.id],N),L=['',...(canPlain(k.id)?['plain']:[]),...(save.kits.length?['diehard']:[]),'gold',...forCar(k.id)];
  $('#h-chips').innerHTML=PAINTS.map((q,j)=>`<button data-n data-p="${j}" style="background:${q[1]}" aria-label="${q[0]}" aria-pressed="${j===shop.paint}"></button>`).join('');
  for(const b of $$('#h-chips button'))b.onclick=()=>{shop.paint=+b.dataset.p;const h=shop.back==='results'&&R.humans.find(h=>h.carI===shop.car),i=shop.slot?shop.slot.slot:h?h.slot:shop.back==='results'?-1:0;if(shop.slot)shop.slot.paint=shop.paint;if(h)h.paint=shop.paint;if(i>=0){save.paints[i]=shop.paint;persist()}snd.ui('mv');rShop();$(`#h-chips [data-p="${shop.paint}"]`).focus({focusVisible:true})};
  $('#parts').innerHTML=(open?'':`<p class="shutn">The livery shop opens when you complete the career: ${cleared()} of ${N} stages cleared. Have a look around until then.</p>`)+L.map(id=>{const v=id==='diehard'?livery(dress(k.id,id)):!id&&TEAM[k.id]?TEAMS[TEAM[k.id]]:LIVERIES[id],own=!id||owns(save,k.id,id,N),me=on===id,try_=shop.look===id;
    const tag=!id?TEAM[k.id]?'Team colours':'':id==='plain'?'':id==='diehard'?'Diehard award. For every car you own':id==='gold'?own?'Career reward':`Win every career stage in this car: ${w} of ${N}`:v.only?`Only for the ${FLEET.find(c=>c.id===v.only).code}`:v.base?'':'For every car. Uses your paint colour';
    return`<button data-n class="part liv${own||open&&id!=='gold'&&v.cost<=save.pts?'':' far'}${me?' me':''}${try_?' try':''}${id==='gold'?' gold':v?.only?' only':''}" data-l="${id}"><canvas width="132" height="132"></canvas><b>${id==='plain'&&k.id==='a90'?'Painted':v?v.name:k.id==='a90'?'Bare carbon':'Plain paint'}</b><span class="inf">${id==='plain'&&k.id==='a90'?'Body and wing stands in your paint colour. The blade stays carbon.':v?v.info:k.id==='a90'?HD.on?'Bare weave under clear lacquer. Paint shows on the Painted livery.':'Your paint colour tints the lacquer.':'Just your paint colour.'}</span><span class="fx">${tag}</span><em>${me?'On the car':own?'Wear':id==='gold'?'Locked':try_&&open?`Buy ${pt(v.cost)}`:pt(v.cost)}</em></button>`}).join('');
  for(const b of $$('#parts .liv')){const id=b.dataset.l;drawThumb(b.querySelector('canvas').getContext('2d'),k.id,look(shop.car,shop.paint,id),.55);b.onclick=()=>pickLiv(k,id)}}
function pickLiv(k,id){const N=COURSES.length,v=LIVERIES[id],again=()=>{rShop();$(`#parts [data-l="${id}"]`).focus({focusVisible:true})};
  if(!id||owns(save,k.id,id,N)){if(id)save.wear[k.id]=id;else delete save.wear[k.id];shop.look=null;persist();snd.ui('ok');return again()}
  if(id==='gold'){shop.look=id;snd.ui('mv');note(`Finish first on all ${N} career stages in the ${k.code}`);return again()}
  if(shop.look!==id){shop.look=id;snd.ui('mv');return again()}
  if(!done()){snd.ui('back');return note('Complete the career first')}
  if(v.cost>save.pts){snd.ui('back');return note(`${pt(v.cost-save.pts)} more drift points needed`)}
  save.pts-=v.cost;(save.livs[k.id]??=[]).push(id);save.wear[k.id]=id;shop.look=null;persist();snd.beep(660,.08,.12);setTimeout(()=>snd.ui('ok'),90);again()}
// gauges: every car starts with its own. Others are bought once and fit any car. The first press tries one on, the second buys it.
function rDials(k){const on=dialOf(save,k.id);$('#parts').innerHTML=SHOP.map(id=>{const v=DIALS[id],own=has(save,id),me=on===id,try_=shop.look===id;
    return`<button data-n class="part liv dial${own||v.cost<=save.pts?'':' far'}${me?' me':''}${try_?' try':''}" data-l="${id}"><canvas width="140" height="80"></canvas><b>${v?v.name:'Factory'}</b><span class="inf">${v?v.info:`The ${k.code}'s own cluster.`}</span><em>${me?'Fitted':own?'Fit':try_?`Buy ${pt(v.cost)}`:pt(v.cost)}</em></button>`}).join('');
  for(const b of $$('#parts .dial')){const id=b.dataset.l;dialPic(b.querySelector('canvas'),k.id,id,300,.62,3);b.onclick=()=>pickDial(k,id)}dialShow()}
function dialPic(cv,car,id,spd,rpm,gear,keep){const g=cv.getContext('2d'),D=dialSpec(car,id),[w,h]=sizeOf(D);g.clearRect(0,0,cv.width,cv.height);drawGauge(g,D,(cv.width-w)/2,(cv.height-h)/2,{spd,rpm,gear,t:performance.now()/1000,keep})}
// the big one in the shop runs up through the gears
// wheels and tyres: opens with the second run through the career. Bought once, fits every car. Try one on first, then buy it.
function rGear(k){const open=save.run>1,lv=levelsOpen(save),on=worn(save,k.id),tried=shop.look,sect=(t,p,L)=>`<h3 class="gh">${t} <small>${p}</small></h3>`+L.map(card).join('');
  const isOn=id=>id==='big'?on.big:id[0]==='s'?on.s===id.slice(2):on.w===id.slice(2);
  const card=id=>{const v=id==='s:'?{name:'White smoke',info:'Plain burnt rubber.'}:id==='w:'?{name:'Factory wheels',info:`What the ${k.code} came on.`}:item(id),own=id.length===2||mine(save,id),shut=id[0]==='w'&&!own&&levelFor(id.slice(2))>lv,me=isOn(id),try_=tried===id;
    return`<button data-n class="part liv gear${own||open&&!shut&&v.cost<=save.pts?'':' far'}${me?' me':''}${try_?' try':''}" data-l="${id}"><canvas width="104" height="88"></canvas><b>${v.name}</b><span class="inf">${v.info}</span><em>${id==='big'&&me?'On: take off':me?'On the car':own?'Fit':try_&&open&&!shut?`Buy ${pt(v.cost)}`:pt(v.cost)}</em></button>`};
  $('#parts').innerHTML=(open?`<div class="shutn steps">${wheelBars()}</div>`:wheelSteps())+sect('Tyres','any smoke colour goes with them',['big'])+sect('Smoke colour',on.big?'fitted together with big smoke':'goes with big smoke or without',['s:',...ITEMS.filter(i=>i[0]==='s')])+`<details class="shutn" id="w-note"><summary data-n>Wheel names and credits</summary><p>${NOTICE}</p></details>`+[1,2,3].map(n=>sect(`Wheels, level ${n}`,n<=lv?'':`opens at ${pt(LEVEL_AT[n-1])} career points${open?`, ${pt(LEVEL_AT[n-1]-save.purse)} to go`:', counted from run 2'}`,[...(n===1?['w:']:[]),...byLevel(n).map(k=>'w:'+k)])).join('');
  for(const b of $$('#parts .gear')){const id=b.dataset.l,g=b.querySelector('canvas').getContext('2d');id[0]==='w'?wheelPic(g,k.id,id.slice(2),shop.paint):puffs(g,52,56,id==='big'?on.s:id.slice(2),id==='big',.6,1);b.onclick=()=>pickGear(k,id)}}
function wheelPic(g,car,id,paint){if(!id){drawThumb(g,car,look(shop.car,paint,undefined,''),Math.PI);return}
  const f=WHEELS[id].f,X=52,Y=44,O=41;for(let y=0;y<88;y++)for(let x=0;x<104;x++){const s=[0,0,0];let n=0;for(let i=0;i<4;i++){const dx=(x+.25+(i&1)/2-X)/O,dy=(y+.25+(i>>1)/2-Y)/O,r=Math.hypot(dx,dy);if(r>1)continue;const q=r/.86,c=q>1?r>.96?[24,24,30]:[40,41,50]:f(Math.atan2(-dy,dx),q),l=1.02-dy*.14;n++;for(let k=0;k<3;k++)s[k]+=Math.min(255,c[k]*l)}if(n>1){g.fillStyle=`rgb(${s.map(v=>v/n|0)})`;g.fillRect(x,y,1,1)}}}
// a rolling bank of smoke for the shop. t runs on for a moving one
function puffs(g,x,y,col,big,t,k=1){g.imageSmoothingEnabled=false;const n=big?26:9;for(let i=0;i<n;i++){const u=(i/n+t*.55)%1,h=v=>{const s=Math.sin(i*91.7+v*47.3)*999;return s-Math.floor(s)},set=smokeSet(col?smokeAt(col,i*.21):'dry'),s=set[Math.min(29,(big?5+u*21:3+u*7)*k|0)];g.globalAlpha=(1-u*u)*(big?.72:.62);
    g.drawImage(s,Math.round(x+(h(1)-.5)*(big?70:44)*(.35+u*.7)-s.width/2),Math.round(y+(h(2)-.5)*(big?34:18)-u*(big?20:12)-s.height/2))}g.globalAlpha=1}
// what the car in the shop window has on, with the item being tried
function inWindow(){const o=worn(save,FLEET[shop.car].id),q=shop.tab==='wh'&&shop.look!=null?shop.look:'';if(q==='big')o.big=true;else if(q[0]==='s')o.s=q.slice(2);else if(q[0]==='w')o.w=q.slice(2);return o}
function pickGear(k,id){const again=()=>{rShop();$(`#parts [data-l="${id}"]`).focus({focusVisible:true})},part=id==='big'?'big':id[0],v=id==='big'?true:id.slice(2),put=x=>{wear(save,k.id,part,x);shop.look=null;persist()};
  if(id.length===2||mine(save,id)){put(id==='big'?!worn(save,k.id).big:v);snd.ui('ok');return again()}
  if(shop.look!==id){shop.look=id;snd.ui('mv');return again()}
  if(save.run<2){snd.ui('back');return note(done()?'Press Start run 2 on the Career screen to open this shop':`Clear all ${COURSES.length} career stages, then start run 2. ${cleared()} of ${COURSES.length} done`)}
  if(part==='w'&&levelFor(v)>levelsOpen(save)){snd.ui('back');return note(`Level ${levelFor(v)} opens after ${pt(LEVEL_AT[levelFor(v)-1]-save.purse)} more points from career stages`)}
  const c=item(id).cost;if(c>save.pts){snd.ui('back');return note(`${pt(c-save.pts)} more drift points needed`)}
  save.pts-=c;save.gear.push(id);put(v);snd.beep(660,.08,.12);setTimeout(()=>snd.ui('ok'),90);again()}
const dialKeep={};function dialShow(){if(screen!=='shop'||shop.tab!=='dial')return;const u=reduced?2.6:performance.now()/1300%5,gear=1+Math.floor(u),f=u%1;if(u<.1)dialKeep.peak=0;dialPic($('#sh-dial'),FLEET[shop.car].id,shop.look??dialOf(save,FLEET[shop.car].id),GEARS[gear-1]+(GEARS[gear]-GEARS[gear-1])*f,gear>1?.55+.45*f:.2+.8*f,gear,dialKeep)}
setInterval(dialShow,50);
function pickDial(k,id){const v=DIALS[id],again=()=>{rShop();$(`#parts [data-l="${id}"]`).focus({focusVisible:true})};
  if(has(save,id)){if(id)save.dial[k.id]=id;else delete save.dial[k.id];shop.look=null;persist();snd.ui('ok');return again()}
  if(shop.look!==id){shop.look=id;snd.ui('mv');return again()}
  if(v.cost>save.pts){snd.ui('back');return note(`${pt(v.cost-save.pts)} more drift points needed`)}
  save.pts-=v.cost;save.dials.push(id);save.dial[k.id]=id;shop.look=null;persist();snd.beep(660,.08,.12);setTimeout(()=>snd.ui('ok'),90);again()}
for(const b of $$('#h-tabs button'))b.onclick=()=>{shop.tab=b.dataset.k;shop.look=null;rShop();b.focus()};
const shopStep=d=>{shop.look=null;const o=order();shop.car=o[(o.indexOf(shop.car)+d+o.length)%o.length];if(shop.slot){shop.slot.car=shop.car;save.cars[shop.slot.slot]=shop.car;persist()}else if(shop.back==='title'){save.cars[0]=shop.car;persist()}snd.ui('mv');revCar(shop.car);rShop()};
$('#h-prev').onclick=()=>shopStep(-1);$('#h-next').onclick=()=>shopStep(1);$('#h-back').onclick=()=>{snd.ui('back');show(shop.back)};
$('#t-shop').onclick=()=>openShop(null,'title');$('#r-shop').onclick=()=>{const h=R.humans[0];openShop(null,'results');shop.car=h.carI;shop.paint=h.paint;rShop()};
function rPause(){const o=!!R?.online;$('#pause h2').textContent=o?'Race menu':'Paused';$('#p-go').textContent=o?'Back to the race':'Resume';$('#p-again').hidden=o;$('#p-again').textContent=R?.duel?'Start again':drill?'Back to the start line':'Restart';pReady();$('#p-quit').textContent=o||drill==='room'?'Leave the room':'Quit to main menu';$('#p-menu').textContent=drill==='room'?'Back to the room':drill?'Change car':o?'Give up, back to the room':stage===null?'Change course':'Career';toggles($('#p-tog'))}$('#p-go').onclick=()=>pause(false);
// practising while the room fills up: the room's own button, brought into the pause menu
function pReady(){const b=$('#p-ready'),on=drill==='room'&&!!lobby;b.hidden=!on;if(!on)return;rOnline();const g=$('#o-go');b.textContent=g.textContent;b.toggleAttribute('aria-disabled',g.hasAttribute('aria-disabled'))}
$('#p-ready').onclick=()=>{$('#o-go').click();pReady()};
function roomSign(){if(R)R.room=R.mode==='practice'&&drill==='room'&&lobby?(L=>{const n=L.players.length,r=L.players.filter(p=>p.ready||p.seat===L.host).length;return L.phase!=='lobby'?'RACE ON':n<2?'ROOM '+net.room():`${r}/${n} READY`})(lobby):''}
// One player at the wheel: whatever they pick up drives, also in the middle of a race. A device takes over when it is first
// used, so a stick that drifts or a pad left on the sofa cannot.
const used=new Set();
function whoDrives(p){for(const d of['k1',...(isMobile?[]:['k2']),...pads().map(q=>'g'+q.index)]){const i=read(d,false),on=Math.abs(i.steer)>.35||i.gas>.3||i.brake>.3||i.hb||i.nos;if(!on)used.delete(d);else if(!used.has(d)){used.add(d);if(p.dev!==d&&!(p.dev[0]==='k'&&d[0]==='k'))drives(p,d)}}}
function drives(p,d){p.dev=d;p.lost=false;const t=d==='t'&&screen==='race';$('#touch').hidden=!t;if(t)$('#tnos').hidden=!nosMax(p.car.spec);else resetTouch()}
addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&isTouch&&screen==='race'&&R&&!R.attract&&R.humans.length===1&&R.humans[0].dev!=='t')drives(R.humans[0],'t')},true);
const hand=()=>isMobile&&lastDev[0]!=='g'?'t':lastDev; // phones always get the touch controls
function practise(){const dev=hand();drill='room';stage=null;start([{dev,slot:0,car:mySeat.car,paint:mySeat.paint}]).then(()=>{if(dev==='t'&&screen==='race')tiltFor()})}
// ---- online rooms ----
// Everybody drives their own car on their own device (netcode.js); the room (worker/room.js) keeps the seats, the clock and the results.
let mySeat=null,lobby=null,imReady=false,told='';
const friendLook=p=>{const id=FLEET[p.car].id;return look(p.car,p.paint,p.liv==='gold'||p.liv==='plain'||/^diehard[1-6]$/.test(p.liv)||forCar(id).includes(p.liv)?p.liv:'',fitOf(p.fit).w)};
const address=c=>{try{history.replaceState(null,'',c?'?room='+c:location.pathname)}catch{}}; // a reload comes back to the same room
function joinRoom(c){hideAsk();if(!making)wish=null;chatter=[];chatOpen(false);invOpen(false);drill='';lobby=null;imReady=false;told='';stage=null;mySeat={slot:0,car:seatCar(save.cars[0]),paint:save.paints[0]};address(c);show('online');net.join(c);rOnline()}
// quick chat: ready-made lines and emotes only (chat.js). The last few stay on screen, and the newest sits beside its sender's name
let chatter=[],saidAt=-1e9,sayT=0;
$('#o-says').innerHTML=[EMOTES,PHRASES].map((L,i)=>`<div class="${i?'lines':'emos'}">${L.map((s,j)=>`<button data-n id="o-s${i*EMOTES.length+j}" data-s="${i*EMOTES.length+j}">${s}</button>`).join('')}</div>`).join('');
for(const b of $$('#o-says button'))b.onclick=()=>{const t=performance.now();if(t-saidAt<SAY_GAP+60||!net.open())return;saidAt=t;net.send({t:'say',k:+b.dataset.s})};
// on a wide screen the chat takes the place of the car panel, so nothing has to scroll
function chatOpen(on){if(on)invOpen(false);$('#o-room').classList.toggle('chat',on);const b=$('#o-talk');b.setAttribute('aria-expanded',on);b.textContent=on?'My car':'Chat'}
$('#o-talk').onclick=()=>{chatOpen(!$('#o-room').classList.contains('chat'));snd.ui('ok')};
function heardSay(m){const s=SAYINGS[m.k],p=lobby?.players.find(p=>p.seat===m.seat);if(!s||!p)return;chatter.push({seat:m.seat,name:p.name,s,at:performance.now()});if(chatter.length>4)chatter.shift();
  if(screen==='online'){rChat();if(m.seat!==lobby.you)snd.ui('mv')}else if(m.seat!==lobby.you&&(drill==='room'||screen==='results'))note(`${p.name}: ${s}`)}
function rChat(){$('#o-chat').hidden=!lobby;const u=$('#o-log');u.replaceChildren(...chatter.map(q=>{const li=document.createElement('li'),b=document.createElement('b');li.style.setProperty('--p',PCOL[q.seat]);b.textContent=q.name;li.append(b,' '+q.s);return li}));if(!chatter.length)u.innerHTML='<li class="dim">Nobody has said anything yet</li>';
  for(const e of $$('#o-set [data-say]')){const q=[...chatter].reverse().find(q=>q.seat===+e.dataset.say&&performance.now()-q.at<5000);e.textContent=q?q.s:'';e.hidden=!q}clearTimeout(sayT);if(chatter.length)sayT=setTimeout(()=>{if(screen==='online')rChat()},5100)}
function leaveRoom(){wish=null;chatter=[];invOpen(false);net.leave();lobby=null;imReady=false;address('')}
function joinTyped(){const c=cleanCode($('#o-key').value);if(!codeOk(c)){note('A room code has four letters or numbers');return}joinRoom(c)}
$('#o-form').onsubmit=e=>{e.preventDefault();joinTyped()};$('#o-name').onchange=()=>{const e=$('#o-name');setName(0,e.value,e)};
$('#o-make').onclick=async()=>{const b=$('#o-make');if(b.disabled)return;b.disabled=true;try{const c=await net.create();if(screen!=='online')return;making=true;joinRoom(c)}catch{wish=null;note(navigator.onLine===false?'You are offline':'Rooms are not available here right now. Try again on drifto.plinco.us')}finally{b.disabled=false}};let making=false;
$('#o-back').onclick=()=>{snd.ui('back');if(net.room()){leaveRoom();rOnline();focusFirst()}else show('title')};
$('#o-share').onclick=async()=>{const url=`${location.origin}${location.pathname}?room=${net.room()}`;if(navigator.share&&isTouch)try{await navigator.share({title:'Touge Drift',text:`Race me on the touge. Room ${net.room()}`,url});return}catch(e){if(e.name==='AbortError')return}try{await navigator.clipboard.writeText(url);note('Link copied. Send it to your friends')}catch{note(`Tell your friends the code: ${net.room()}`)}};
function tellMe(){const id=FLEET[mySeat.car].id,m=JSON.stringify({t:'me',name:save.names[0],car:mySeat.car,paint:mySeat.paint,liv:dress(id,wearing(save,id,COURSES.length)),fit:fitCode(id),parts:save.parts[id]||{},ready:imReady});if(net.open()&&m!==told){told=m;net.send(JSON.parse(m))}}
const GOAL={race:['First home wins','First home wins'],drift:['Drift score wins','Highest drift score wins'],duel:['1v1 duel','1v1 duel, two at a time']};
const setRoom=o=>net.send({t:'set',course:lobby.course,mode:lobby.mode,tuned:lobby.tuned,open:lobby.open,...o});
// ---- who is online (hub.js), and invites ----
const pinnedTo=()=>['race','loading','trophy','pause'].includes(screen)&&!(R?.attract&&screen==='race');
function aboutMe(){const i=inRoom()?mySeat.car:seatCar(save.cars[0]);iAm({name:save.names[0],car:i,up:tuneOf(save.parts[FLEET[i].id]),open:save.avail,look:screen==='online',busy:!!pinnedTo()})}
setInterval(aboutMe,1000);
const upText=u=>u?`${u} upgrade${u>1?'s':''}`:'stock',plenty=(n,a,b)=>`${n} ${n===1?a:b}`;
const availSwitch=id=>`<button data-n id="${id}" class="avail" role="switch" aria-checked="${save.avail}"><span>Available for races</span><b>${save.avail?'on':'off'}</b></button>`;
function flipAvail(){save.avail=!save.avail;persist();snd.ui('ok');aboutMe();rWho();if(save.avail&&!save.names[0])note('Enter your name so friends can find you')}
const personRow=q=>`<li><b>${esc(q.name)}</b><span>${FLEET[q.car].code}, ${upText(q.up)}</span><button data-n id="o-i-${q.p}" data-p="${q.p}" ${q.busy||askedP.get(q.p)>performance.now()?'aria-disabled="true"':''} aria-label="Invite ${esc(q.name)}">${q.busy?'Racing':askedP.get(q.p)>performance.now()?'Invited':'Invite'}</button></li>`;
const askedP=new Map(); // people just invited -> until when their button says so
// both lists are drawn again whenever something changes; whatever was selected stays selected
function redraw(el,html){const at=el.contains(document.activeElement)?document.activeElement.id:'';if(el.last===html)return;const y=el.scrollTop;el.innerHTML=el.last=html;el.scrollTop=y;for(const b of $$('[data-p]',el))b.onclick=()=>ask1(+b.dataset.p);if(at&&screen==='online')($('#'+at)||firstItem())?.focus({preventScroll:true})}
function rWho(){const T=$('#t-on');T.hidden=!crowd.up;T.textContent=`${crowd.n} online`;T.classList.toggle('on',save.avail);if(screen!=='online')return;
  if(net.room()){rInv();return}
  const P=crowd.players,L=crowd.rooms;
  redraw($('#o-who'),!crowd.up?'<h3>Who is online</h3><p>Not connected to the player list. Codes and links may still work.</p>':`<h3>${crowd.n} online <small>${crowd.free} available</small></h3>${availSwitch('o-av')}<p class="dim">${save.avail?'Others can see your name and car, and invite you.':'Switch this on to be listed and get invites.'}</p>
   <h4>Open rooms</h4><ul>${L.map(r=>`<li><b>${esc(r.host)}</b><span>${r.mode==='duel'?'1v1 duel':COURSES[r.course].name}, ${r.n}/${SEATS}${r.racing?', racing':''}</span><button data-n id="o-j-${r.code}" data-room="${r.code}" aria-label="Join ${esc(r.host)}">Join</button></li>`).join('')||'<li class="none">None right now. Create one and open it to anyone</li>'}</ul>
   <h4>Available players</h4><ul>${P.map(personRow).join('')||'<li class="none">Nobody else is available yet</li>'}</ul>`);
  const s=$('#o-av');if(s)s.onclick=flipAvail;for(const b of $$('[data-room]',$('#o-who')))b.onclick=()=>{snd.ui('ok');joinRoom(b.dataset.room)}}
const invShown=()=>$('#o-room').classList.contains('inv');
function invOpen(on){$('#o-room').classList.toggle('inv',on);$('#o-inv').hidden=!on;if(on){chatOpen(false);rInv();$('#o-inv').scrollIntoView({block:'nearest'})}}
function rInv(){const b=$('#o-find span');if(b)b.textContent=crowd.up?`${crowd.free} available`:'';if(!invShown())return;const P=crowd.players,full=lobby?.players.length>=SEATS;
  redraw($('#o-inv'),`<h3>Invite players <small>${crowd.up?crowd.n+' online':'not connected'}</small></h3><ul>${full?'<li class="none">The room is full</li>':P.map(personRow).join('')||'<li class="none">Nobody is available right now. People appear here when they switch on Available for races</li>'}</ul><button data-n id="o-idone">Done</button>`);
  $('#o-idone').onclick=()=>{invOpen(false);snd.ui('back');$('#o-find')?.focus({preventScroll:true})}}
// an invite from outside a room makes one first. The hub hears about a new room a moment after we are in it, so try again for a while
let wish=null;
async function ask1(p){if(askedP.get(p)>performance.now())return;const q=crowd.players.find(q=>q.p===p);if(q?.busy){snd.ui('back');note(`${q.name} is racing. Try again in a while`);return}snd.ui('ok');askedP.set(p,performance.now()+15e3);setTimeout(rWho,15.1e3);wish={p,name:q?.name||'They',n:0};
  if(net.room()){sendWish();rWho();return}$('#o-make').onclick()}
function sendWish(){if(wish&&net.room()&&lobby&&!invite(wish.p))note('Not connected to the player list')}
const NOGO={gone:'is not available any more',busy:'is racing. Try again in a while',wait:'has just had an invite. Try again in a while'};
// the invite itself: a card at the top of whatever screen this is. It goes away by itself
let asking=null,askT=0;
function hideAsk(){asking=null;clearTimeout(askT);$('#ask').hidden=true}
function showAsk(m){if(!save.avail||net.room()||pinnedTo()){decline(m.p);return}asking={...m,at:performance.now(),yes:false,was:document.activeElement};stir();document.body.classList.remove('idle');
  $('#k-txt').textContent=`${m.name} invites you: ${m.mode==='duel'?'1v1 duel at Ebisu':COURSES[m.course]?.name||'a race'}, ${plenty(m.n,'driver','drivers')} in the room`;$('#ask').hidden=false;askMark();snd.ui('ok');rumble(lastDev,.3,.3,140);clearTimeout(askT);askT=setTimeout(hideAsk,20e3)}
function askMark(){const c=lastDev!=='t';$('#k-yes').classList.toggle('cur',c&&asking.yes);$('#k-no').classList.toggle('cur',c&&!asking.yes)}
function answer(yes){const m=asking;if(!m)return;hideAsk();if(yes){snd.ui('ok');loading||joinRoom(m.code)}else{snd.ui('back');decline(m.p)}}
$('#k-yes').onclick=()=>answer(true);$('#k-no').onclick=()=>answer(false);
// pads and keys: the card starts on Not now and ignores the first moment, so a press meant for the menu cannot accept it
function askNav(dev,a,rep){if(rep)return;lastDev=dev;if(['left','right','up','down'].includes(a)){asking.yes=a==='left'||a==='up';askMark();snd.ui('mv')}else if(performance.now()-asking.at<900)return;else if(a==='back')answer(false);else if(a==='ok'||a==='start')answer(asking.yes)}

function rOnline(){aboutMe();const code=net.room(),L=lobby;$('#o-in').hidden=!!code;$('#o-room').hidden=!code;for(const e of['#o-code','#o-share','#o-talk'])$(e).hidden=!code;$('#o-code').textContent=code;$('#o-back').textContent=code?'Leave':'Back';$('#online h2').textContent=code?'Room':'Play online';if(!code){if(document.activeElement!==$('#o-name'))$('#o-name').value=save.names[0];rWho();return}
  tellMe();const at=document.activeElement?.id,k=FLEET[mySeat.car];
  $('#o-car').style.setProperty('--p',PCOL[L?.you??0]);$('#o-car').innerHTML=`<div class="stage"><button data-n id="o-prev" aria-label="Previous car">←</button><canvas id="o-me" width="204" height="216"></canvas><button data-n id="o-next" aria-label="Next car">→</button></div><h3>${k.code} <small>${k.name}</small></h3><span class="mk">${mkLine(mySeat.car)}</span><div class="chips">${PAINTS.map((q,j)=>`<button data-n id="o-p${j}" style="background:${q[1]}" aria-label="${q[0]}" aria-pressed="${j===mySeat.paint}"></button>`).join('')}</div><div class="two"><button data-n id="o-all">All cars</button><button data-n id="o-tune">Tune</button></div>`;
  if(!L)$('#o-set').innerHTML='<p>Joining the room</p>';else{const host=L.you===L.host,vs=L.mode==='duel',c=vs?EBISU:COURSES[L.course],busy=L.phase!=='lobby',others=L.players.filter(p=>p.seat!==L.you),nr=others.filter(p=>p.ready).length,who=L.players.find(p=>p.seat===L.host)?.name||'the host';
    const pr=(L.pair||[]).map(s=>L.players.find(p=>p.seat===s)?.name),next=pr.length===2?`${esc(pr[0])} against ${esc(pr[1])}${nr>1?'. After that, whoever has waited longest':''}.`:'';
    const st=p=>p.racing?'Racing':p.seat===L.host?'Host':p.ready?'Ready':'Choosing';
    $('#o-set').innerHTML=`<ul>${L.players.map(p=>`<li style="--p:${PCOL[p.seat]}"><canvas width="132" height="132" data-seat="${p.seat}"></canvas><b>${esc(p.name)}</b><span>${FLEET[p.car].code}</span><em data-say="${p.seat}" hidden></em><i class="${p.ready||p.seat===L.host?'on':''}">${st(p)}</i></li>`).join('')}${L.players.length<SEATS?`<li class="free"><button data-n id="o-find">Invite players <span></span></button></li>`:''}</ul>
    <div class="pick">${host&&!vs?'<button data-n id="o-cp" aria-label="Previous course">←</button>':''}<div>${vs?'':`<img src="assets/courses/${c.id}.png" alt="" width="320" height="180">`}<p><strong>${c.name}</strong> <span>${vs?'Two runs of one lap. Lead one, chase one':`${TIERS[c.diff]}, ${KM(c)} km`}</span></p></div>${host&&!vs?'<button data-n id="o-cn" aria-label="Next course">→</button>':''}</div>
    ${host?`<div class="two"><button data-n id="o-mode">${GOAL[L.mode][0]}</button><button data-n id="o-tuned">Upgrades <b>${L.tuned?'on':'off'}</b></button><button data-n id="o-open" role="switch" aria-checked="${L.open}">Open to anyone <b>${L.open?'on':'off'}</b></button></div>`:`<p class="dim">${GOAL[L.mode][1]}. ${L.tuned?'Upgrades count':'All cars stock'}.</p>`}
    <div class="duo"><button data-n data-first id="o-go" class="go" ${host&&(busy||!nr)?'aria-disabled="true"':''}>${host?busy?vs?'Duel in progress':'Race in progress':nr?vs?'Start duel':`Start race, ${nr+1} cars`:others.length?'Waiting for Ready':'Waiting for friends':imReady?'Ready. Press to change':'Ready'}</button><button data-n id="o-prac">Practice while you wait</button></div><p class="dim o-tip">${host?nr&&vs?next:others.length&&nr<others.length&&nr?'Anyone not ready sits this one out.':'':busy?vs?'A duel is on.':'A race is on. You are in the next one.':imReady&&vs&&next?next:imReady?`${esc(who)} starts the race.`:''}</p>`;$('#o-prac').onclick=practise;
    for(const e of $$('#o-set li canvas')){const p=L.players.find(p=>p.seat==e.dataset.seat);drawThumb(e.getContext('2d'),FLEET[p.car].id,friendLook(p),.7)}
    $('#o-go').onclick=()=>{if(!host){imReady=!imReady;snd.ui(imReady?'ok':'back');rOnline();return}if(busy||!nr){snd.ui('back');note(busy?'Wait for the race to end':others.length?'Nobody else is ready yet':'Share the link or the code first');return}net.send({t:'go'})};
    if(host){if(!vs){const step=d=>{const i=(L.course+d+COURSES.length)%COURSES.length;save.course=i;persist();snd.ui('mv');setRoom({course:i})};$('#o-cp').onclick=()=>step(-1);$('#o-cn').onclick=()=>step(1)}$('#o-mode').onclick=()=>setRoom({mode:{race:'drift',drift:'duel',duel:'race'}[L.mode]});$('#o-tuned').onclick=()=>setRoom({tuned:!L.tuned});$('#o-open').onclick=()=>{setRoom({open:!L.open});note(L.open?'Private: only people with the code or link, or an invite':'Listed under Open rooms for everybody online')}}if($('#o-find'))$('#o-find').onclick=()=>{snd.ui('ok');invOpen(!invShown());$('#o-inv [data-n]')?.focus({preventScroll:true})}}
  $('#o-prev').onclick=()=>pickCar(mySeat,-1);$('#o-next').onclick=()=>pickCar(mySeat,1);PAINTS.forEach((_,j)=>$('#o-p'+j).onclick=()=>pickPaint(mySeat,j));const away=f=>()=>{imReady=false;tellMe();f(mySeat,'online')};$('#o-all').onclick=away(openCars);$('#o-tune').onclick=away(openShop);
  rChat();rInv();if(at&&/^o-/.test(at)&&document.activeElement?.id!==at)($('#'+at)||$('#o-go'))?.focus({preventScroll:true});if(L&&screen==='online'&&lastDev!=='t'&&!items().includes(document.activeElement))focusFirst()}
// the race itself
const live=()=>R?.online&&!R.over?R:null;
const tellDone=c=>net.send({t:'done',secs:c.done,score:Math.round(c.score)});
function places(){[...R.cars].filter(c=>c.done).sort((a,b)=>a.done-b.done).forEach((c,i)=>c.place=i+1)}
let coming=null,allSet=false; // coming: the race being loaded
async function startOnline(m){const me=m.players.find(p=>p.seat===lobby?.you);if(!me)return;coming=m;imReady=false;told='';stage=null;loading=true;paused=false;m.you=me.seat;drill='';const vs=m.mode==='duel',key=vs?'ebisu':m.course,c=courseOf(key);
  {snd.mood(c.diff);const s=snd.nextSong();$('#l-song').textContent=save.mvol?`Music: ${s.name}, ${s.style.toLowerCase()}`:''}$('#l-jp').textContent=c.jp;$('#l-name').textContent=c.name;$('#l-tip').textContent=vs?`Two runs of one lap. ${m.players[0].seat===me.seat?'You lead first, then chase':'You chase first, then lead'}.`:TIPS[Math.random()*TIPS.length|0];const b=$('#l-bar');b.value=0;show('loading');await new Promise(r=>setTimeout(r,30));
  try{if(world?.k!==key)R=null;const w=await getWorld(key,p=>b.value=p);if(vs)await loadKits(); // the practice cars drive behind the menus afterwards
    await need(m.players.map(p=>FLEET[p.car].id));await hdReady(m.players.map(p=>artOf(FLEET[p.car].id,p.seat===me.seat?look(p.car,p.paint,p.liv):friendLook(p))));for(const p of m.players)carSheet(FLEET[p.car].id,p.seat===me.seat?look(p.car,p.paint,p.liv):friendLook(p));if(coming!==m)return;
    const dev=hand();newRace(w,vs?'practice':m.mode,[{dev,slot:0,car:me.car,paint:me.paint}],0,false,m);if(dev==='t')tiltFor()}catch(e){console.error(e);loading=false;leaveRoom();show('title');note('This course could not be loaded. Reload the page to try again');return}
  R.t=-99;m.loaded=true;$('#l-tip').textContent='Waiting for the others';net.send({t:'loaded'});if(m.at)go()}
function go(){const m=coming;if(!m?.loaded||!m.at)return;coming=null;R.t=Math.min((net.now()-m.at)/1000,0)-DT;loading=false;countN=4;acc=0;show('race')}
function calledOff(){coming=null;loading=false;snd.engines([]);if(world)newRace(world,'race',[],4,true)}
net.on({
  car(p){const r=live();if(!r||p.t>r.t+1)return;const c=r.cars.find(c=>c.net&&c.seat===p.seat);if(c)heard(c,p,r.t)},
  msg(m){
    if(m.t==='room'){const was=lobby;lobby=m;if(making){making=false;if(m.you===m.host)setRoom({course:save.course})}if(!was&&wish)setTimeout(sendWish,500)
      if(was&&m.players.length>was.players.length&&screen==='online')snd.ui('ok');const r=live();
      if(coming){if(m.phase==='lobby'&&m.n>=coming.n){calledOff();show('online')}}
      else if(r&&(m.phase==='lobby'||m.n>r.online.n)){r.online.over=true;if(r.duel)duelEnd()}else if(!r&&m.in&&m.phase!=='lobby')net.send({t:'out'}); // reloaded in the middle of a race
      if(drill==='room'){const h=m.players.filter(p=>p.seat!==m.host),all=m.you===m.host&&h.length&&h.every(p=>p.ready);if(all&&!allSet&&screen==='race')note('Everybody is ready. Pause to start the race');allSet=all;roomSign();if(screen==='pause')pReady()}
      if(screen==='online'){rOnline();if(!was&&lastDev!=='t')focusFirst()}else if(screen!=='loading')tellMe()}
    else if(m.t==='say')heardSay(m);
    else if(m.t==='load')startOnline(m);
    else if(m.t==='start'){if(coming?.n===m.n){coming.at=m.at;go()}}
    else if(m.t==='run'||m.t==='marks'){if(live()?.duel&&!coming&&R.online.n===m.n)(m.t==='run'?duelSwap:duelEnd)(m)}
    else if(m.t==='done'){const c=R?.online&&R.cars.find(c=>c.net&&c.seat===m.seat);if(c&&!c.done){c.done=m.secs;c.score=m.score;places();if(screen==='results'&&document.activeElement?.tagName!=='INPUT')rResults()}}
    else if(m.t==='over'){const r=live();if(r&&!r.duel&&r.online.n===m.n)r.online.over=true;if(R?.online?.n===m.n){R.online.ended=true;if(screen==='results'&&document.activeElement?.tagName!=='INPUT')rResults()}}},
  up(){told='';const r=live();if(coming?.loaded)net.send({t:'loaded'});if(r?.duel){if(r.duel.sent?.run===r.duel.run)net.send(r.duel.sent)}else if(r?.humans[0].car.done)tellDone(r.humans[0].car);if(r||coming||screen==='online')$('#note').hidden=true},
  down(){note('Connection lost. Trying to get back in')},
  end(why){const r=live();if(drill==='room'){drill='solo';if(R)R.room='';if(screen==='pause')rPause()}lobby=null;imReady=false;address('');if(r?.duel)duelEnd();if(coming){calledOff();show('online')}else if(screen==='online'){rOnline();focusFirst()}
    note({none:'There is no room with that code. Check it, or ask for a new link',full:'That room is full',elsewhere:'This room is open in another tab',lost:r&&!r.duel?'Connection lost. You can still finish this race':'Connection lost'}[why])}});
hubOn({news(){rWho()},invite(m){if(m.mode==='duel'||COURSES[m.course])showAsk(m);else decline(m.p)},
  sent(m){const w=wish?.p===m.to?wish:null;if(m.ok){wish=null;note(`Invite sent to ${w?.name||'them'}`);return}if(!w)return;if(m.why==='room'&&w.n++<5&&net.room()){setTimeout(sendWish,700);return}wish=null;askedP.delete(m.to);rWho();note(m.why==='full'?'The room is full':NOGO[m.why]?`${w.name} ${NOGO[m.why]}`:'That did not work. Try again in a minute')},
  no(m){note(`${m.name} cannot join right now`)}});
// ---- boot ----
bossTools({show,note,snd,fmt,lost(){save.cars.forEach((k,i)=>{if(!mineCar(save,k))save.cars[i]=0});persist()}});bossKeys();
bindTouch($('#touch'));$('#tgas').hidden=save.autoGas;
(async()=>{layout();requestAnimationFrame(frame);const m=$('#b-bar');try{await Promise.all([loadAssets(p=>m.value=p*.4),added.ready]);need(extras(save).map(i=>FLEET[i].id)).catch(()=>{});await getWorld(2,p=>m.value=.4+p*.6)}catch(e){console.error(e);$('#b-msg').textContent=location.protocol==='file:'?'Open the game through a web server (npm start), not straight from disk.':'Some artwork did not load. Check your connection and reload.';return}
  newRace(world,'race',[],4,true);show('title');bossWarn();snd.unlock();rec.load();const c=cleanCode(new URLSearchParams(location.search).get('room'));if(codeOk(c))joinRoom(c)})();
if('serviceWorker'in navigator&&(location.protocol==='https:'||location.hostname==='localhost')&&window===window.top)navigator.serviceWorker.register('sw.js').catch(()=>{});
persist();
window.__game={get awake(){return awakeState()},get R(){return R},get screen(){return screen},start,save};
