// Saved progress: points, upgrades, career, records of choices. Everything read back is checked, so a damaged or edited
// save can never break the game, and a second copy is kept in case the first is lost.
import {CARS,COURSES,PAINTS} from './data.js';
import {PARTS,NITRO,MAX,ALL,total} from './tuner.js';
import {cleanName,nameOk} from './rules.js';
export const KEY='touge-drift-1';const BAK=KEY+'-backup',CODE='DRIFTO1.';
export const fresh=()=>({v:3,mode:'race',course:0,tier:1,rivals:3,stage:0,music:true,sfx:true,talk:true,ghost:true,autoGas:true,tilt:false,tilts:{},full:true,tcs:1,cars:[0,3,7,8],paints:[0,1,2,3],names:['','','',''],group:'make',best:{},pts:0,earned:0,parts:{},career:{},at:0});
const int=(v,lo,hi,d)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,Math.floor(v))):d,obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
export function clean(o){const f=fresh(),s=fresh();o=obj(o);
  for(const k of['music','sfx','talk','ghost','autoGas','tilt','full'])if(typeof o[k]==='boolean')s[k]=o[k];
  if(['race','drift','time'].includes(o.mode))s.mode=o.mode;if(o.group==='speed')s.group='speed';
  s.course=int(o.course,0,COURSES.length-1,f.course);s.tier=int(o.tier,1,3,COURSES[s.course].diff);s.rivals=int(o.rivals,0,5,3);s.stage=int(o.stage,0,COURSES.length-1,0);s.tcs=int(o.tcs,0,2,o.assist===0?0:1);
  for(let i=0;i<4;i++){s.cars[i]=int(o.cars?.[i],0,CARS.length-1,f.cars[i]);s.paints[i]=int(o.paints?.[i],0,PAINTS.length-1,f.paints[i]);const n=cleanName(o.names?.[i]);s.names[i]=n&&nameOk(n)?n:''}
  for(const[k,v]of Object.entries(obj(o.tilts)).slice(0,40)){const n=cleanName(k);if(n&&nameOk(n)&&typeof v==='boolean')s.tilts[n]=v} // tilt steering, by player name
  s.pts=int(o.pts,0,1e9,0);s.at=int(o.at,0,1e14,0);
  for(const c of CARS){const p=obj(obj(o.parts)[c.id]),q={};for(const k in PARTS){const n=int(p[k],0,MAX,0);if(n)q[k]=n}if(total(q)>=ALL){const n=int(p.nitro,0,MAX,0);if(n)q.nitro=n}if(Object.keys(q).length)s.parts[c.id]=q}
  {let was=s.pts;for(const p of Object.values(s.parts))for(const k in p)for(let i=0;i<p[k];i++)was+=(PARTS[k]||NITRO).cost[i];s.earned=int(o.earned,0,1e10,was)} // older saves: what is left plus what was spent
  for(const c of COURSES){const n=int(obj(o.career)[c.id],1,3,0);if(n)s.career[c.id]=n} // best place, top three only
  if(o.v===3)COURSES.forEach((_,i)=>{const t=obj(obj(o.best)[i+':time']).t;if(t>5&&t<6000)s.best[i+':time']={t}});
  return s}
const get=k=>{try{const o=JSON.parse(localStorage.getItem(k));return o&&typeof o==='object'?o:null}catch{return null}};
export const raw=get(KEY)||get(BAK);
export function store(s){s.at=Date.now();const t=JSON.stringify(s);try{localStorage.setItem(KEY,t);localStorage.setItem(BAK,t);return true}catch{return false}}
// ask the browser not to clear the save when it runs short of space
export const keepSafe=()=>navigator.storage?.persist?.().catch(()=>{});
// a save as text, to move it to another phone or browser
export const pack=(s,records)=>CODE+btoa(JSON.stringify({save:s,records}));
export function unpack(t){t=String(t).replace(/\s+/g,'');if(!t.startsWith(CODE))return null;try{const o=JSON.parse(atob(t.slice(CODE.length)));return o&&o.save?{save:clean(o.save),records:obj(o.records)}:null}catch{return null}}
