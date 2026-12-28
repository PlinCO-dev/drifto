// Career balance: a steady stand-in player races every stage in stock and upgraded cars. Stock cars must be competitive
// early and not later on; a fully upgraded one must be competitive to the end. 
// Balanced traction control, the default. TCS=2 for Aggressive, TCS=0 for Off, where the whole field drives door to door as in the
// game; there the rivals wait for each other and stock cars can still place late on.
// node test/career.mjs [js folder] [stages]
import path from 'node:path';const dir=path.resolve(process.argv[2]||new URL('../js',import.meta.url).pathname);
const {CARS,COURSES}=await import(dir+'/data.js'),{buildTrack}=await import(dir+'/track.js'),P=await import(dir+'/physics.js'),U=await import(dir+'/tuner.js'),{DT}=P;
const{harder}=await import(dir+'/wheels.js').catch(()=>({harder:k=>k})),RUN=+(process.env.RUN||1); // RUN=2: the second time through, where only the fully tuned car has to keep up
const MODE=+(process.env.TCS??1);
const only=process.argv[3]?.split(',').map(Number),list=COURSES.map((c,i)=>i).filter(i=>!only||only.includes(i));
// takes the empty half to go by, turns in on time, pulls the handbrake for the tight ones
const racer=(T,cars)=>{let st=0,L=0;return c=>{const k=T.k[T.I(c.i+Math.round(c.spd*.25/T.d))],b=Math.abs(k)>1/900,f=cars.filter(o=>o!==c&&!o.done&&o.s>c.s-70&&o.s<c.s+240).sort((a,b)=>a.s-b.s)[0],want=f?(f.lat>0?-1:1)*.55*T.hw:0;if(!f||Math.abs(want-L)<60||f.s-c.s>110)L+=(want-L)*.02;const w=(b?Math.sign(k)*.38:0)-(c.lat-L)/T.hw*.45;st+=(w-st)*.06;return{steer:st,gas:1,brake:0,hb:false}}};
export const CASES=[['AE86',0],['S15',2],['Hellcat',17]];let bad=0;
for(const i of list){const T=buildTrack(COURSES[i]),rv=U.rivals(harder(i,RUN)),pool=CARS.filter(c=>rv.levels.includes(U.levelOf(c))),goal=T.loop?T.n*Math.min(2,COURSES[i].laps):T.raceLen,row=[],av={};let bump=0,rail=0,dnf=0,races=0;
  for(const[n,k]of CASES)for(const p of[0,5,10,15]){const cars=(sp=>P.gridOrder(sp).map(q=>sp[q]))(Array.from({length:U.FIELD},(_,q)=>U.tuned(pool[(q*3+k)%pool.length],U.rivalParts(rv,q)))).map((sp,q)=>{const c=P.makeCar(sp,T,q);c.ai=P.makeAI(rv.skill+.03*(q%3),q+1,rv.agg);return c}),hu=P.makeCar(U.tuned(CARS[k],{...U.spread(p),boost:p===15?+(process.env.BOOST||0):0}),T,U.FIELD),h=racer(T,cars),ev=[],ev2=[];cars.push(hu);hu.assist=1;hu.tcs=MODE;for(const c of cars)c.door=!MODE;hu.help=rv.help;let t=0;
    while(cars.some(c=>!c.done)&&t<230){t+=DT;P.catchUp(cars,DT);if(!MODE)P.pairUp(cars,DT,T);for(const c of cars){if(c.done)continue;P.stepCar(c,c.ai?P.drive(c.ai,c,T,cars.filter(o=>!o.done),hu.done?null:hu,DT):h(c),T,DT,ev);if(c.prog>=goal)c.done=t}for(let a=0;a<cars.length;a++)for(let b=a+1;b<cars.length;b++)if(!cars[a].done&&!cars[b].done)P.collide(cars[a],cars[b],ev2)}
    const place=1+cars.filter(c=>c!==hu&&c.done&&(!hu.done||c.done<hu.done)).length;row.push(place);(av[p]??=[]).push(place);races++;dnf+=cars.filter(c=>!c.done).length;bump+=ev2.filter(e=>e.c===hu||e.o===hu).length;rail+=ev.filter(e=>e.t==='hit').length/cars.length}
  const m=p=>av[p].reduce((a,b)=>a+b)/av[p].length;
  console.log(`${String(i+1).padStart(2)} ${COURSES[i].id.padEnd(7)} rivals tuned ${String(rv.parts).padStart(2)}/15 | place by upgrades 0/5/10/15: ${CASES.map(([n],q)=>n+' '+row.slice(q*4,q*4+4).join(' ')).join('  ')} | avg ${[0,5,10,15].map(p=>m(p).toFixed(1)).join(' ')} | bumps with you ${(bump/races).toFixed(1)}  rail hits/car ${(rail/races).toFixed(1)}  dnf ${dnf}`);
  if(dnf||m(15)>3.4||RUN<2&&(i<2&&m(0)>3.4||i>=7&&Math.min(...av[0])<=3)){bad++;console.log('   ^ out of balance')}}
if(bad){console.log('FAIL: '+bad+' stages out of balance');process.exit(1)}
