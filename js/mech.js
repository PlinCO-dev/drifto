// The dials of the game's mechanics, as shares of the standard setting: 1 is how the game was tuned. Set from the Boss settings (boss.js),
// either for everybody, through the server, or as a trial on one device. No DOM.
// Steps of 5%: min and max in percent. Kept to what the courses, the rivals and the server's check on finishing times can take.
export const MECH={
 power:{name:'Engine power',info:'How hard every car pulls.',min:50,max:150},
 top:{name:'Top speed',info:'The speed every car runs out of pull at.',min:70,max:120},
 grip:{name:'Grip',info:'How fast a car corners before it lets go. Lower slides sooner.',min:70,max:130},
 slide:{name:'Slide grip',info:'Grip while sideways. Lower means wider, longer slides.',min:70,max:130},
 kick:{name:'Handbrake angle',info:'How far the handbrake throws the tail out.',min:0,max:200},
 brake:{name:'Brakes',info:'How hard the brake pedal slows the car.',min:50,max:200},
 nitro:{name:'Nitrous strength',info:'Extra power and speed during a shot.',min:0,max:200},
 refill:{name:'Nitrous refill',info:'How fast sliding refills the bottle.',min:0,max:500},
 catchup:{name:'Catch-up help',info:'The boost for anybody far behind. 0 turns it off.',min:0,max:300},
 rivals:{name:'Rival skill',info:'How well the computer drivers drive, in career and quick races.',min:50,max:130},
 money:{name:'Money earned',info:'Drift points and prize money paid out after a race. Scores on the leaderboards stay as driven.',min:0,max:500},
};
export const plainMech=()=>Object.fromEntries(Object.keys(MECH).map(k=>[k,100]));
// percentages from outside, checked: unknown names are dropped, everything else is rounded and kept in range
export function cleanMech(o){const r=plainMech();if(o&&typeof o==='object')for(const k in MECH){const v=o[k];if(typeof v==='number'&&Number.isFinite(v))r[k]=Math.max(MECH[k].min,Math.min(MECH[k].max,Math.round(v/5)*5))}return r}
export const isPlain=o=>Object.keys(MECH).every(k=>(o?.[k]??100)===100);
// how much faster than standard the quickest car can get, for the server's check on finishing times (trace.js)
export const quicker=o=>Math.max(1,o.top/100)*Math.max(1,(1+.16*o.nitro/100)/1.16);
// what the game runs on right now
export const M=Object.fromEntries(Object.keys(MECH).map(k=>[k,1]));
export function setMech(o){const c=cleanMech(o);for(const k in MECH)M[k]=c[k]/100}
