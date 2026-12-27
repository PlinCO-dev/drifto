// The first 12 seconds of a race: five rivals and a steady stand-in player from the back of the grid, with traction control on and off.
// packed = cars within a car length and a bit of another one, once under way; blocked = how much slower the player gets away than alone.
// node test/start.mjs [js folder]
import path from 'node:path';const dir=path.resolve(process.argv[2]||new URL('../js',import.meta.url).pathname);
const {CARS,COURSES}=await import(dir+'/data.js'),{buildTrack}=await import(dir+'/track.js'),P=await import(dir+'/physics.js'),U=await import(dir+'/tuner.js'),{DT}=P;
const racer=(T,cars)=>{let st=0,L=null;return c=>{L??=c.lat;const k=T.k[T.I(c.i+Math.round(c.spd*.25/T.d))],b=Math.abs(k)>1/900,f=cars.filter(o=>o!==c&&o.s>c.s-70&&o.s<c.s+240).sort((a,b)=>a.s-b.s)[0],want=f?(f.lat>0?-1:1)*.55*T.hw:0;if(!f||Math.abs(want-L)<60||f.s-c.s>110)L+=(want-L)*.02;const w=(b?Math.sign(k)*.38:0)-(c.lat-L)/T.hw*.45;st+=(w-st)*.06;return{steer:st,gas:1,brake:0,hb:false}}};
const all={};for(const mode of[1,0]){const a=all[mode]={bump:0,mine:0,pack:0,n:0,spread:0,slow:0,rail:0,runs:0};
  for(const i of[0,2,5,8,10,13]){const T=buildTrack(COURSES[i]),rv=U.rivals(i),pool=CARS.filter(c=>rv.levels.includes(U.levelOf(c)));
    for(const k of[0,2]){const run=field=>{const n=field+1,cars=(sp=>(P.gridOrder?P.gridOrder(sp):sp.map((_,q)=>q)).map(q=>sp[q]))(Array.from({length:field},(_,q)=>U.tuned(pool[(q*3+k)%pool.length],U.rivalParts(rv,q)))).map((sp,q)=>{const c=P.makeCar(sp,T,q,n);c.ai=P.makeAI(rv.skill+.03*(q%3),q+1,rv.agg);return c}),hu=P.makeCar(U.tuned(CARS[k],U.spread(i)),T,5,6),h=racer(T,cars),ev=[],ev2=[];cars.push(hu);hu.assist=1;hu.tcs=mode;hu.help=rv.help;for(const c of cars)c.door=!mode;const s0=hu.prog;let t=0,pack=0,n2=0;
      while(t<12){t+=DT;P.catchUp(cars,DT);if(!mode)P.pairUp(cars,DT,T);for(const c of cars)P.stepCar(c,c.ai?P.drive(c.ai,c,T,cars,hu,DT):h(c),T,DT,ev);for(let x=0;x<n;x++)for(let y=x+1;y<n;y++)P.collide(cars[x],cars[y],ev2);
        if(t>2.5)for(const c of cars){n2++;if(cars.some(o=>o!==c&&Math.hypot(o.x-c.x,o.y-c.y)<105))pack++}}
      const S=cars.map(c=>c.prog*T.d);return{go:(hu.prog-s0)*T.d,bump:ev2.length,mine:ev2.filter(e=>e.c===hu||e.o===hu).length,pack:pack/n2,spread:Math.max(...S)-Math.min(...S),rail:ev.filter(e=>e.t==='hit').length}};
      const r=run(5),solo=run(0);a.runs++;a.bump+=r.bump;a.mine+=r.mine;a.pack+=r.pack;a.spread+=r.spread;a.rail+=r.rail;a.slow+=1-r.go/solo.go}}
  for(const q in a)if(q!=='runs')a[q]/=a.runs;console.log(mode?'TCS on ':'TCS off',`bumps ${a.bump.toFixed(1)} (${a.mine.toFixed(1)} with you)  packed ${(a.pack*100).toFixed(0)}%  first to last after 12 s ${a.spread.toFixed(0)}px  blocked ${(a.slow*100).toFixed(1)}%  rails ${a.rail.toFixed(1)}`)}
if(process.argv[2]===undefined&&(all[1].bump>3||all[1].pack>.3||all[0].bump>5)){console.log('FAIL the field bunches up at the start');process.exit(1)}
