// Nitrous: only for a fully built car, saves time, and every corner hop lands on the road further along.
const {CARS,COURSES}=await import('../js/data.js'),{buildTrack,locate,lateral}=await import('../js/track.js'),P=await import('../js/physics.js'),U=await import('../js/tuner.js');
let bad=0;const ok=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}};
ok(!U.tuned(CARS[0],{engine:3,nitro:3}).nitro,'nitro without the other parts');const full=U.spread(15);
const run=(T,goal,nitro)=>{const c=P.makeCar(U.tuned(CARS[2],{...full,nitro}),T,0),ev=[];c.assist=1;let st=0,t=0,jumps=0,cut=0,from=0,maxL=0;
  while(c.prog<goal&&t<240){t+=P.DT;const k=T.k[T.I(c.i+Math.round(c.spd*.25/T.d))],b=Math.abs(k)>1/900,sd=Math.sign(k),deep=nitro&&c.nos>=1&&Math.abs(k)>1/600||c.nt>0,L=deep&&b?sd*T.hw*.6:0;
    const w=(b?sd*.38:0)-(c.lat-L)/T.hw*.45;st+=(w-st)*.06;const was=c.air,p0=c.prog;P.stepCar(c,{steer:c.nt&&c.spot?Math.sign(c.lat)*.5:st,gas:1,brake:0,hb:false,nos:!!nitro&&!!c.spot&&!(jumps&&t-from<3)},T,P.DT,ev);
    if(c.air&&!was){jumps++;from=t;cut+=c.air.q.m*T.d-c.air.q.L;maxL=Math.max(maxL,c.air.q.L);c.p0=p0;c.m0=c.air.q.m}
    if(was&&!c.air){let bi=0,bd=1e9;for(let i=0;i<T.n;i++){const d=(T.x[i]-c.x)**2+(T.y[i]-c.y)**2;if(d<bd){bd=d;bi=i}}ok(Math.abs(lateral(T,c.x,c.y,bi))<T.hw,T.c.id,'landed off the road');ok(Math.abs(c.prog-c.p0-c.m0)<=2,T.c.id,'progress jumped',c.prog-c.p0,c.m0);ok(c.h===0,'height')}
    ok(Number.isFinite(c.x+c.y+c.vx),'nan')}
  return{t,jumps,cut}};
let saved=0;for(const C of COURSES){const T=buildTrack(C),goal=T.loop?T.n*2:T.raceLen,a=run(T,goal,0),b=run(T,goal,3);saved+=a.t-b.t;ok(b.t<a.t+.5,C.id,'nitrous was slower');ok(b.t<240,C.id,'did not finish');console.log(C.id.padEnd(8),`without ${a.t.toFixed(1)}s  with ${b.t.toFixed(1)}s  hops ${b.jumps}  road skipped ${b.cut|0}px`)}
console.log('average saved',(saved/COURSES.length).toFixed(1)+'s');if(bad)process.exit(1)
