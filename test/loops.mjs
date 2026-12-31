// The recorded engines: every car has a whole file, loops that close without a click, revs from idle to the redline, and the same
// loudness as the simulation they were recorded from.
import fs from 'node:fs';import {CARS} from '../js/data.js';import {GAINS} from '../js/engine-gains.js';
let bad=0;const ok=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}},m=new WebAssembly.Module(fs.readFileSync(new URL('../assets/engine/full.wasm',import.meta.url))),rms=d=>Math.sqrt(d.reduce((a,v)=>a+v*v,0)/d.length);
CARS.forEach((c,i)=>{const f=new URL(`../assets/engine/loops/${c.id}.bin`,import.meta.url);if(!fs.existsSync(f))return ok(0,c.id,'no recording');const b=fs.readFileSync(f),N=b.readUInt32LE(0),L=[];let at=4+N*8;
  for(let k=0;k<N;k++){const n=b.readUInt32LE(4+k*8);L.push({part:b.readFloatLE(8+k*8),d:Float32Array.from(b.subarray(at,at+n),u=>{const a=(u-128)/127;return Math.sign(a)*(256**Math.abs(a)-1)/255})});at+=n}ok(at===b.length&&N===14,c.id,'wrong length');
  const x=new WebAssembly.Instance(m,new Proxy({},{get:()=>new Proxy({},{get:()=>()=>0})})).exports;x._initialize?.();x.load(i,...GAINS.full[i]);ok(L[0].part<.2&&L[6].part>.95,c.id,'revs covered',L[0].part,L[6].part);
  L.forEach(({part,d},k)=>{let step=0;for(let j=1;j<d.length;j++)step=Math.max(step,Math.abs(d[j]-d[j-1]));ok(Math.abs(d[0]-d[d.length-1])<=step,c.id,k,'clicks where it closes');
    if(k===3||k===10){const o=new Float32Array(24000);for(let r=0;r<2;r++)for(let j=0;j<24000;j+=128){x.drive(part,k>6?1:0);const p=x.render(128,24000)>>2,h=new Float32Array(x.memory.buffer);for(let q=0;q<128&&j+q<24000;q++)o[j+q]=(h[p+q]+h[p+128+q])/2}const g=20*Math.log10(rms(d)/rms(o));ok(Math.abs(g)<2,c.id,k,'loudness is off by',g.toFixed(1),'dB')}})});
if(!bad)console.log('ok   recorded engines');process.exit(bad?1:0);
