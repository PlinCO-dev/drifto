// Tuning, speed levels, and how strong the rivals are on each course level. No DOM.
import {CARS} from './data.js';
const rate=c=>c.pace; // 0 the slowest car, 1 the fastest
export const LEVELS=['Street','Sport','Super','Hyper'];
export const levelOf=c=>{const r=rate(c);return r<.25?0:r<.47?1:r<.72?2:3};
export const MAKES=[...new Set(CARS.map(c=>c.make))];
// The garage steps through cars in this order; each group is [title, car indexes].
export function groups(by){const all=CARS.map((_,i)=>i);return by==='speed'?LEVELS.map((n,l)=>[n,all.filter(i=>levelOf(CARS[i])===l).sort((a,b)=>rate(CARS[a])-rate(CARS[b]))]):MAKES.map(m=>[m,all.filter(i=>CARS[i].make===m)])}
export const MAX=3,ALL=15; // levels per part, and in total
// Slower cars have more to gain, so any car can be built into a contender.
const slow=c=>Math.max(0,Math.min(1,1-rate(c))),back=(c,k,g)=>(c.full[k]/c[k]*(1+3*g)-1)/3,ENG=c=>back(c,'power',.04+.03*slow(c)),TOP=c=>back(c,'top',.025+.02*slow(c));
export const PARTS={
 engine:{name:'Engine',jp:'エンジン',info:'Cams, turbo and mapping. More power out of every bend.',fx:c=>'+'+(100*ENG(c)).toFixed(1)+'% power',cost:[5000,12000,26000]},
 gear:{name:'Gearbox',jp:'ギア',info:'Longer ratios for a higher top speed.',fx:c=>'+'+(100*TOP(c)).toFixed(1)+'% top speed',cost:[4000,10000,22000]},
 tyres:{name:'Tyres',jp:'タイヤ',info:'Stickier rubber. Carries more speed through a slide.',fx:()=>'+3% grip',cost:[4000,10000,22000]},
 angle:{name:'Angle kit',jp:'切れ角',info:'More steering lock. Bigger slides, most of all on the handbrake.',fx:()=>'+3° slide angle',cost:[3000,8000,18000]},
 weight:{name:'Weight',jp:'軽量化',info:'Stripped cabin, carbon panels. Quicker to pick up and turn in.',fx:()=>'-3% weight',cost:[4000,10000,22000]},
};
// The last upgrade: only for a car with every other part at the top level.
export const NITRO={name:'Nitrous',jp:'ニトロ',info:'A burst of boost on a button. Fire it into the inside of a bend to hop the rail and cut the corner. Sliding refills it.',cost:[30000,45000,60000]};
export const UPGRADES={...PARTS,nitro:NITRO};
// Faster cars cost more to tune, most of all at the top levels, and their best parts only go on sale as the career moves on.
// Price factor for part levels 1, 2, 3, and the career stages that must be cleared first; one row per speed level.
const DEAR=[[1,1,1],[1.1,1.3,1.5],[1.3,1.6,2.2],[1.5,2.2,3]],GATE=[[0,0,0],[0,0,6],[0,5,9],[0,7,11]],NOSX=[1,1.25,1.6,2];
export const costOf=(c,id,n)=>{const l=levelOf(c);return n>=MAX?undefined:Math.round(UPGRADES[id].cost[n]*(id==='nitro'?NOSX[l]:DEAR[l][n])/500)*500};
export const gateOf=(c,id,n)=>n>=MAX?0:GATE[levelOf(c)][id==='nitro'?2:n];
const lv=(o,k)=>Math.max(0,Math.min(MAX,o?.[k]|0));
// A car with its upgrades fitted. Returns the stock car itself when nothing is.
export function tuned(c,o){const e=lv(o,'engine'),g=lv(o,'gear'),t=lv(o,'tyres'),a=lv(o,'angle'),w=lv(o,'weight');if(!(e+g+t+a+w))return c;
  return{...c,power:c.power*(1+ENG(c)*e)*(1+.015*w),top:c.top*(1+TOP(c)*g),grip:c.grip*(1+.03*t),slide:c.slide*(1+.03*t),steer:c.steer*(1+.02*w),mass:c.mass*(1-.03*w),angle:.052*a,nitro:total(o)>=ALL?lv(o,'nitro'):0}}
// n upgrade levels spread evenly over the parts
export const spread=n=>{const k=Object.keys(PARTS),o={};n=Math.max(0,Math.min(ALL,Math.round(n)));for(let i=0;i<n;i++){const p=k[i%k.length];o[p]=(o[p]||0)+1}return o};
export const total=o=>Object.keys(PARTS).reduce((a,k)=>a+lv(o,k),0);
// Rivals for each course, 0 the first .. 13 the last: every step they drive harder, race rougher and bring faster, better
// tuned cars. help: how much of the catch-up boost a player still gets.
export function rivals(k){const x=k/13;return{skill:.2+.75*x,agg:Math.min(1,x*1.15),parts:k>=12?10:Math.min(11,Math.round(12*Math.max(0,(k-2)/10))),levels:k<4?[0]:k<6?[0,1]:k<8?[1,2]:k<10?[2]:k<13?[2,3]:[1,2,3],help:1-.8*x}}
export const rivalText=r=>`Rivals: ${r.levels.map(l=>LEVELS[l]).join(' and ').replace(' and ',r.levels.length>2?', ':' and ')} cars, ${r.parts?`tuned ${r.parts}/${ALL}`:'stock'}, ${r.agg<.3?'polite':r.agg<.65?'pushy':'rough'}`;
// rival q of a field: the quickest first, the rest a little behind
export const rivalParts=(r,q)=>spread(r.parts?r.parts+1-q:0);
// ---- unlocking: in career mode the faster groups open as the player's lifetime drift points add up ----
export const UNLOCK=[0,60000,180000,400000];
export const openLevel=n=>UNLOCK.filter(v=>n>=v).length-1;
// ---- career: the courses in order, top three to move on ----
export const PASS_PLACE=3,FIELD=5;
export const prize=(k,place)=>place<=3?Math.round((3000+1500*k)*[1,.6,.4][place-1]/100)*100:0;
