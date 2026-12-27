// Passing: how often rivals change places, and how often both cars are sliding when it happens. TCS on and off.
// tries = pulled out in a bend to go by; you = a rival going by a steady player mid-slide. node test/pass.mjs [js folder]
import path from 'node:path';const dir=path.resolve(process.argv[2]||new URL('../js',import.meta.url).pathname);
const {CARS,COURSES}=await import(dir+'/data.js'),{buildTrack}=await import(dir+'/track.js'),P=await import(dir+'/physics.js'),U=await import(dir+'/tuner.js'),{DT}=P;
const out={};for(const mode of[1,0]){const a=out[mode]={n:0,pass:0,slide:0,you:0,tries:0,bump:0};
  for(const id of['lake','myogi','haruna','momiji','iroha','usui','tsubaki'])for(const k of[0,1]){const i=COURSES.findIndex(c=>c.id===id),T=buildTrack(COURSES[i]),goal=T.loop?T.n*2:T.raceLen,rv=U.rivals(i),pool=CARS.filter(c=>rv.levels.includes(U.levelOf(c)));
    let sp=[0,1,2,3,4].map(q=>U.tuned(pool[(q*3+k)%pool.length],U.rivalParts(rv,q)));sp=P.gridOrder(sp).map(q=>sp[q]);
    const cars=sp.map((s,q)=>{const c=P.makeCar(s,T,q+k,6);c.ai=P.makeAI(rv.skill+.03*(q%3),q+1,rv.agg);return c}),h=P.makeCar(U.tuned(CARS[0],U.spread(rv.parts)),T,k?0:5);h.assist=1;h.tcs=mode;h.help=rv.help;cars.push(h);for(const c of cars)c.door=!mode;
    let t=0;const ev=[],ah=new Map,go=new Map;while(cars.some(c=>c.ai&&!c.done)&&t<150){t+=DT;const L=cars.filter(c=>!c.done);P.catchUp(L,DT);if(!mode)P.pairUp(cars,DT,T);
      for(const c of L){let inp;if(c.ai)inp=P.drive(c.ai,c,T,L,h.done?null:h,DT);else{const q=T.k[T.I(c.i+Math.round(c.spd*.25/T.d))],b=Math.abs(q)>1/900,w=(b?Math.sign(q)*.38:0)-c.lat/T.hw*.45;c.st=(c.st||0)+(w-(c.st||0))*.06;inp={steer:c.st,gas:.88,brake:0,hb:false}}P.stepCar(c,inp,T,DT,[]);if(c.prog>=goal)c.done=t}
      for(let x=0;x<L.length;x++)for(let y=x+1;y<L.length;y++)P.collide(L[x],L[y],ev);
      if(t>8)for(const c of L){if(!c.ai)continue;const g=c.ai.go;if(g&&go.get(c)!==g&&Math.abs(T.k[c.i])>1/900)a.tries++;go.set(c,g);
        for(const o of L)if(o!==c){const d=c.s-o.s,m=ah.get(c)||ah.set(c,new Map).get(c);if(d>45&&m.get(o)===-1){const sl=c.drift&&o.drift;if(o.ai){a.pass++;if(sl)a.slide++}else if(sl)a.you++}if(Math.abs(d)>45)m.set(o,Math.sign(d))}}}
    a.n++;a.bump+=ev.length}
  const f=v=>(v/a.n).toFixed(1);console.log(mode?'TCS on ':'TCS off',`passes between rivals ${f(a.pass)}  mid-slide ${f(a.slide)}  passing you mid-slide ${f(a.you)}  tries in bends ${f(a.tries)}  bumps ${f(a.bump)}   (per race)`)}
if(process.argv[2]===undefined&&(out[1].slide/out[1].n<2.5||out[0].slide/out[0].n<2.5)){console.log('FAIL rivals hardly pass while sliding');process.exit(1)}
