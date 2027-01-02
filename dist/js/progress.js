// Everything there is to unlock, item by item, and how much of it this player has. The Progress screen shows it. No DOM.
// Cars that have to be won, and what belongs to them, stay '???' until they are (diehard.js): the count is given, the way to them is not.
import {CARS,FLEET as EVERY,STOCK,COURSES} from './data.js';import {KITS,MK5,mineCar,edgeOf,nextAt,runsDone} from './diehard.js';
import {LIVERIES,isGold,goldWins} from './liveries.js';import {DIALS} from './dials.js';import {ITEMS,item,mine} from './wheels.js';
import {LEVELS,UNLOCK,levelOf,openLevel,PARTS,UPGRADES,MAX} from './tuner.js';
const FLEET=EVERY.slice(0,STOCK); // what the boss adds does not count
const N=COURSES.length,HID='???',pt=n=>n.toLocaleString('en'),PLACE=[,'1st','2nd','3rd'],named=c=>`${c.code} ${c.name}`;
const FITTED=Object.keys({...PARTS,...UPGRADES}),levels=o=>FITTED.reduce((a,k)=>a+(o?.[k]||0),0),FULLY=FITTED.length*MAX;
// groups of {id, name, info, items:[{name, note, have}]}
export function groupsOf(save){
  const wonCars=[...KITS,MK5].map(id=>FLEET.findIndex(c=>c.id===id)),known=i=>mineCar(save,i),car=(f,i)=>known(i)?f(FLEET[i]):{name:HID,note:'',have:false},next=save.kits.length?nextAt(save):0;
  const design=id=>({name:LIVERIES[id].name,note:LIVERIES[id].only?`Only for the ${FLEET.find(c=>c.id===LIVERIES[id].only).code}`:'For every car',have:Object.values(save.livs).some(L=>L.includes(id))});
  return[
   {id:'stage',name:'Career stages',info:'Finish in the top three to clear a stage.',items:COURSES.map((c,i)=>{const p=save.career[c.id]||save.last[c.id];return{name:c.name,note:p?PLACE[p]:'',have:!!p||save.run>1}})},
   {id:'car',name:'Career cars',info:'Faster cars open in career as you earn drift points.',items:CARS.filter(c=>levelOf(c)).sort((a,b)=>levelOf(a)-levelOf(b)).map(c=>({name:named(c),note:`${LEVELS[levelOf(c)]}, ${pt(UNLOCK[levelOf(c)])} points`,have:levelOf(c)<=openLevel(save.earned)}))},
   {id:'won',name:'Secret cars',info:next?`The next one comes with career finish ${next}. You have ${runsDone(save)}.`:'Cars no money can buy.',items:wonCars.map(i=>car(c=>({name:named(c),note:`${edgeOf(save,c.id)}% faster than any car on sale`,have:true}),i))},
   {id:'gold',name:'Golden cars',info:`Win all ${N} career stages in a car to turn it gold.`,items:FLEET.map((_,i)=>car(c=>({name:named(c),note:`${goldWins(save.wins[c.id],N)} of ${N} won`,have:isGold(save,c.id,N)}),i))},
   {id:'tune',name:'Fully upgraded cars',info:'Every part in the tuner shop, at the top level.',items:FLEET.map((_,i)=>car(c=>{const n=levels(save.parts[c.id]);return{name:named(c),note:`${n} of ${FULLY} upgrades`,have:n>=FULLY}},i))},
   {id:'liv',name:'Liveries',info:'Counts once you own the design on any car.',items:[...Object.keys(LIVERIES).filter(k=>!LIVERIES[k].kit&&!LIVERIES[k].custom&&k!=='gold').map(design),{name:save.kits.length?'Diehard':HID,note:save.kits.length?'For every car':'',have:save.kits.length>0}]},
   {id:'dial',name:'Gauges',info:'Bought once, they fit every car.',items:Object.values(DIALS).map((v,i)=>[v,Object.keys(DIALS)[i]]).filter(([v])=>v.cost).map(([v,k])=>({name:v.name,note:`${pt(v.cost)} points`,have:save.dials.includes(k)}))},
   {id:'wheel',name:'Wheels and smoke',info:'On sale from the second career run.',items:ITEMS.map(k=>({name:item(k).name,note:`${pt(item(k).cost)} points`,have:mine(save,k)}))},
  ].map(g=>({...g,have:g.items.filter(q=>q.have).length,of:g.items.length}))}
// the whole of it as {have, of, pct, groups}. 100 only shows when nothing is missing.
export function progress(save){const groups=groupsOf(save),have=groups.reduce((a,g)=>a+g.have,0),of=groups.reduce((a,g)=>a+g.of,0);return{have,of,pct:Math.floor(100*have/of),groups}}
