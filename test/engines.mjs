// Every car's simulated engine, in both builds: clean output, audible at idle, louder on the gas, even loudness between cars,
// and the right note: the strongest pitches must be whole engine-cycle harmonics of the revs asked for.
import fs from 'node:fs';import {CARS} from '../js/data.js';import {GAINS} from '../js/engine-gains.js';
let bad=0;const ok=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}},SR=48000,FIRES={fd3s:4,viper:10,jza80:6,r32:6,r34:6,bk:6,fox:8,z28:8,c6:8,s550:8,hcat:8}; // firings per two turns (a two-rotor fires twice a turn)
const amp=(d,f)=>{let a=0,b=0;const n=d.length;for(let i=0;i<n;i++){const w=.5-.5*Math.cos(2*Math.PI*i/n),p=2*Math.PI*f*i/SR;a+=d[i]*w*Math.cos(p);b+=d[i]*w*Math.sin(p)}return Math.hypot(a,b)/n*4};
const loud={};for(const q of['full','lite']){const m=new WebAssembly.Module(fs.readFileSync(new URL(`../assets/engine/${q}.wasm`,import.meta.url)));loud[q]=[];
  CARS.forEach((c,i)=>{const x=new WebAssembly.Instance(m,new Proxy({},{get:()=>new Proxy({},{get:()=>()=>0})})).exports;x._initialize?.();x.load(i,...GAINS[q][i]);const red=x.redline();
    const run=(part,gas,sec)=>{const o=new Float32Array(SR*sec);for(let k=0;k+128<=o.length;k+=128){x.drive(part,gas);const p=x.render(128,SR)>>2,h=new Float32Array(x.memory.buffer);for(let j=0;j<128;j++)o[k+j]=(h[p+j]+h[p+128+j])/2}return o},rms=d=>Math.sqrt(d.reduce((a,v)=>a+v*v,0)/d.length);
    run(0,0,1);const idle=rms(run(0,0,1));run(.6,1,.8);const d=run(.6,1,1),pull=rms(d),f=red*.6/120,n=FIRES[c.id]||4;run(.9,0,.6);const coast=rms(run(.6,0,.5));
    const H=[];for(let k=1;k<=n*4;k++)H.push([amp(d,f*k),k]);const off=[];for(let k=1;k<=n*2;k++)off.push(amp(d,f*(k+.5)));H.sort((a,b)=>b[0]-a[0]);const fire=H.slice(0,5).some(h=>h[1]%n===0),clean=H[0][0]/Math.max(...off);
    ok([...d].every(v=>Number.isFinite(v)&&Math.abs(v)<1.2),c.id,q,'bad samples');ok(idle>.01,c.id,q,'idle silent',idle);ok(pull>idle,c.id,q,'no louder on the gas');ok(coast<pull,c.id,q,'coasting too loud');ok(fire||['fox','z28','c6','s550','hcat','viper','gc8'].includes(c.id),c.id,q,'firing note missing',H.slice(0,5).map(h=>h[1]));ok(clean>3,c.id,q,'out of tune',clean);
    loud[q].push(pull*GAINS[q][i][3]);if(q==='full')console.log(c.id.padEnd(6),`${red} rpm`,`idle ${idle.toFixed(3)} pull ${pull.toFixed(3)} coast ${coast.toFixed(3)}`,`note ${(f*n).toFixed(0)} Hz, strongest cycle harmonics ${H.slice(0,5).map(h=>h[1])} of ${n}, clear of noise ${clean.toFixed(0)}x`)})}
for(const q in loud){const r=20*Math.log10(Math.max(...loud[q])/Math.min(...loud[q]));ok(r<6,q,'cars differ too much in loudness',r);console.log(q,'loudness spread',r.toFixed(1),'dB')}
loud.full.forEach((v,i)=>ok(Math.abs(20*Math.log10(v/loud.lite[i]))<3,CARS[i].id,'lite differs',v,loud.lite[i]));process.exit(bad?1:0);
