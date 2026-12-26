// Liveries: every car has its own, shared ones fit all, gold needs all fourteen wins in that car, and a save cannot cheat.
import {LIVERIES,forCar,owns,wearing,goldWins,fits} from '../js/liveries.js';import {CARS,COURSES} from '../js/data.js';import {SHAPES} from '../js/shapes.js';import {clean} from '../js/save.js';
let bad=0;const ck=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}},N=COURSES.length,ALL=(1<<N)-1;
for(const c of CARS){const F=forCar(c.id),own=F.filter(k=>LIVERIES[k].only);ck(own.length>=2,c.id,'exclusives');ck(F.length-own.length>=8,c.id,'shared');ck(SHAPES[c.id],c.id,'shape');
  for(const k of F){const L=LIVERIES[k],s=SHAPES[c.id];ck(L.cost>0,k);ck(!own.includes(k)||CARS.filter(q=>fits(k,q.id)).length===1,k,'exclusive');const seen=new Set;
    for(let X=0;X<4500;X+=60)for(let Y=-880;Y<=880;Y+=110)for(const side of[true,false])for(const Z of side?[300,450,600,750]:[900]){const p={X,Y,Z,x:X/4500,y:Y/880,a:Math.abs(Y/880),z:Z/1300,side,top:!side,hood:!side&&X<s.hood,roof:!side&&X>2000&&X<3000,deck:!side&&X>3900,hoodC:s.hood*.6,roofC:2400,deckC:4200,s};const v=L.f(p)|0;ck(v<=L.c.length,k,'colour',v);seen.add(v)}
    ck(seen.size>1,k,'draws nothing');ck(!L.base||!seen.has(0),k,'leaves gaps')}}
const s=clean({v:3,wins:{s15:ALL,ae86:ALL-4},livs:{s15:['spray','rotor','gold','x'],r34:'aurora'},wear:{s15:'gold',ae86:'gold',r34:'aurora'},fin:true});
ck(s.livs.s15.join()==='spray','only real ones',s.livs);ck(wearing(s,'s15',N)==='gold','gold on');ck(wearing(s,'ae86',N)==='','thirteen wins are not enough');ck(goldWins(s.wins.ae86,N)===13);ck(!wearing(s,'r34',N),'not owned');ck(!owns(s,'fd3s','gold',N));ck(s.fin);
ck(JSON.stringify(clean(s))===JSON.stringify(s),'round trip');ck(!clean({v:3,pts:5}).fin);console.log(bad?'':`ok ${Object.keys(LIVERIES).length} liveries`);process.exit(bad?1:0);
