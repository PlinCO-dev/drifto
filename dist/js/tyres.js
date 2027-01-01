// A sliding tyre on dry tarmac: two loops cut from one real recording (assets/tyres/SOURCES.md), the gritty squeal held at one
// note and the low scrub of the road under it. What the pitch and the loudness do in a slide was measured from a recording of
// professional drift cars: the note drops, rises and dips again, and each squeal surges and then fades before the next.
export const RATE=24000,NOTE=850; // the loops' sample rate, and the note of the squeal, Hz
// seconds into the slide and the note there, Hz; then when each surge peaks, and how high, dB
const PATHS=[
 [[0,1180],[.1,1008],[.25,850],[.5,758],[.9,758],[1.3,812],[1.85,687]],
 [[0,703],[.12,1009],[.5,990],[.9,902],[1.2,816],[1.5,767],[1.8,884],[2.1,1045],[2.55,611]],
 [[0,1414],[.12,1114],[.25,861],[.45,714],[.7,709],[.85,882],[.97,1061],[1.4,998],[1.8,882],[2.2,735],[2.6,861],[3.25,683]],
 [[0,1403],[.06,1050],[.18,660],[.35,824],[.55,876],[1,902],[1.3,735],[1.6,850],[2.25,636]]];
const SURGES=[[[.28,0]],[[.3,0],[1.45,-1]],[[.25,-1],[1.15,0],[2.3,-1.5]],[[.3,0],[1.35,-1]]],DEPTH=11,RISE=.24,FALL=.45;
const at=(P,t)=>{let i=1;while(i<P.length-1&&t>P[i][0])i++;const[a,u]=P[i-1],[b,v]=P[i],x=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*(v/u)**(x*x*(3-2*x))};
const loud=(S,t)=>Math.max(-DEPTH,...S.map(([p,h])=>h-DEPTH*(t<p?Math.min(1,(p-t)/RISE)**1.3:1-Math.exp((p-t)/FALL))));
// One car's tyres. Call it every picture with how hard they slide (0 to 1) and the seconds since the last call. It answers the
// speed and the level of each loop. Every slide takes a path of its own; a long one runs on into another, with a new surge.
export function slider(rnd=Math.random){let k=-1,t=0,rest=9,own=1;const o={rate:1,grit:0,low:0,deep:.8,bite:false};
  const next=()=>{k=k<0?rnd()*PATHS.length|0:(k+1+(rnd()*(PATHS.length-1)|0))%PATHS.length;own=.95+.1*rnd()};
  return(h,dt)=>{o.bite=false;if(h<.03){rest+=dt;o.grit=o.low=0;return o}
    if(rest>.3){next();t=0;o.bite=true}else t+=dt;rest=0;const P=PATHS[k];if(t>P.at(-1)[0]){next();t=.1}
    const v=10**(loud(SURGES[k],t)/20);o.rate=at(PATHS[k],t)*own/NOTE;o.grit=h**1.1*v;o.low=h**.8*v;o.deep=.8+.2*h;return o}}
// the loops are stored a byte a sample, like the engines' (tools/engine-loops.mjs)
const T=Float32Array.from({length:256},(_,i)=>{const a=(i-128)/127;return Math.sign(a)*(256**Math.abs(a)-1)/255});
export const unpack=b=>Float32Array.from(new Uint8Array(b),v=>T[v]);
