// The High def art: every car with a reference sheet has all three sets, each file is whole, and the setting is kept but starts off.
import {readFileSync,existsSync} from 'node:fs';import {inflateSync} from 'node:zlib';
globalThis.localStorage??={getItem:()=>null,setItem(){}};
const {FLEET}=await import('../js/data.js'),sv=await import('../js/save.js'),{FINE_CARS}=await import('../js/hd.js'),HAVE=[...FLEET.filter(c=>FINE_CARS.has(c.id)),{id:'a90_c'}];let bad=0,total=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL '+m)}};
for(const[set,n]of[['cars',96],['garage',32],['podium',64]])for(const c of HAVE){const f=new URL(`../assets/hd/${set}/${c.id}.bin`,import.meta.url);if(!existsSync(f)){ok(0,`${set}/${c.id} is missing`);continue}
  const z=readFileSync(f),u=inflateSync(z),b=u.buffer.slice(u.byteOffset,u.byteOffset+u.length),h=new Uint16Array(b,0,10);total+=z.length;ok(h[0]===n,`${set}/${c.id} has ${h[0]} headings, not ${n}`);ok(h[1]>8&&h[1]<=256,`${set}/${c.id} palette ${h[1]}`);ok(h[2]>300&&h[3]>300,`${set}/${c.id} wheel places ${h[2]},${h[3]}`);
  let at=28+h[1]*4+n*8+h[8]*h[9];const q=new Uint16Array(b,28+h[1]*4,n*4);for(let i=0;i<n;i++){ok(q[i*4+2]>40&&q[i*4+3]>40,`${set}/${c.id} heading ${i} is empty`);at+=q[i*4+2]*q[i*4+3]}ok(at===b.byteLength,`${set}/${c.id} is the wrong length`)}
ok(sv.clean({}).hd===false&&sv.clean({hd:true}).hd===true&&sv.clean({hd:'x'}).hd===false,'the setting: off at first, then remembered');
ok(HAVE.length===FINE_CARS.size,'every name in FINE_CARS is a car');
console.log(bad?'':`ok   high def art for ${HAVE.length} cars, ${(total/1048576).toFixed(1)} MB in all`);process.exit(bad?1:0);
