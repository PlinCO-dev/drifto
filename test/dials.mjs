// Gauges: every car has its own, the shop's fit them all, and a save cannot wear what it does not own.
import {CARS} from '../js/data.js';import {FACTORY,DIALS,SHOP,has,fitted,spec,reads} from '../js/dials.js';import {clean,fresh} from '../js/save.js';
let bad=0;const ck=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}};
for(const c of CARS){const f=FACTORY[c.id];ck(f,c.id,'has a cluster');ck(f.red<=f.rmax&&f.vmax>=120,c.id,'scales');ck((f.unit==='m')===(!!c.us||['ant10','bk'].includes(c.id)),c.id,'units');for(const id of SHOP){const D=spec(c.id,id);ck(D.red===f.red&&D.unit===f.unit&&D.kind,c.id,id,'keeps its redline')}}
ck(new Set(CARS.map(c=>JSON.stringify(FACTORY[c.id]))).size===CARS.length,'all different');
ck(Math.abs(reads(FACTORY.ae86,400,1).v-176)<1&&Math.abs(reads(FACTORY.c6,400,1).v-109.4)<1,'speeds');
const s=clean({...fresh(),dials:['neon','bogus','bar'],dial:{ae86:'neon',s15:'logger',r34:'bar',c6:'constructor',fox:7}});
ck(s.dials.join()==='neon'&&fitted(s,'ae86')==='neon'&&fitted(s,'s15')===''&&fitted(s,'r34')==='bar'&&fitted(s,'c6')===''&&fitted(s,'fox')==='','cleaned',s.dials,s.dial);
ck(clean({v:3,pts:5}).dials.length===0&&has(fresh(),'')&&has(fresh(),'bar')&&!has(fresh(),'hud'),'older saves');ck(JSON.stringify(clean(JSON.parse(JSON.stringify(s))).dial)===JSON.stringify(s.dial),'round trip');
console.log(bad?'':'ok dials');process.exit(bad?1:0);
