// The two hidden rewards: a car every third full run, and the Mk5 for gold in every regular car.
import {readFileSync,existsSync} from 'node:fs';import {CARS,FLEET,COURSES} from '../js/data.js';import {fresh,clean,pack,unpack} from '../js/save.js';import * as D from '../js/diehard.js';import {livery,LIVERIES,TEAM,TEAMS,forCar,owns,wearing,coat,weaveOf} from '../js/liveries.js';
import {SHAPES} from '../js/shapes.js';import {DIM} from '../js/dims.js';import {FACTORY} from '../js/dials.js';import {groups,tuned} from '../js/tuner.js';import {worn} from '../js/wheels.js';
let bad=0;const ck=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}},N=COURSES.length,ALL=o=>COURSES.forEach(c=>o[c.id]=2);
ck(CARS.length===18&&FLEET.length===25&&CARS.every((c,i)=>FLEET[i]===c),'the regular cars keep their places');ck(!groups('make').concat(groups('speed')).flatMap(g=>g[1]).some(i=>i>=18),'hidden cars stay out of the garage lists');
for(const c of FLEET){ck(SHAPES[c.id]&&DIM[c.id]&&FACTORY[c.id],c.id,'data');for(const d of['cars','garage','podium'])ck(existsSync(new URL(`../assets/${d}/${c.id}.png`,import.meta.url)),d,c.id)}
// when it is due
const s=fresh();for(const[run,full,want]of[[1,1,0],[2,1,0],[3,0,0],[3,1,1],[4,0,1],[5,1,1],[6,1,2],[18,1,6],[60,1,6]]){s.run=run;s.career={};if(full)ALL(s.career);else for(const c of COURSES.slice(0,N-1))s.career[c.id]=1;ck(D.owed(s)===want,'run',run,full,D.owed(s))}
// a whole life: six different cars, then no more
s.career={};ALL(s.career);const got=[];for(let r=3;r<=30;r++){s.run=r;const L=D.rewards(s);ck(L.length===(r%3===0&&got.length<6?1:0),'run',r,L.length);for(const p of L){D.grant(s,p);got.push(FLEET[p.car].id)}}ck(new Set(got).size===6&&got.length===6,'six cars',got);
{const c={};for(let i=0;i<600;i++){const t=fresh();t.run=3;ALL(t.career);const id=FLEET[D.rewards(t)[0].car].id;c[id]=(c[id]||0)+1}ck(Object.keys(c).length===6&&Object.values(c).every(n=>n>55),'random',c)}
// the livery counts
const t=fresh();t.fin=true;t.run=4;ck(!owns(t,'ae86','diehard',N),'not before');t.kits=['s15_k'];for(const c of FLEET)ck(owns(t,c.id,'diehard',N),c.id);t.wear={ae86:'diehard',s15_k:'plain'};ck(wearing(t,'ae86',N)==='diehard'&&wearing(t,'s15_k',N)==='plain'&&coat('s15_k','')==='aoi','worn');for(let n=1;n<=6;n++)ck(livery('diehard'+n).name===(n>1?'Diehard x'+n:'Diehard'),n);ck(!livery('diehard7')&&!livery('diehard'),'bounds');ck(!CARS.some(c=>forCar(c.id).some(k=>k==='plain'||k==='diehard')),'not for sale');
// the Mk5
const g=fresh();for(const c of CARS.slice(1))g.wins[c.id]=(1<<N)-1;ck(!D.rewards(g).length,'one car short');g.wins.ae86=(1<<N)-1;ck(D.rewards(g)[0]?.kind==='mk5'&&D.rewards(g).length===1,'all gold');D.grant(g,D.rewards(g)[0]);ck(!D.rewards(g).length&&D.mineCar(g,24)&&!D.mineCar(g,18),'granted once');
// saves
t.mk5=true;t.cars=[24,20,19,3];const o=clean(JSON.parse(JSON.stringify(t)));ck(o.mk5&&o.kits[0]==='s15_k'&&o.cars[0]===24&&o.cars[1]===20&&o.cars[2]===7&&o.wear.ae86==='diehard',o.cars,o.kits);t.kits=['nope','s15_k','s15_k'];ck(clean(t).kits.length===1,'odd saves');ck((await unpack(await pack(t,{}))).save.mk5,'code');
for(const id of[...D.KITS,D.MK5]){ck(D.mods(id).length>=6&&!D.mods(id).some(m=>/NaN|undefined/.test(m)),id,D.mods(id));ck(tuned(FLEET.find(c=>c.id===id),D.FULL).power>250,id)}
ck(weaveOf([255,255,255]).every(c=>/^#[0-9a-f]{6}$/.test(c)),'weave');
// big smoke and a colour together
{const w={gear:['big','s:pink'],fit:{ae86:{s:'pink',big:true}}},k=worn(w,'ae86');ck(k.big&&k.s==='pink','big and coloured at once')}
// not a word in anything a player can read beforehand
for(const f of['index.html','README.md'])ck(!/diehard|mk5|tj hunt/i.test(readFileSync(new URL('../'+f,import.meta.url),'utf8')),f,'gives it away');
console.log(bad?bad+' failed':'ok diehard');process.exit(bad?1:0);
