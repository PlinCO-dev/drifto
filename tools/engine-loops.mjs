// Records every car's engine from the simulation (assets/engine/full.wasm) into short loops, assets/engine/loops/<car>.bin, for
// browsers that can't run it live. Run it after tools/engine.mjs. A file: the number of loops, then for each its length in samples
// and its revs as a part of the redline, then the sound itself (24 kHz, one channel, 8-bit mu-law). Off the gas first, then on it.
import fs from 'node:fs';import {CARS} from '../js/data.js';import {GAINS} from '../js/engine-gains.js';
const root=new URL('..',import.meta.url).pathname,dir=root+'assets/engine/loops/',SR=24000,STEPS=7,SEC=.75,FADE=SR*.05|0,mod=new WebAssembly.Module(fs.readFileSync(root+'assets/engine/full.wasm'));
const mu=v=>{const a=Math.log1p(255*Math.min(1,Math.abs(v)))/Math.log(256);return Math.round((v<0?-a:a)*127)+128};
fs.mkdirSync(dir,{recursive:true});let total=0;
CARS.forEach((c,i)=>{const x=new WebAssembly.Instance(mod,new Proxy({},{get:()=>new Proxy({},{get:()=>()=>0})})).exports;x._initialize?.();x.load(i,...GAINS.full[i]);const red=x.redline(),lo=x.idle()/red,hi=.985,out=[];
  const run=(part,gas,n)=>{const o=new Float32Array(n);for(let k=0;k<n;k+=128){x.drive(part,gas);const p=x.render(128,SR)>>2,h=new Float32Array(x.memory.buffer);for(let j=0;j<128&&k+j<n;j++)o[k+j]=(h[p+j]+h[p+128+j])/2}return o};
  for(const gas of[0,1])for(let s=0;s<STEPS;s++){const part=lo*(hi/lo)**(s/(STEPS-1)),cycle=120/(part*red)*SR,n=Math.round(cycle*Math.round(SEC*SR/cycle)); // whole engine cycles, so the loop closes on itself
    run(part,gas,SR);const r=run(part,gas,n+FADE);for(let j=0;j<FADE;j++)r[j]=r[j]*j/FADE+r[n+j]*(1-j/FADE);out.push([n,part,Uint8Array.from(r.subarray(0,n),mu)])}
  const b=Buffer.alloc(4+out.length*8);b.writeUInt32LE(out.length,0);out.forEach(([n,p],k)=>{b.writeUInt32LE(n,4+k*8);b.writeFloatLE(p,8+k*8)});const f=Buffer.concat([b,...out.map(o=>o[2])]);fs.writeFileSync(dir+c.id+'.bin',f);total+=f.length});
console.log(`${CARS.length} cars, ${(total/1e6).toFixed(1)} MB`);
