// Tuning, speed levels, and how strong the rivals are on each course level. No DOM.
import {CARS} from './data.js';
const rate=c=>(c.power-262)/180+(c.top-400)/150; // 0 the slowest stock car, 1 the fastest
export const LEVELS=['Street','Sport','Super','Hyper'];
export const levelOf=c=>{const r=rate(c);return r<.25?0:r<.47?1:r<.72?2:3};
export const MAKES=[...new Set(CARS.map(c=>c.make))];
// The garage steps through cars in this order; each group is [title, car indexes].
export function groups(by){const all=CARS.map((_,i)=>i);return by==='speed'?LEVELS.map((n,l)=>[n,all.filter(i=>levelOf(CARS[i])===l).sort((a,b)=>rate(CARS[a])-rate(CARS[b]))]):MAKES.map(m=>[m,all.filter(i=>CARS[i].make===m)])}
export const MAX=3;
export const PARTS={
 engine:{name:'Engine',jp:'エンジン',info:'Cams, turbo and mapping. More power out of every bend.',fx:'+4% power',cost:[5000,12000,26000]},
 gear:{name:'Gearbox',jp:'ギア',info:'Longer ratios for a higher top speed.',fx:'+2.5% top speed',cost:[4000,10000,22000]},
 tyres:{name:'Tyres',jp:'タイヤ',info:'Stickier rubber. Carries more speed through a slide.',fx:'+3% grip',cost:[4000,10000,22000]},
 angle:{name:'Angle kit',jp:'切れ角',info:'More steering lock. Bigger slides, most of all on the handbrake.',fx:'+3° slide angle',cost:[3000,8000,18000]},
 weight:{name:'Weight',jp:'軽量化',info:'Stripped cabin, carbon panels. Quicker to pick up and turn in.',fx:'-3% weight',cost:[4000,10000,22000]},
};
const lv=(o,k)=>Math.max(0,Math.min(MAX,o?.[k]|0));
// A car with its upgrades fitted. Returns the stock car itself when nothing is.
export function tuned(c,o){const e=lv(o,'engine'),g=lv(o,'gear'),t=lv(o,'tyres'),a=lv(o,'angle'),w=lv(o,'weight');if(!(e+g+t+a+w))return c;
  return{...c,power:c.power*(1+.04*e)*(1+.015*w),top:c.top*(1+.025*g),grip:c.grip*(1+.03*t),slide:c.slide*(1+.03*t),steer:c.steer*(1+.02*w),mass:c.mass*(1-.03*w),angle:.052*a}}
export const allParts=n=>Object.fromEntries(Object.keys(PARTS).map(k=>[k,n]));
// Rivals by course level (1 easy .. 3 hard): how hard they drive, which speed levels they bring, how far they are tuned.
export const RIVALS=[,{skill:.25,levels:[0],parts:0,text:'Rivals: relaxed, in stock Street cars'},{skill:.75,levels:[1,2],parts:1,text:'Rivals: quick, in lightly tuned Sport and Super cars'},{skill:1,levels:[2,3],parts:2,text:'Rivals: expert, in well tuned Super and Hyper cars'}];
