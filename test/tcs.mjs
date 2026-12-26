// The traction control modes, driven by a stand-in phone player: automatic gas, no brake, smooth steering on 180 ms old information
// with a wobble, now and then the handbrake. node test/tcs.mjs [other js folder] [car ids] [course ids]
import path from 'node:path';const dir=path.resolve(process.argv[2]||new URL('../js',import.meta.url).pathname);
const {CARS,COURSES}=await import(dir+'/data.js'),{buildTrack}=await import(dir+'/track.js'),P=await import(dir+'/physics.js'),U=await import(dir+'/tuner.js'),{DT,wrap}=P;
const ids=(process.argv[3]||'ant10').split(','),cs=(process.argv[4]||'happo,iroha,nana,haruna').split(',');
const BAD=+process.env.SLOPPY||0; // a worse player: slower to react, shakier
function thumb(T,seed){const h=[];let t=seed*1.7,hb=0,st=0;return car=>{t+=DT;hb-=DT;h.push([car.x,car.y,car.a,car.spd,car.vx,car.vy,car.i,car.w]);if(h.length>22+BAD*14)h.shift();
  const[x0,y0,a0,v,vx,vy,i,w]=h[0],x=x0+vx*.18,y=y0+vy*.18,a=a0+w*.15,j=T.I(i+5+Math.round(v/T.d*.36)),va=v>60?Math.atan2(vy,vx)+w*.08:a,e=wrap(Math.atan2(T.y[j]-y,T.x[j]-x)-(va*.65+(va+wrap(a-va))*.35)),k=Math.abs(T.k[T.I(i+Math.round(v/T.d*.35))]);
  if(k>1/170&&v>230&&hb<-2.5)hb=.18;st+=(Math.max(-1,Math.min(1,e*2.6+(.12+BAD*.22)*Math.sin(t*2.3+seed)))-st)*Math.min(1,DT*9);return{steer:st,gas:1,brake:0,hb:hb>0,auto:true}}}
const out={};for(const mode of[0,1,2]){const A=out[mode]={hits:0,runs:0};for(const cid of cs){const T=buildTrack(COURSES.find(c=>c.id===cid)),goal=T.loop?T.n:T.raceLen;const o={t:0,hits:0,hard:0,lat:0,n:0,dr:0,over:0,sl:0,sn:0,w:0,score:0,dnf:0,r:0,tn:0,tv:0};
  for(const id of ids)for(const seed of[0,1,2]){const spec=U.tuned(CARS.find(q=>q.id===id),{engine:3,gear:3,tyres:3,angle:3,weight:3}),c=P.makeCar(spec,T,0),ev=[],hand=thumb(T,seed);c.assist=1;c.tcs=mode;let t=0;
    while(c.prog<goal&&t<200){P.stepCar(c,hand(c),T,DT,ev);P.stepScore(c,DT);t+=DT;o.lat+=Math.abs(c.lat);o.n++;if(c.drift){o.dr+=DT;o.sl+=Math.abs(c.slip);o.sn++}if(Math.abs(c.slip)>.9)o.over+=DT;if(Math.abs(T.k[c.i])>1/220){o.tn++;o.tv+=c.spd}}
    o.r++;if(t>=200)o.dnf++;o.t+=t;const H=ev.filter(e=>e.t==='hit');o.hits+=H.length;o.hard+=H.filter(e=>e.p>.45).length;o.score+=c.score+c.combo*c.mult}
  A.hits+=o.hits;A.runs+=o.r;console.log(['Off       ','Balanced  ','Aggressive'][mode],cid.padEnd(7),`time ${(o.t/o.r).toFixed(1)}s rail hits ${(o.hits/o.r).toFixed(1)} (hard ${(o.hard/o.r).toFixed(1)}) off-centre ${(o.lat/o.n).toFixed(0)}px drifting ${(o.dr/o.t*100).toFixed(0)}% angle ${(o.sl/o.sn*57.3).toFixed(0)}° over 52° ${(o.over/o.r).toFixed(1)}s speed in tight bends ${(o.tv/o.tn).toFixed(0)} pts ${(o.score/o.r).toFixed(0)}${o.dnf?' DNF '+o.dnf:''}`)}}
if(process.argv[2]===undefined){const f=m=>out[m].hits/out[m].runs;if(!(f(1)<f(0)*.6&&f(2)<=f(1))){console.log('FAIL the modes must get steadier',f(0),f(1),f(2));process.exit(1)}}
