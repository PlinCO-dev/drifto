// How much do the computer drivers really drift in tandem? Runs a full four-car field on each course.
// tandem = sliding the same way within reach of another car; chain 3+ / all = that many cars linked nose to tail at once.
// gap = distance between neighbours along the road (a car is about 80 px); abreast = running side by side instead of in line.
// node test/tandem.mjs [js folder] [cars] [human]  (human: car 4 is the clumsy human, only it is scored)
import path from 'node:path';const dir=path.resolve(process.argv[2]||new URL('../js',import.meta.url).pathname),N=+(process.argv[3]||4);
const {CARS,COURSES}=await import(dir+'/data.js'),{buildTrack}=await import(dir+'/track.js'),P=await import(dir+'/physics.js'),{DT}=P;
const {human}=await import('./human.mjs'),H=process.argv[4]==='human';
const med=a=>a.sort((x,y)=>x-y)[a.length>>1]||0;
let A={ta:0,c3:0,all:0,ab:0},min=1,bad=0;const strict=!process.argv[2]&&!H&&N===4,only=process.env.ONLY?.split(',');const list=COURSES.filter(c=>!only||only.includes(c.id));
const mark=cars=>{const L=cars.filter(c=>c.drift&&Math.abs(c.slip)>.12).sort((a,b)=>b.s-a.s);for(const c of cars)c.ch=1;for(let i=0;i<L.length;){let j=i;while(j+1<L.length&&L[j].s-L[j+1].s<165&&(process.env.LOOSE||Math.abs(L[j].sv-L[j+1].sv)<60)&&L[j].slip*L[j+1].slip>0)j++;for(let k=i;k<=j;k++)L[k].ch=j-i+1;i=j+1}};
for(const c of list){const T=buildTrack(c),goal=T.loop?T.n*Math.min(2,c.laps):T.raceLen,runs=[],pks=[],gaps=[],o={sw:0,dr:0,ta:0,c3:0,all:0,ab:0,ang:0,hit:0,bump:0,best:0,t:0,dnf:0};let steps=0;
  for(const seed of[0,3,6]){let trainT=0;const cars=Array.from({length:N},(_,q)=>{const k=P.makeCar(CARS[(q*5+seed)%CARS.length],T,q);if(!(H&&q===1))k.ai=P.makeAI([.75,.8,.78,.83,.8,.76][q%6],q+1+seed);return k}),ev=[],hand=human(T,P.wrap,DT);let t=0;const hu=H?cars[1]:null;if(hu)hu.assist=1;
    while(cars.some(k=>k.prog<goal)&&t<260){const live=cars.filter(k=>k.prog<goal);t+=DT;P.catchUp?.(live,DT);for(const k of live)P.stepCar(k,k.ai?P.drive(k.ai,k,T,live,hu,DT):hand(k),T,DT,ev);
      for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++)P.collide(live[i],live[j],ev);
      for(const k of live){if(k.drift&&Math.abs(k.slip)>.14){k.R=(k.R||0)+DT;k.Pk=Math.max(k.Pk||0,Math.abs(k.slip))}else{if(k.R>.4){runs.push(k.R);pks.push(k.Pk)}k.R=0;k.Pk=0}}
      if(live.length<N)continue;mark(live);const O=[...live].sort((a,b)=>b.s-a.s);if(steps++%60===0)for(let i=1;i<N;i++)gaps.push(O[i-1].s-O[i].s);
      if(live.some(k=>k.ch===N)){trainT+=DT;o.best=Math.max(o.best,trainT)}else trainT=0;
      for(const k of live){const K=T.k[k.i];if(Math.abs(K)<1/900||k.prog<60)continue;o.sw++;if(k.drift&&Math.abs(k.slip)>.12){o.dr++;o.ang+=Math.abs(k.slip)}if(k.ch>1)o.ta++;if(k.ch>2)o.c3++;if(k.ch===N)o.all++;if(live.some(q=>q!==k&&Math.abs(q.s-k.s)<45))o.ab++}}
    if(t>=260)o.dnf++;o.t+=t/3;o.hit+=ev.filter(e=>e.t==='hit'&&!e.o).length;o.bump+=ev.filter(e=>e.o).length}
  const f=k=>o[k]/o.sw,pc=k=>(f(k)*100).toFixed(0)+'%';for(const k in A)A[k]+=f(k)/list.length;min=Math.min(min,f('c3'));if(o.dnf)bad++;gaps.sort((a,b)=>a-b);
  console.log(c.id.padEnd(7),`in corners: drifting ${pc('dr')}  tandem ${pc('ta')}  chain 3+ ${pc('c3')}  all ${N} ${pc('all')}  abreast ${pc('ab')} | gap ${med(gaps)|0} (90th ${gaps[gaps.length*.9|0]|0})  angle ${(o.ang/o.dr*57.3).toFixed(0)}°  slide ${med(runs).toFixed(1)}s  longest full chain ${o.best.toFixed(1)}s | time ${o.t.toFixed(0)}s  rail ${(o.hit/N/3).toFixed(1)}  bumps ${(o.bump/N/3).toFixed(1)}  dnf ${o.dnf}`)}
const q=k=>(A[k]*100).toFixed(0)+'%';console.log(`AVERAGE tandem ${q('ta')}  chain 3+ ${q('c3')}  all ${N} ${q('all')}  abreast ${q('ab')}  worst chain 3+ ${(min*100).toFixed(0)}%`);
if(strict&&(bad||A.c3<.5||min<.25)){console.log('FAIL: chain target missed');process.exit(1)}
