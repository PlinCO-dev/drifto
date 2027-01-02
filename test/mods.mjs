// Custom cars, liveries and mechanics in the game itself: they join the list, fit the shops, and the standard settings change nothing.
import {spec as dialSpec} from '../js/dials.js';import {FLEET,STOCK,COURSES} from '../js/data.js';import {addCar,dropCar,addLivery,dropLivery,sampleCar,readCar,spot,artId,SKIN} from '../js/mods.js';import {LIVERIES,forCar,fits,owns} from '../js/liveries.js';import {clean,fresh} from '../js/save.js';import {mineCar} from '../js/diehard.js';import {progress} from '../js/progress.js';
import {setMech,plainMech,MECH,M} from '../js/mech.js';import {makeCar,stepCar,makeAI,drive,DT} from '../js/physics.js';import {buildTrack} from '../js/track.js';import {tuned,total,cleanParts} from '../js/tuner.js';
let bad=0;const ck=(n,v,x='')=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',n,v?'':x)};const was=progress(fresh()).of;
for(const c of FLEET.slice(0,18)){const r=readCar(JSON.stringify(sampleCar(c.id)));ck('sample '+c.id,r.car,r.bad)}
const s15=FLEET.find(c=>c.id==='s15'),i=addCar({...readCar(sampleCar('s15')).car,id:'xmine1234',sound:'jza80'});const c=FLEET[i];
ck('after the built-in ones',i===STOCK);ck('same figures as its base',c.power===s15.power&&c.top===s15.top&&c.hl===s15.hl&&c.pace===s15.pace);ck('borrows drawing and engine',artId(c.id)==='s15'&&c.as==='jza80');ck('yours to drive',mineCar(fresh(),i));
ck('its base\'s liveries fit',forCar(c.id).includes('blade')&&!forCar(c.id).includes('pass'));
const o={...fresh(),cars:[i,0,0,0],parts:{xmine1234:{engine:2},xaway1234:{engine:3,bogus:9}},livs:{s15:['spray','xgone1234','nope']}},k=clean(o);ck('the save keeps it, and what is missing today',k.cars[0]===i&&k.parts.xmine1234.engine===2&&k.parts.xaway1234.engine===3&&!k.parts.xaway1234.bogus&&k.livs.s15.join()==='spray,xgone1234',JSON.stringify([k.parts,k.livs]));
{const w=clean({...fresh(),wear:{s15:'xfree1234',ae86:'nope'}}).wear;ck('a free livery stays on after a restart',w.s15==='xfree1234'&&!w.ae86)}ck('the dials of its base',dialSpec('xmine1234','').vmax===dialSpec('s15','').vmax&&dialSpec('s15','').vmax>0);
ck('round trip',JSON.stringify(clean(k))===JSON.stringify(k));
// a livery: corners of the sheet land where the guide says
const ix=new Uint8Array(SKIN*SKIN),L=addLivery({id:'xliv12345',name:'T',cost:0});for(let y=0;y<SKIN;y++)for(let x=0;x<SKIN;x++)ix[y*SKIN+x]=y<128?1:y>=384?2:x<256?3:0;L.paint({pal:[[0,0,0,0],[255,0,0,255],[0,255,0,255],[0,0,255,255]],ix});
const at=(x,y,z,side)=>L.f({x,y,z,side});ck('sides and top',at(.3,-1,.5,true)===1&&at(.3,1,.5,true)===2&&at(.2,0,1,false)===3&&at(.8,0,1,false)===0);ck('nose left on the left side, right on the right',spot({x:0,y:-1,z:.5,side:true})[0]===0&&spot({x:0,y:1,z:.5,side:true})[0]===511);ck('right-hand side up, seen from above',spot({x:.5,y:.99,z:1})[1]<132&&spot({x:.5,y:-.99,z:1})[1]>380);
ck('free to all',fits('xliv12345','ae86')&&owns(fresh(),'ae86','xliv12345',14));ck('progress does not count them',progress(fresh()).of===was);dropLivery('xliv12345');ck('and gone',!LIVERIES.xliv12345);dropLivery('stripe');ck('built-in ones stay',!!LIVERIES.stripe);
dropCar('xmine1234');ck('a removed car leaves the garage, not the list',!mineCar(fresh(),i)&&FLEET[i]);
// mechanics
const T=buildTrack(COURSES[1]),run=()=>{const c=makeCar(s15,T,0,1);c.ai=makeAI(.8,1);for(let i=0;i<120*25;i++)stepCar(c,drive(c.ai,c,T,[c],null,DT),T,DT,[]);return c};
setMech(plainMech());const a=run();setMech({...plainMech(),power:150,top:120});const f=run();setMech({...plainMech(),power:50,top:70});const w=run();ck('faster and slower',f.s>a.s*1.02&&w.s<a.s*.95,[w.s,a.s,f.s]);setMech(null);ck('back to standard',Object.values(M).every(v=>v===1)&&run().s===a.s);
for(const k in MECH)for(const v of['min','max']){setMech({...plainMech(),[k]:MECH[k][v]});const c=run();if(!Number.isFinite(c.x)||c.s<500)ck(`${k} at its ${v}`,false,c.s)}
process.exit(bad?1:0);
