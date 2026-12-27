// Side by side: how a five-car rival field and a steady player drift through the bends, with traction control on and off.
// side = sliding with another car staggered or level beside it, in another lane; line = straight behind one; clear = free road between
// neighbours, sideways; leader = how much slower the best rival is than the same car alone. node test/side.mjs [js folder]
import path from 'node:path';const dir=path.resolve(process.argv[2]||new URL('../js',import.meta.url).pathname);
const {CARS,COURSES}=await import(dir+'/data.js'),{buildTrack}=await import(dir+'/track.js'),P=await import(dir+'/physics.js'),U=await import(dir+'/tuner.js'),{DT}=P;
const list=(process.env.ONLY||'lake,myogi,haruna,momiji,iroha,usui,tsubaki').split(','),out={};
for(const mode of[1,0]){const a=out[mode]={n:0,side:0,line:0,clr:[],along:[],bump:0,runs:0,cost:0,rail:0};
  for(const id of list){const i=COURSES.findIndex(c=>c.id===id),T=buildTrack(COURSES[i]),goal=T.loop?T.n:T.raceLen,rv=U.rivals(i),pool=CARS.filter(c=>rv.levels.includes(U.levelOf(c)));
    const mk=q=>{const c=P.makeCar(U.tuned(pool[(q*3+1)%pool.length],U.rivalParts(rv,q)),T,q,6);c.ai=P.makeAI(rv.skill+.03*(q%3),q+1,rv.agg);c.door=!mode;return c};
    const race=(cars,h)=>{let t=0;const ev=[],ev2=[];while(cars.some(c=>c.ai&&!c.done)&&t<200){t+=DT;const L=cars.filter(c=>!c.done);P.catchUp(L,DT);if(!mode)P.pairUp(cars,DT,T);for(const c of L){let inp;if(c.ai)inp=P.drive(c.ai,c,T,L,h&&!h.done?h:null,DT);else{const k=T.k[T.I(c.i+Math.round(c.spd*.25/T.d))],b=Math.abs(k)>1/900,w=(b?Math.sign(k)*.38:0)-c.lat/T.hw*.45;c.st=(c.st||0)+(w-(c.st||0))*.06;inp={steer:c.st,gas:.88,brake:0,hb:false}}P.stepCar(c,inp,T,DT,ev);if(c.prog>=goal)c.done=t}
        for(let x=0;x<L.length;x++)for(let y=x+1;y<L.length;y++)P.collide(L[x],L[y],ev2);
        if(L.length>2&&t>10)for(const c of L){if(!c.ai||Math.abs(T.k[c.i])<1/900)continue;a.n++;if(!c.drift)continue;let b=null,bd=125;for(const o of L){const g=Math.abs(o.s-c.s);if(o!==c&&o.drift&&o.slip*c.slip>0&&g<bd){bd=g;b=o}}if(!b)continue;const w=Math.abs(b.lat-c.lat);if(w>38){a.side++;a.clr.push(w);a.along.push(bd)}else a.line++}}return{best:Math.min(...cars.filter(c=>c.ai).map(c=>c.done||200)),bump:ev2.length,rail:ev.filter(e=>e.t==='hit').length}};
    const cars=[0,1,2,3,4].map(mk),h=P.makeCar(U.tuned(CARS[0],U.spread(rv.parts)),T,5);h.assist=1;h.tcs=mode;h.help=rv.help;h.door=!mode;const r=race([...cars,h],h),solo=Math.min(...[0,1,2,3,4].map(q=>race([mk(q)],null).best));
    a.runs++;a.bump+=r.bump;a.rail+=r.rail;a.cost+=r.best/solo-1}
  const med=v=>v.sort((x,y)=>x-y)[v.length>>1]|0;a.side/=a.n;a.line/=a.n;a.cost/=a.runs;console.log(mode?'TCS on ':'TCS off',`side by side ${(a.side*100).toFixed(0)}%  in line ${(a.line*100).toFixed(0)}%  lanes apart ${med(a.clr)}px  along ${med(a.along)}px  leader slowed ${(a.cost*100).toFixed(1)}%  bumps ${(a.bump/a.runs).toFixed(1)}  rails ${(a.rail/a.runs).toFixed(1)}`)}
if(process.argv[2]===undefined&&!process.env.ONLY&&(out[1].side<.55||out[0].side<.75||out[1].cost>.015||out[0].cost>.015)){console.log('FAIL side by side, or the leader is held up');process.exit(1)}
