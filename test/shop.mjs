// Shop prices against a career's income: slow cars stay affordable, the top parts of the faster ones have to wait.
import {CARS} from '../js/data.js';import * as U from '../js/tuner.js';let bad=0;const ck=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}};
const DRIFT=[26,10,15,38,7,5,10,9,12,12,31,16,47,29]; // thousands of drift points a tidy run of each stage makes (simulated, TCS balanced)
const got=n=>DRIFT.slice(0,n).reduce((a,v,k)=>a+v*1000+U.prize(k,1),0),P=Object.keys(U.PARTS),seen=[];
for(const c of CARS){const l=U.levelOf(c);if(seen[l])continue;seen[l]=1;const sum=n=>P.reduce((a,p)=>a+U.costOf(c,p,n),0),all=sum(0)+sum(1)+sum(2);let paid=0;while(paid<14&&got(paid)<all)paid++;const full=Math.max(paid,U.gateOf(c,P[0],2));
  console.log(U.LEVELS[l].padEnd(6),`levels cost ${[0,1,2].map(sum).join(' + ')} = ${all}, full after stage ${full}${got(14)<all?' and some extra races':''}`);ck([0,1].every(n=>P.every(p=>U.costOf(c,p,n+1)>U.costOf(c,p,n))),l,'rising');ck(l<2||full>=9,l,'too early',full);ck(l<3||full>=11,l,'too early',full);ck(U.costOf(c,'engine',3)===undefined&&U.gateOf(c,'nitro',0)===U.gateOf(c,'engine',2),l,'ends')}
// the last push: wastegate or turbo kit. It counts only on a car that has everything else, and never turns the order around
const full=U.spread(U.ALL),B=n=>({...full,boost:n});let gain=[];for(const c of CARS){const s=[0,1,2,3].map(n=>U.tuned(c,B(n)));ck([1,2,3].every(n=>s[n].power>s[n-1].power&&s[n].top>s[n-1].top),c.id,'each level should help');gain.push([c.id,s[3].power/s[0].power-1,c.pace]);
  ck(U.tuned(c,{engine:3,boost:3}).power===U.tuned(c,{engine:3}).power,c.id,'no short cut');const q=U.cleanParts(c.id,{engine:3,boost:9,nitro:2,junk:4});ck(!q.nitro&&!q.junk&&(U.kitted(c)||U.blown(c)?!q.boost:q.boost===3),c.id,'checked',q);ck(U.cleanParts(c.id,{...full,boost:3,nitro:1}).boost===3,c.id,'kept')
  ck(!!U.tuned(c,B(1)).kit===U.kitted(c)&&(U.blown(c)||U.tuned(c,B(1)).turbo>0),c.id,'kit');ck(U.gateOf(c,'boost',0)===(U.kitted(c)||U.blown(c)?U.gateOf(c,'nitro',0):0),c.id,'when it opens')}
const G=id=>gain.find(g=>g[0]===id)[1];ck(G('ae86')>.15&&G('viper')<.06&&G('hcat')<.03&&G('r34')<.02,'slow cars gain most',G('ae86'),G('viper'),G('hcat'),G('r34'));const top=Math.max(...CARS.map(c=>U.tuned(c,full).power));ck(CARS.every(c=>U.tuned(c,B(3)).power<top*1.03),'nobody runs away');
console.log(bad?'':'ok shop');process.exit(bad?1:0);
