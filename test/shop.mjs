// Shop prices against a career's income: slow cars stay affordable, the top parts of the faster ones have to wait.
import {CARS} from '../js/data.js';import * as U from '../js/tuner.js';let bad=0;const ck=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}};
const DRIFT=[26,10,15,38,7,5,10,9,12,12,31,16,47,29]; // thousands of drift points a tidy run of each stage makes (simulated, TCS balanced)
const got=n=>DRIFT.slice(0,n).reduce((a,v,k)=>a+v*1000+U.prize(k,1),0),P=Object.keys(U.PARTS),seen=[];
for(const c of CARS){const l=U.levelOf(c);if(seen[l])continue;seen[l]=1;const sum=n=>P.reduce((a,p)=>a+U.costOf(c,p,n),0),all=sum(0)+sum(1)+sum(2);let paid=0;while(paid<14&&got(paid)<all)paid++;const full=Math.max(paid,U.gateOf(c,P[0],2));
  console.log(U.LEVELS[l].padEnd(6),`levels cost ${[0,1,2].map(sum).join(' + ')} = ${all}, full after stage ${full}${got(14)<all?' and some extra races':''}`);ck([0,1].every(n=>P.every(p=>U.costOf(c,p,n+1)>U.costOf(c,p,n))),l,'rising');ck(l<2||full>=9,l,'too early',full);ck(l<3||full>=11,l,'too early',full);ck(U.costOf(c,'engine',3)===undefined&&U.gateOf(c,'nitro',0)===U.gateOf(c,'engine',2),l,'ends')}
process.exit(bad?1:0);
