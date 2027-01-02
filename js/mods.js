// Cars and liveries added from the Boss settings (boss.js): what a valid one looks like, and how it joins the built-in ones.
// The server (worker/index.js) uses the same checks. No DOM.
import {CARS,FLEET,STOCK,addSpec,removeSpec,bodyOf} from './data.js';import {LIVERIES} from './liveries.js';
export const MAXCARS=24,MAXLIVS=24,ARTMAX=900000; // bytes in one picture as it is stored
// the pictures a custom car may bring, and the one a livery is made of. Exact sizes: the game cuts them up by them
export const ART={cars:{w:1584,h:1056,name:'race',cells:'12 across, 8 down, 132 × 132 each'},garage:{w:1632,h:864,name:'garage',cells:'8 across, 4 down, 204 × 216 each'},podium:{w:1600,h:896,name:'podium',cells:'8 across, 8 down, 200 × 112 each'}},SKIN=512;
export const LIMITS={power:[200,420,'engine pull. AE86 262, Hellcat 352'],top:[360,520,'top speed. AE86 400, Hellcat 475'],grip:[850,1150,'cornering before it slides. Camaro 905, Evo VI 1070'],slide:[480,680,'grip while sliding, lower is looser. Hellcat 525, Evo VI 640'],steer:[2.5,3.8,'how quickly it turns in. Hellcat 2.8, S2000 3.45'],awd:[0,.8,'0 is rear-wheel drive, 0.8 mostly all-wheel'],mass:[.7,1.5,'weight against other cars in a bump. AE86 0.86'],turbo:[0,1,'0 is no turbo, 1 the loudest. 0 buys a turbo kit in the shop']};
// Text goes straight onto the page in many places, so no markup characters can get in
const TEXT=/^[\p{L}\p{N}\p{M} .,:;'’!?+\-–/()#*%@°]*$/u,clip=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'';
export const idOk=id=>typeof id==='string'&&/^x[a-z0-9]{2,20}$/.test(id);
export const idFor=name=>'x'+(String(name).toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,14)||'mod')+Math.random().toString(36).slice(2,6).padEnd(4,'0');
const word=(o,k,max,bad,need=1)=>{const v=clip(o[k]);if(need&&!v)bad.push(`"${k}" is missing`);else if(v.length>max)bad.push(`"${k}" is too long: ${v.length} characters, ${max} at most`);else if(!TEXT.test(v))bad.push(`"${k}" has a character that is not allowed. Use letters, numbers and simple punctuation`);return v};
const baseIds=()=>CARS.map(c=>c.id).join(', ');
const INFO=['format','version','id','name','make','code','note','base','sound',...Object.keys(LIMITS)];
// {car} or {bad:[what is wrong, in words]}
export function readCar(o){if(typeof o==='string')try{o=JSON.parse(o)}catch(e){return{bad:[`This is not valid JSON: ${e.message}`]}}
  if(!o||typeof o!=='object'||Array.isArray(o))return{bad:['The file must hold one car: { ... }']};const bad=[],c={};
  if(o.format!=='drifto-car')bad.push('"format" must be "drifto-car"');if(o.version!==1)bad.push('"version" must be 1');
  c.name=word(o,'name',22,bad);c.make=word(o,'make',14,bad);c.code=word(o,'code',8,bad).toUpperCase();if(c.code&&!/^[A-Z0-9 /-]+$/.test(c.code))bad.push('"code" may only have letters A to Z, numbers, spaces, - and /');c.note=word(o,'note',120,bad,0);
  const is=v=>CARS.some(k=>k.id===v);if(!is(o.base))bad.push(`"base" must be one of: ${baseIds()}`);c.base=o.base;c.sound=o.sound===undefined?o.base:o.sound;if(!is(c.sound))bad.push('"sound" must be one of the same car ids as "base"');
  for(const[k,[lo,hi]]of Object.entries(LIMITS)){const v=o[k];if(typeof v!=='number'||!Number.isFinite(v))bad.push(`"${k}" must be a number from ${lo} to ${hi}`);else if(v<lo||v>hi)bad.push(`"${k}" is ${v}. It must be from ${lo} to ${hi}`);else c[k]=v}
  for(const k in o)if(!INFO.includes(k))bad.push(`"${String(k).slice(0,20).replace(/[^\w ]/g,'?')}" is not a setting the game knows`);
  if(o.id!==undefined&&!idOk(o.id))bad.push('"id" is made by the game. Leave it out');else if(o.id)c.id=o.id;return bad.length?{bad}:{car:c}}
// a built-in car written in the same form, to start from. Its figures as designed, before the stock-parts cut (data.js)
export function sampleCar(id){const c=CARS.find(c=>c.id===id)||CARS[0];return{format:'drifto-car',version:1,name:('My '+c.name).slice(0,22),make:'Custom',code:c.code.slice(0,8),note:'Built in the Boss settings.',base:c.id,sound:c.id,power:c.full.power,top:c.full.top,grip:c.grip,slide:c.slide,steer:c.steer,awd:c.awd,mass:c.mass,turbo:c.turbo}}
export function readLiv(o){if(!o||typeof o!=='object')return{bad:['No livery']};const bad=[],l={};l.name=word(o,'name',22,bad);l.info=word(o,'info',60,bad,0);
  l.cost=o.cost;if(!Number.isInteger(o.cost)||o.cost<0||o.cost>1e6)bad.push('The price must be a whole number from 0 to 1,000,000');l.only=o.only||'';if(l.only&&!CARS.some(c=>c.id===l.only))bad.push('"only" must be a car id, or empty for every car');
  if(o.id!==undefined&&!idOk(o.id))bad.push('That livery id is not valid');else if(o.id)l.id=o.id;return bad.length?{bad}:{liv:l}}
// A stored picture: a PNG with a palette, eight bits a pixel, not interlaced. What is wrong with it, or ''
export function pngFault(u,w,h){if(!(u?.length>60))return'The picture is empty';if(u.length>ARTMAX)return`The picture is too big: ${Math.ceil(u.length/1000)} kB stored, ${ARTMAX/1000} at most`;if([137,80,78,71,13,10,26,10].some((v,i)=>u[i]!==v))return'The picture is not a PNG';
  const v=new DataView(u.buffer,u.byteOffset,u.byteLength);if(v.getUint32(12)!==0x49484452||v.getUint32(16)!==w||v.getUint32(20)!==h)return`The picture must be ${w} × ${h} pixels`;return u[24]!==8||u[25]!==3||u[28]?'The picture must have a palette':''}
// ---- joining the game ----
export const pics={}; // car id -> {cars, garage, podium}: addresses of its own pictures
export const owned=id=>!!pics[id]; // brings its own drawing
export const artId=id=>owned(id)?id:bodyOf(id); // whose drawing a car wears
export function addCar(c,own){const{base,sound,id,...s}=c;if(own?.cars)pics[id]=own;return addSpec({...s,id,as:sound,custom:true},base)}
export const dropCar=id=>{delete pics[id];removeSpec(id)};
const hex=c=>'#'+[0,1,2].map(i=>(c[i]|0).toString(16).padStart(2,'0')).join('');
// Where a point of the body (liveries.js) is on the livery sheet: left side on top, the car from above in the middle, right side below.
// Both sides as somebody standing there sees them, so writing reads the right way round; the nose is on the left, on the right side it is on the right.
export function spot(p){const x=Math.max(0,Math.min(.9999,p.x)),z=Math.max(0,Math.min(.9999,p.z));if(p.side){const r=(1-z)*128|0;return p.y>0?[(1-x)*511.99|0,384+Math.min(127,r)]:[x*512|0,Math.min(127,r)]}return[x*512|0,128+Math.min(255,Math.max(0,(1-(p.y+1)/2)*256|0))]}
export function addLivery(l){let px=null,look=null;const L={name:l.name,info:l.info||'Added by the boss.',cost:l.cost,only:l.only||undefined,custom:true,tmp:!!l.tmp,c:[],f:p=>{if(!px)return 0;const[x,y]=spot(p);return look[px[y*SKIN+x]]}};
  // picture: {pal:[[r,g,b,a]], ix}. Colours that are mostly see-through let the paint show
  L.paint=({pal,ix})=>{look=new Uint8Array(256);L.c=[];pal.forEach((c,i)=>{if(c[3]>127){L.c.push(hex(c));look[i]=L.c.length}});let n=0;for(const i of ix)if(!look[i])n++;L.base=n<ix.length*.02;px=ix;L.sheet={pal,ix}};
  LIVERIES[l.id]=L;return L}
export const dropLivery=id=>{if(LIVERIES[id]?.custom)delete LIVERIES[id]};
export const customCars=()=>FLEET.slice(STOCK).filter(c=>!c.gone),customLivs=()=>Object.keys(LIVERIES).filter(k=>LIVERIES[k].custom&&!LIVERIES[k].tmp);
