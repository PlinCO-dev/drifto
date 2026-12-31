// The practice train with a player in it: a gap opens wherever they drive in and stays open, a player in front sets the pace, and
// a player at the back who cannot keep up is left behind. node test/chain.mjs [js folder]
import {pathToFileURL} from 'node:url';const J=process.argv[2]?pathToFileURL(process.argv[2]).href:new URL('../js',import.meta.url).href;
const {CARS,EBISU}=await import(J+'/data.js'),{buildTrack}=await import(J+'/track.js'),{makeCar,stepCar,collide,drive,DT}=await import(J+'/physics.js'),{addBots,sameLap,draft=(c,x,y,inp)=>inp}=await import(J+'/practice.js');
const T=buildTrack(EBISU),cl=(v,a,b)=>Math.max(a,Math.min(b,v)),av=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0,pc=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor(a.length*p)]??0;
// a calm driver on a stick: rides the bend sideways, holds a line (lat) and a place (behind `front` by `gap` px), or a pace
const hands=(c,o)=>{const k=T.k[T.I(c.i+Math.round(c.spd*.25/T.d))],b=Math.abs(k)>1/900,z=(b?Math.sign(k)*.38:0)-(c.lat-(o.lat||0))/T.hw*.45;c.st=(c.st||0)+(z-(c.st||0))*.06;
  const v=o.front?o.front.sv+cl((o.front.s-c.s-o.gap)*1.2,-90,90):o.pace??9e9,over=c.sv-v;return{steer:c.st,gas:cl(.6-over*.04,0,1),brake:cl((over-25)/90,0,1),hb:false}};
function world(){const cars=[];addBots(T,cars);const bots=[...cars],me=makeCar(CARS[2],T,0);Object.assign(me,{assist:1,help:1,tcs:1,age:20});cars.push(me);return{cars,bots,me,t:0,hits:0,bot:0,was:-9}}
function step(w,o){const{cars,me}=w;w.t+=DT;sameLap(cars,me,T);for(const c of cars)stepCar(c,c===me?draft(me,cars,T,o.keys?o.keys(c):hands(c,o),DT):drive(c.ai,c,T,cars,me,DT),T,DT,[]);
  for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){const e=[];collide(cars[i],cars[j],e);if(!e.length)continue;if(cars[j]!==me)w.bot++;else{if(w.t-w.was>1)w.hits++;w.was=w.t}}}
const len=(a,b)=>a.spec.hl+b.spec.hl,put=(w,at,lat,v)=>{const m=w.me,i=T.I(Math.round(at/T.d)+T.s0);Object.assign(m,{x:T.x[i]-T.ty[i]*lat,y:T.y[i]+T.tx[i]*lat,a:Math.atan2(T.ty[i],T.tx[i]),i,pi:i,prog:Math.round(at/T.d),s:at,lat,vx:T.tx[i]*v,vy:T.ty[i]*v,spd:v,sv:v,drift:false,slip:0,w:0})};
let bad=0;const ck=(v,...m)=>{if(!v){bad++;console.log('FAIL',...m)}};const run=process.argv[2]?()=>{}:ck;
const base=(()=>{const w=world();w.cars.pop();const a=w.bots[0];let n=0,v=0;for(let k=0;k<100/DT;k++){for(const c of w.bots)stepCar(c,drive(c.ai,c,T,w.bots,null,DT),T,DT,[]);if(k*DT>20){v+=a.sv;n++}}return v/n})();console.log(`the train on its own ${base.toFixed(0)} px/s`);
// drive in from beside the train at every place, then hold it
for(let k=1;k<6;k++){const S={open:[],back:[],front:[],near:[],rest:[],hits:0,bot:0,v:[]};
  for(let r=0;r<4;r++){const w=world(),{bots,me}=w;put(w,-9000,0,0);for(let i=0;i<(14+r*7)/DT;i++){w.t+=DT;for(const c of bots)stepCar(c,drive(c.ai,c,T,bots,null,DT),T,DT,[])}
    const a=bots[k-1],b=bots[k],sd=a.lat>0?-1:1;put(w,(a.s+b.s)/2,cl(a.lat+sd*88,-70,70),a.sv);let open=0;
    for(let i=0;i<45/DT;i++){const t=i*DT;step(w,{front:a,gap:len(a,me)*1.35,lat:t<2.5?cl(a.lat+sd*(88-30*t),-70,70):a.lat});const g=(me.s-b.s)/len(me,b);if(!open&&g>1.2)open=t;
      if(t>8&&i%12===0){S.back.push(g);S.front.push((a.s-me.s)/len(me,a));S.v.push(a.sv);const P=[...bots].sort((x,y)=>y.s-x.s);for(let q=1;q<6;q++)if(q!==k)S.rest.push((P[q-1].s-P[q].s)/len(P[q],P[q-1]))}}
    S.open.push(open||99);S.hits+=w.hits;S.bot+=w.bot}
  console.log(`in between ${k} and ${k+1}: gap behind me open after ${av(S.open).toFixed(1)}s, then ${av(S.back).toFixed(2)} lengths (${pc(S.back,.05).toFixed(2)}-${pc(S.back,.95).toFixed(2)})  in front ${av(S.front).toFixed(2)}  the others ${av(S.rest).toFixed(2)} (${pc(S.rest,.05).toFixed(2)}-${pc(S.rest,.95).toFixed(2)})  train ${(av(S.v)/base*100).toFixed(0)}% pace  shunts per run ${(S.hits/4).toFixed(1)}  bot to bot ${S.bot}`);
  run(Math.max(...S.open)<6,'gap opens',S.open);run(av(S.back)>1.25&&av(S.back)<1.9&&pc(S.back,.95)<2.6,'gap behind is kept',av(S.back));run(av(S.rest)<1.6,'the rest stay linked');run(S.hits<=4,'no shunts',S.hits);run(S.bot<=2,'bots',S.bot);run(av(S.v)>base*.93,'full pace',av(S.v)/base)}
// in front, at several paces
for(const f of[1,.85,.7,.6]){const S={g:[],mv:[],bv:[],rest:[],link:0,n:0,hits:0,bot:0,ang:[]};for(let r=0;r<3;r++){const w=world(),{bots,me}=w;put(w,-9000,0,0);for(let i=0;i<(14+r*9)/DT;i++){w.t+=DT;for(const c of bots)stepCar(c,drive(c.ai,c,T,bots,null,DT),T,DT,[])}
    put(w,bots[0].s+260,0,bots[0].sv);for(let i=0;i<60/DT;i++){step(w,{pace:base*f});if(i*DT<10||i%12)continue;const P=[...w.cars].sort((x,y)=>y.s-x.s);S.n++;S.link+=P[0]===me;S.g.push((me.s-bots[0].s)/len(me,bots[0]));S.mv.push(me.sv);S.bv.push(bots[0].sv);for(let q=1;q<6;q++)S.rest.push((bots[q-1].s-bots[q].s)/len(bots[q],bots[q-1]));if(Math.abs(T.k[bots[2].i])>1/420&&bots[2].drift)S.ang.push(Math.abs(bots[2].slip)*57.3)}S.hits+=w.hits;S.bot+=w.bot}
  console.log(`leading at ${(f*100).toFixed(0)}%: I do ${av(S.mv).toFixed(0)}, first bot ${av(S.bv).toFixed(0)} px/s, ${av(S.g).toFixed(2)} lengths behind (${pc(S.g,.05).toFixed(2)}-${pc(S.g,.95).toFixed(2)})  the rest ${av(S.rest).toFixed(2)}  in front ${(S.link/S.n*100).toFixed(0)}% of the time  their angle ${av(S.ang).toFixed(0)}°  shunts ${(S.hits/3).toFixed(1)} per minute  bot to bot ${S.bot}`);
  run(S.link/S.n>.97,'they stay behind',f);run(av(S.g)>1.2&&av(S.g)<2.2,'close behind',f,av(S.g));run(Math.abs(av(S.bv)/av(S.mv)-1)<.03,'same pace',f);run(S.hits<=4,'no shunts',f,S.hits);run(S.bot<=2,'bots',S.bot)}
// behind, dropping back: the train goes on at its own pace
for(const f of[.95,.8,.5]){const w=world(),{bots,me}=w;for(let i=0;i<14/DT;i++){w.t+=DT;for(const c of bots)stepCar(c,drive(c.ai,c,T,bots,null,DT),T,DT,[])}put(w,bots[5].s-150,0,bots[5].sv);let v=0,n=0;for(let i=0;i<50/DT;i++){step(w,{pace:base*f});v+=bots[0].sv;n++;if(bots[5].s-me.s>T.len*.4)break}
  console.log(`behind at ${f*100}%: the train does ${(v/n/base*100).toFixed(0)}% of its pace, ${((bots[5].s-me.s)/T.len*100).toFixed(0)}% of a lap ahead after ${(n*DT).toFixed(0)}s`);run(v/n>base*.965,'the train slowed down',f,v/n/base)}
// in the middle and losing the car ahead: the front goes on, the cars behind come past and close up
for(const f of[.75,.4]){const w=world(),{bots,me}=w;put(w,-9000,0,0);for(let i=0;i<18/DT;i++){w.t+=DT;for(const c of bots)stepCar(c,drive(c.ai,c,T,bots,null,DT),T,DT,[])}const a=bots[2],b=bots[3];put(w,(a.s+b.s)/2,cl(a.lat+88,-70,70),a.sv);for(let i=0;i<12/DT;i++)step(w,{front:a,gap:len(a,me)*1.35,lat:a.lat});
  let past=0,shut=0,v=0,n=0;const h0=w.hits;for(let i=0;i<40/DT;i++){step(w,{pace:base*f,lat:40});v+=bots[0].sv;n++;if(!past&&bots.every(c=>c.s>me.s+60))past=i*DT;if(past&&!shut&&a.s-b.s<len(a,b)*1.8)shut=i*DT}
  console.log(`dropping out of the middle at ${f*100}%: all past after ${past.toFixed(1)}s, closed up after ${shut.toFixed(1)}s, the front at ${(v/n/base*100).toFixed(0)}%  shunts ${w.hits-h0}`);run(past&&past<16,'they come past',f);run(shut&&shut<39,'they close up',f);run(v/n>base*.95,'the front does not wait',f)}
if(!process.argv[2]){console.log(bad?'BAD':'ok chain');process.exit(bad?1:0)}
