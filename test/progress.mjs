// The Progress screen: starts at nothing, gives no secrets away, and reaches 100% only when everything is unlocked.
import {FLEET,CARS,COURSES} from '../js/data.js';import {fresh,clean} from '../js/save.js';import {progress} from '../js/progress.js';import * as D from '../js/diehard.js';
import {forCar} from '../js/liveries.js';import {DIALS} from '../js/dials.js';import {ITEMS} from '../js/wheels.js';
let bad=0;const ck=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}},N=COURSES.length,won=FLEET.slice(CARS.length);
const a=progress(fresh()),words=JSON.stringify(a);ck(a.have===0&&a.pct===0,'a new player has nothing',a.have);ck(a.of===a.groups.reduce((n,g)=>n+g.items.length,0),'the tally adds up');
ck(!/diehard|mk5|ebisu/i.test(words)&&!won.some(c=>words.includes(c.name)),'gives it away');ck(!/undefined|NaN/.test(words),'words');
const s=fresh();s.run=10;s.earned=1e9;s.purse=1e9;for(const c of COURSES)s.career[c.id]=1;for(const p of[...D.rewards(s)])D.grant(s,p);
for(const c of FLEET){s.wins[c.id]=(1<<N)-1;s.parts[c.id]={...D.FULL,nitro:3,boost:3};s.livs[c.id]=forCar(c.id)}for(const p of D.rewards(s))D.grant(s,p);for(const c of FLEET)s.parts[c.id]={...D.FULL,nitro:3,boost:3};
s.dials=Object.keys(DIALS).filter(k=>DIALS[k].cost);s.gear=[...ITEMS];const z=progress(clean(JSON.parse(JSON.stringify(s))));ck(z.pct===100&&z.of===a.of,'everything',z.pct,z.of,a.of,z.groups.filter(g=>g.have<g.of).map(g=>g.id+' '+g.items.filter(q=>!q.have).map(q=>q.name)));
s.gear.pop();ck(progress(s).pct===99,'one short is not 100');
console.log(a.groups.map(g=>`${g.name} ${g.of}`).join(', '),'| total',a.of);console.log(bad?bad+' failed':'ok progress');process.exit(bad?1:0);
