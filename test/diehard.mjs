// The two hidden rewards: a car for every full run after the third, and the Mk5 for gold in every regular car.
import {readFileSync,existsSync} from 'node:fs';import {CARS,FLEET,COURSES} from '../js/data.js';import {fresh,clean,pack,unpack} from '../js/save.js';import * as D from '../js/diehard.js';import {livery,LIVERIES,TEAM,TEAMS,forCar,owns,wearing,coat,weaveOf} from '../js/liveries.js';
import {SHAPES} from '../js/shapes.js';import {DIM} from '../js/dims.js';import {FACTORY} from '../js/dials.js';import {groups,tuned} from '../js/tuner.js';import {worn} from '../js/wheels.js';
let bad=0;const ck=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}},N=COURSES.length,ALL=o=>COURSES.forEach(c=>o[c.id]=2);
ck(CARS.length===18&&FLEET.length===25&&CARS.every((c,i)=>FLEET[i]===c),'the regular cars keep their places');ck(!groups('make').concat(groups('speed')).flatMap(g=>g[1]).some(i=>i>=18),'hidden cars stay out of the garage lists');
for(const c of FLEET){ck(SHAPES[c.id]&&DIM[c.id]&&FACTORY[c.id],c.id,'data');for(const d of['cars','garage','podium'])ck(existsSync(new URL(`../assets/${d}/${c.id}.png`,import.meta.url)),d,c.id)}
// when it is due
const s=fresh();for(const[run,full,want]of[[1,1,0],[3,1,0],[4,0,0],[4,1,1],[5,0,1],[5,1,2],[6,1,3],[9,1,6],[60,1,6]]){s.run=run;s.career={};if(full)ALL(s.career);else for(const c of COURSES.slice(0,N-1))s.career[c.id]=1;ck(D.owed(s)===want,'run',run,full,D.owed(s))}
// a whole life: six different cars, then no more
s.career={};ALL(s.career);const got=[];for(let r=3;r<=30;r++){s.run=r;const L=D.rewards(s);ck(L.length===(r>3&&got.length<6?1:0),'run',r,L.length);for(const p of L){D.grant(s,p);got.push(FLEET[p.car].id)}}ck(new Set(got).size===6&&got.length===6,'six cars',got);
{const c={};for(let i=0;i<600;i++){const t=fresh();t.run=4;ALL(t.career);const id=FLEET[D.rewards(t)[0].car].id;c[id]=(c[id]||0)+1}ck(Object.keys(c).length===6&&Object.values(c).every(n=>n>55),'random',c)}
// a car won under the old rule, at the third finish, stays and holds nothing up; its speed is drawn once and kept
{const o=fresh();o.run=3;ALL(o.career);o.kits=['s15_k'];delete o.edge;delete o.early;const c=clean(o);ck(c.early===1&&D.owed(c)===0&&D.nextAt(c)===4&&c.edge.s15_k>=10&&c.edge.s15_k<=30,'old save',c.early,c.edge);c.run=4;ck(D.owed(c)===1,'old save, next finish');const d=clean(JSON.parse(JSON.stringify(c)));ck(d.edge.s15_k===c.edge.s15_k&&d.early===1,'kept');for(let n=2;n<=6;n++){for(const p of D.rewards(c))D.grant(c,p);ck(c.kits.length===n,'one each',n,c.kits);c.run++}}
{const e=new Set;for(let i=0;i<2000;i++)e.add(D.drawEdge());ck(e.size===21&&Math.min(...e)===10&&Math.max(...e)===30,'10 to 30',[...e])}
// how fast: lap times against the quickest fully upgraded car on sale, on courses of every kind
{const{buildTrack}=await import('../js/track.js'),P=await import('../js/physics.js'),{FASTEST}=await import('../js/tuner.js'),Ts=COURSES.map(buildTrack);
  const time=sp=>Ts.reduce((a,T)=>{const c=P.makeCar(sp,T,0),goal=T.loop?T.n:T.raceLen;c.assist=1;c.tcs=1;c.help=0;let t=0,st=0;while(c.prog<goal&&t<200){const k=T.k[T.I(c.i+Math.round(c.spd*.25/T.d))],b=Math.abs(k)>1/900,w=(b?Math.sign(k)*.38:0)-c.lat/T.hw*.45;st+=(w-st)*.06;t+=P.DT;P.stepCar(c,{steer:st,gas:1,brake:0,hb:false},T,P.DT,[])}ck(t<200,T.c.id,'never finished');return a+t},0),base=time(FASTEST);
  for(const[id,e]of[...D.KITS.map((k,i)=>[k,[10,20,30][i%3]]),[D.MK5,50]]){const sp=D.specOf({edge:{[id]:e}},FLEET.find(c=>c.id===id)),q=100*(base/time(id===D.MK5?sp:tuned(sp,D.FULL))-1);console.log(id,`meant +${e}%, drives +${q.toFixed(1)}%`);ck(Math.abs(q-e)<3,id,'pace',q)}
  ck(CARS.every(c=>D.specOf(null,c)===c),'regular cars unchanged')}
// the livery counts
const t=fresh();t.fin=true;t.run=4;ck(!owns(t,'ae86','diehard',N),'not before');t.kits=['s15_k'];for(const c of FLEET)ck(owns(t,c.id,'diehard',N),c.id);t.wear={ae86:'diehard',s15_k:'plain'};ck(wearing(t,'ae86',N)==='diehard'&&wearing(t,'s15_k',N)==='plain'&&coat('s15_k','')==='aoi','worn');for(let n=1;n<=6;n++)ck(livery('diehard'+n).name===(n>1?'Diehard x'+n:'Diehard'),n);ck(!livery('diehard7')&&!livery('diehard'),'bounds');ck(!CARS.some(c=>forCar(c.id).some(k=>k==='plain'||k==='diehard')),'not for sale');
// the Mk5
const g=fresh();for(const c of CARS.slice(1))g.wins[c.id]=(1<<N)-1;ck(!D.rewards(g).length,'one car short');g.wins.ae86=(1<<N)-1;ck(D.rewards(g)[0]?.kind==='mk5'&&D.rewards(g).length===1,'all gold');D.grant(g,D.rewards(g)[0]);ck(!D.rewards(g).length&&D.mineCar(g,24)&&!D.mineCar(g,18),'granted once');
// saves
t.mk5=true;t.cars=[24,20,19,3];const o=clean(JSON.parse(JSON.stringify(t)));ck(o.mk5&&o.kits[0]==='s15_k'&&o.cars[0]===24&&o.cars[1]===20&&o.cars[2]===7&&o.wear.ae86==='diehard',o.cars,o.kits);t.kits=['nope','s15_k','s15_k'];ck(clean(t).kits.length===1,'odd saves');ck((await unpack(await pack(t,{}))).save.mk5,'code');
for(const id of[...D.KITS,D.MK5]){ck(D.mods(id,s).length>=6&&!D.mods(id,s).some(m=>/NaN|undefined/.test(m)),id,D.mods(id,s));ck(tuned(FLEET.find(c=>c.id===id),D.FULL).power>250,id)}
ck(weaveOf([255,255,255]).every(c=>/^#[0-9a-f]{6}$/.test(c)),'weave');
// big smoke and a colour together
{const w={gear:['big','s:pink'],fit:{ae86:{s:'pink',big:true}}},k=worn(w,'ae86');ck(k.big&&k.s==='pink','big and coloured at once')}
// not a word in anything a player can read beforehand
for(const f of['index.html','README.md'])ck(!/diehard|mk5|tj hunt/i.test(readFileSync(new URL('../'+f,import.meta.url),'utf8')),f,'gives it away');
console.log(bad?bad+' failed':'ok diehard');process.exit(bad?1:0);
