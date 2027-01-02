// Arcade drift model. A car is a point mass with a heading; tyres pull velocity toward the heading with a
// limited lateral force. Past the limit (or with the handbrake) the limit drops and the car slides.
import {locate,lateral} from './track.js';
import {RAILD,GRID} from './const.js';import {M} from './mech.js';
// Sliding feel. SLICK: sideways bite per px/s of slide, lower = bigger angle for the same bend. SLIDE / HOOK: share of
// each car's sliding / rolling grip in use, lower = wider, longer arcs.
const SLICK=1.4,SLIDE=.75,KICK=.36,HOOK=.72,RATE=1.9,HELP=.6; // KICK: extra slide angle while the handbrake is held, rad. HELP: share of the stability aids a player gets, rivals always have all of it. // RATE: fastest the nose may swing, rad/s
const cl=(v,a=-1,b=1)=>v<a?a:v>b?b:v,wrap=a=>{a=(a+Math.PI)%(Math.PI*2);return(a<0?a+Math.PI*2:a)-Math.PI};
export {cl,wrap};
export const GEARS=[0,150,235,320,405,495,590]; // px/s at which each gear runs out. Sixth is only for a well-tuned car flat out
export const DT=1/120;
// Traction control for players: Off, Balanced, Aggressive (c.tcs 0..2; rivals never use it).
// aid: strength of the lane and slide gyro, against HELP with it off. brk: how hard it slows the car for a bend that is too tight
// for its speed, px/s2. turnIn, push: how fast it expects to get round, rad/s and share of the sliding grip. cap: largest slide angle without the handbrake, rad.
// free: how much help is there in a bend before the player turns in.
// Door to door (c.door): what TCS Off means for the whole field. The slide needs more angle for the same bend, with the same bite
// at full angle, and rivals pair up side by side instead of lining up nose to tail. The other modes never use any of it.
const DS=globalThis.DUNE?.ds||1.27,DP=globalThis.DUNE?.dp||1.4,DCAP=globalThis.DUNE?.cap||1.06,STAG=globalThis.DUNE?.stag??12,SEP=globalThis.DUNE?.sep||100;
const slick=c=>SLICK*(c.loose||1); // loose: rear tyres that let go further, so the same bend takes a bigger angle (the practice regulars)
const need=(c,v)=>c.door?Math.asin(Math.min(.88,(Math.max(0,v)/DS)**(1/DP))):Math.asin(Math.min(.8,v/SLICK)); // slide angle that turns the car at v rad/s
// Steering help on the road, per mode. TRACK: how much the car follows the road by itself. CARVE: extra turn in answer to the player's
// own steering, which makes up for it. GUARD: help away from the rail, only from RIM (share of the half width) outward.
const TRACK=[.05,.3,.5],CARVE=[.6,.4,.25],GUARD=[1.35,1.65,1.85],RIM=.54,HOLD0=.3; // HOLD0: with it off, share of a bend's slide angle the car keeps while the wheel is let go
// How hard the handbrake bites, from the player's slider (c.eb, 1 to 10): 1 at 4, which is also what rivals have.
const bite=c=>c.eb&&!c.ai?.5+.125*c.eb:1;
const TCS=[null,{aid:.95,brk:240,turnIn:2.7,push:1.8,cap:.82,free:.2},{aid:1.35,brk:340,turnIn:2.2,push:1.45,cap:.66,free:.5}];

export function makeCar(spec,T,slot,n=6){
  if(M.power!==1||M.top!==1||M.grip!==1||M.slide!==1)spec={...spec,power:spec.power*M.power,top:spec.top*M.top,grip:spec.grip*M.grip,slide:spec.slide*M.slide}; // the boss's settings (mech.js) go for every car alike
  const row=slot*Math.min(GRID,Math.max(52,380/Math.max(5,n-1)))+36,i=T.I(T.s0-Math.round(row/T.d)),off=(slot&1?1:-1)*T.hw*.44;
  const p0=(T.loop&&i>T.n/2?i-T.n:i)-T.s0;return{spec,s:p0*T.d,sv:0,lane:0,x:T.x[i]-T.ty[i]*off,y:T.y[i]+T.tx[i]*off,a:Math.atan2(T.ty[i],T.tx[i]),vx:0,vy:0,w:0,i,pi:i,prog:(T.loop&&i>T.n/2?i-T.n:i)-T.s0,best:0,
    slip:0,spd:0,vf:0,drift:false,dt:0,age:0,bt:0,hb:false,brake:0,gas:0,steer:0,gear:1,rpm:.2,boost:0,hit:0,lat:off,wrong:0,done:0,
    nos:spec.nitro?spec.nitro+1:0,nt:0,air:null,score:0,combo:0,mult:1,comboT:0,grace:0,pop:null,topCombo:0,topSpd:0}}
// Catch-up: a car well behind the leader gets a little more engine and top speed. The slower it is next to the leader, the
// more it gets, and it fades out as the gap closes. Players get it too.
const CATCH=.08,rate=s=>s.top*Math.sqrt(s.slide);
// The S2000's own trick: close to the finish it picks up a draft from the car ahead and slingshots by.
const DRAFT=.13,ZONE=5200,TOW=900,HANG=.9; // extra pace, px before the finish where it starts, how far back it can catch a tow, seconds it lasts once past
// People racing each other in very differently tuned cars: whoever has the fewer upgrades gets a stronger pull when behind, and
// gets it sooner. A gap of up to FAIR levels is left alone; at FAIR+8 the help is at its fullest. Whoever is in front gets none.
// In an online room (room) the help is stronger, and there is a draft as well: close behind a car with far more upgrades, the
// lesser one is pulled along and keeps the pull for a moment once past.
const FAIR=3,PULL=.03,ROOM={pull:.045,draft:.05,near:520};
export function handicap(people,room){for(const c of people)c.room=!!room;const m=Math.max(...people.map(c=>c.tune||0));for(const c of people){c.under=people.length>1?cl((m-(c.tune||0)-FAIR)/8,0,1):0;if(c.under)c.help=Math.max(c.help??0,.45)}}
export function catchUp(cars,dt,T){let l=null;for(const c of cars)if(!c.done&&!c.lost&&(!l||c.s>l.s))l=c;
  for(const c of cars){const u=c.under||0,far=l&&c!==l&&!c.done?cl((l.s-c.s-220+130*u)/(700-260*u),0,1):0,slow=far?cl((rate(l.spec)/rate(c.spec)-1)/.15,0,1):0;let tow=0;
    if(T&&c.spec.id==='ap1'){const left=((T.loop?T.n*T.c.laps:T.raceLen)-c.prog)*T.d;c.zone=!c.done&&left<ZONE;if(c.zone&&cars.some(o=>o!==c&&!o.done&&o.s>c.s&&o.s-c.s<TOW))c.towT=HANG;else c.towT=Math.max(0,(c.towT||0)-dt);tow=c.zone&&c.towT>0?DRAFT:0;c.draft=tow>0}
    if(u&&c.room&&!tow){if(!c.done&&c.spd>150&&cars.some(o=>o!==c&&!o.done&&!o.lost&&(o.tune||0)-c.tune>FAIR&&o.s-c.s>40&&o.s-c.s<ROOM.near))c.slipT=HANG;else c.slipT=Math.max(0,(c.slipT||0)-dt);tow=c.slipT>0?ROOM.draft*u:0;if(c.spec.id!=='ap1'||tow)c.draft=tow>0;tow+=tow?far*u*ROOM.pull:0}
    c.cu=(c.cu||0)+(Math.max(far*((.35+.65*slow)*CATCH*M.catchup*(c.help??1)+u*(c.room?ROOM.pull:PULL)),tow)-(c.cu||0))*Math.min(1,dt*(tow?2.2:.8))}}
// ---- nitrous ----
// A shot is NOS seconds of extra power. Fire one and steer into the inside rail of a bend, and the car hops the rail, cuts
// across the corner and lands back on the road further along. Sliding slowly refills the bottle.
export const NOS=1.6,nosMax=s=>s.nitro?s.nitro+1:0;const REACHJ=1200,FLY=640;
// where a hop from here would land: the point ahead that saves the most road, or null if there is no corner to cut
export function jumpSpot(c,T){const sd=Math.sign(c.lat);if(Math.abs(c.lat)<T.hw*.38||c.spd<120)return null;let K=0;for(let m=0;m<=20;m+=2)K=Math.max(K,T.k[T.I(c.i+m)]*sd);if(K<1/650)return null;
  let b=null,bs=22;const ux=c.vx/c.spd,uy=c.vy/c.spd;for(let m=12;m*T.d<REACHJ;m+=2){if(!T.loop&&c.i+m>T.n-40)break;const j=T.I(c.i+m),x=T.x[j]-T.ty[j]*sd*T.hw*.3,y=T.y[j]+T.tx[j]*sd*T.hw*.3,dx=x-c.x,dy=y-c.y,L=Math.hypot(dx,dy);
    if(L<70||L>FLY||(dx*-T.ty[c.i]+dy*T.tx[c.i])*sd<0||(dx*ux+dy*uy)/L<-.1)continue;const save=m*T.d-L*1.05;if(save>bs){bs=save;b={j,m,x,y,L}}}return b}
function nitrous(c,inp,T,dt,events){const press=inp.nos&&!c.nosK;c.nosK=!!inp.nos;const max=nosMax(c.spec);c.nt=Math.max(0,c.nt-dt);
  if(c.drift)c.nos=Math.min(max,c.nos+dt*.05*M.refill);
  if(press&&c.nos>=1&&!c.nt){c.nos--;c.nt=NOS;events?.push({t:'nos',c})}
  c.look=(c.look||0)-dt;if(c.look<=0){c.look=.06;c.spot=c.nos>=1||c.nt?jumpSpot(c,T):null}
  if(c.nt&&c.spot&&inp.steer*Math.sign(c.lat)>.15){const q=jumpSpot(c,T);if(q){const v=Math.max(c.spd*1.2,340);c.air={t:0,l:q.L/v,v,x:c.x,y:c.y,q,i:c.i,a:c.a,da:wrap(Math.atan2(T.ty[q.j],T.tx[q.j])-c.a),up:18+q.L*.1};c.vx=(q.x-c.x)/q.L*v;c.vy=(q.y-c.y)/q.L*v;c.drift=false;c.w=0;c.slip=0;c.nt=0;c.spot=null;events?.push({t:'jump',c})}}}
function fly(c,T,dt,events){const f=c.air;f.t+=dt;const u=Math.min(1,f.t/f.l),i=T.I(f.i+Math.round(f.q.m*u));c.x=f.x+(f.q.x-f.x)*u;c.y=f.y+(f.q.y-f.y)*u;c.h=f.up*4*u*(1-u);c.a=wrap(f.a+f.da*u*u*(3-2*u));
  let di=i-c.pi;if(T.loop){if(di>T.n/2)di-=T.n;if(di<-T.n/2)di+=T.n}c.prog+=di;c.pi=c.i=i;c.s=c.prog*T.d;c.sv=f.v;c.spd=f.v;c.rpm+=(1-c.rpm)*Math.min(1,dt*6);c.grace=.75;c.wrong=0;
  if(u>=1){c.air=null;c.h=0;c.vx=T.tx[i]*f.v*.96;c.vy=T.ty[i]*f.v*.96;c.lat=lateral(T,c.x,c.y,i);c.steer*=.3;c.combo+=600;c.pop={txt:'CORNER CUT',jp:'大ジャンプ！',t:1.4};events?.push({t:'land',c})}}
export function stepCar(c,inp,T,dt,events){
  if(c.age||c.spd>15)c.age+=dt;c.bt=Math.max(0,c.bt-dt);if(c.air)return fly(c,T,dt,events);if(c.spec.nitro){nitrous(c,inp,T,dt,events);if(c.air)return}
  const nb=c.nt>0,s=c.spec,g=T.c.grip||1,grip=g+(1-g)*s.awd*.45,cu=1+(c.cu||0),top=s.top*cu*(nb?1+.16*M.nitro:1);if(nb&&!(inp.gas>.9)&&!inp.brake)inp={...inp,gas:1};
  const sr=inp.dig?(inp.steer*c.steer<=0?13:5.5):12,steer=c.steer+=cl(inp.steer-c.steer,-dt*sr,dt*sr); // keys ease on, snap off
  // touch has no brake pedal: holding the handbrake at a standstill backs the car out
  if(inp.auto){c.rv=inp.hb&&(c.rv>.4||c.spd<30)?(c.rv||0)+dt:0;if(c.rv>.4)inp={...inp,gas:0,brake:1,hb:false}}
  c.gas=inp.gas;c.brake=inp.brake;c.hb=inp.hb;const eb=bite(c),em=1+(eb-1)*.45;c.pull=cl((c.pull||0)+(inp.hb?dt/.3*eb:-dt/.9),0,1); // the handbrake's extra angle swings in fast and eases out
  const ca=Math.cos(c.a),sa=Math.sin(c.a);let vf=c.vx*ca+c.vy*sa,vl=-c.vx*sa+c.vy*ca;const spd=Math.hypot(vf,vl);
  const slip=spd>30&&vf>-10?Math.atan2(vl,Math.abs(vf)):0,as=Math.abs(slip);
  // engine, brakes, drag
  const torque=vf<60?1:1.08-.38*Math.max(0,vf-60)/(top-60);
  let ax=0;if(inp.gas>0)ax+=s.power*(nb?1+.75*M.nitro:1)*cu*inp.gas*Math.max(0,torque)*(vf<0?1.6:1)*(.55+.45*grip);
  if(inp.brake>0)ax-=vf>8?520*M.brake*inp.brake*(.4+.6*grip):inp.gas>0?0:vf>-110?200*inp.brake:0;
  if(inp.hb&&vf>0)ax-=(c.drift?34:85)*em;
  ax-=s.power*.7*vf*Math.abs(vf)/(top*top)*(.55+.45*grip)+(inp.gas||Math.abs(vf)<2?0:Math.sign(vf)*42);
  const sl=T.e[T.I(c.i+2)]-T.e[T.I(c.i-2)];ax-=cl(sl/(4*T.d),-.2,.2)*220*(T.tx[c.i]*ca+T.ty[c.i]*sa); // gradient
  if(Math.abs(c.lat)>T.hw+3)ax-=vf*.5;
  const tc=c.ai?null:TCS[c.tcs||0];c.cut=0;
  if(tc&&!nb&&vf>120&&!inp.brake){ // look down the road for a bend this speed will not go round, and ease off in time
    const far=Math.min(520,spd*spd/tc.brk*.5+60),G=s.slide*SLIDE*grip;let over=0;for(let m=0;m*T.d<far;m+=2){const q=c.i+m;if(!T.loop&&q>=T.n)break;const k=Math.abs(T.k[T.I(q)]);if(k<1/520)continue;const v=Math.min(tc.turnIn/k,Math.sqrt(G*tc.push/k)),d=Math.max(0,m*T.d-spd*.08);over=Math.max(over,spd-Math.sqrt(v*v+2*tc.brk*d))}
    if(over>0){c.cut=cl(over/40,0,1);if(ax>0)ax*=1-c.cut;ax-=tc.brk*c.cut*(.4+.6*grip)}}
  c.ease=c.ai?0:inp.ease||0;if(c.ease){if(ax>0)ax*=1-c.ease;ax-=340*c.ease*(.4+.6*grip);c.cut=Math.max(c.cut,c.ease)} // chasing in a 1v1: the gas backs off by itself (practice.js: chaseGas)
  // break traction: handbrake, brake + turn, or power on the rear wheels
  const turn=Math.abs(steer);
  c.lock=turn>.85?(c.lock||0)+dt:0; // how long the wheel has been held over
  const Kn=T.k[T.I(c.i+3)],bendIn=cl((Math.abs(Kn)-1/1100)*700,0,1)*cl(steer*Math.sign(Kn)*1.6,0,1);c.inv=bendIn>.3&&inp.gas>.3&&spd>140?(c.inv||0)+dt:0; // turning into a real corner on the gas
  if(!c.drift){const kick=c.inv>.07+s.awd*.05||spd>120&&((inp.hb&&turn>.1/eb)||as>.42||(inp.brake>.25&&turn>.5&&spd>170)||(inp.gas>.7&&c.lock>.34+s.awd*.16&&spd>170&&as>.12));
    if(kick){c.drift=true;c.dt=0;c.low=0;c.ang=as;c.w*=.4;c.side=turn>.1?Math.sign(steer):Math.sign(-slip)||1}}
  else{c.dt+=dt;const sweep=inp.gas>.3&&Kn*c.side>1/1100&&steer*c.side>-.5; // foot in, still in the bend: stay sideways
    c.low=as<(sweep?.05:turn<.3?.15:.07)&&!inp.hb?(c.low||0)+dt:0;if(c.low>(turn<.3?.16:.4)||spd<70)c.drift=false}
  const lim=(c.drift?s.slide*SLIDE*(inp.hb?.9:1):s.grip*HOOK)*grip*(c.hop?.6:1);let al=cl(c.drift&&c.door?-Math.sign(vl)*DS*spd*Math.abs(vl/Math.max(1,spd))**DP:-vl*(c.drift?slick(c):8),-lim,lim);
  // yaw
  const low=cl(spd/130,0,1),hi=1-.42*cl((spd-160)/340,0,1);let tw=steer*s.steer*1.14*low*hi*(vf<-5?-1:1)*(g<1?.95:1);
  const ci=T.I(c.i+2),road=Math.atan2(T.ty[ci],T.tx[ci]),fwd=vf>60&&Math.cos(road-c.a)>0,A=(c.assist??.5)*(c.ai?1:tc?tc.aid:HELP);
  if(c.drift){ // gyro: the stick asks for a slide angle and a damped yaw controller holds it
    if(turn>.3&&Math.sign(steer)!==c.side&&slip*c.side>-.16)c.side=Math.sign(steer); // flick over to the other side
    // hands still, foot in: the slide settles at the angle this bend needs, so a sweeper can be held from end to end.
    // Steering in tightens it, easing off widens it. The angle builds and fades; it never snaps.
    const q=steer*c.side,kv=t=>T.k[T.I(c.i+Math.round(c.spd*t/T.d))]*c.side,kk=Math.max(kv(.1),kv(.4)*.75,0),on=inp.gas>.3||inp.hb;
    const hold=on?need(c,spd*kk)*(c.ai?.92:tc?.34+.3*A:HOLD0):0,ask=inp.slip??(q>=0?hold+(.42-s.awd*.06+(s.angle||0)*.5)*q:hold+q*(turn>.6&&c.dt>.25?.7:.34));
    const ang=c.ang+=(Math.min((tc?tc.cap:c.door?DCAP:c.loose?1.12:.88)+c.pull*(.27*em+(s.angle||0)),1.36,ask+(inp.slip==null&&q>-.1?c.pull*(KICK*M.kick*em+(s.angle||0)):0))-c.ang)*Math.min(1,dt*(q<-.6?6:q<-.1?2.5:inp.hb?8*eb:5)),want=-c.side*ang;
    const vr=al*Math.cos(slip)/Math.max(90,spd); // how fast the direction of travel is turning
    tw=vr+cl((slip-want)*(4+A*1.4),-RATE*(inp.hb?eb:1),RATE*(inp.hb?eb:1));c.w+=(tw-c.w)*Math.min(1,dt*(9+A*5))}
  else c.w+=(tw-c.w)*Math.min(1,dt*10);
  c.a=wrap(c.a+c.w*dt);
  if(A&&fwd){ // lane assist: bends travel and nose together toward the lane; fades as you steer, firms up near a rail
    const va=Math.atan2(c.vy,c.vx),e=c.lat/T.hw,out=Math.sign(e)*Math.sin(va-road)>0,edge=Math.max(0,Math.abs(e)-.5);
    const free=1-turn;let r=wrap(road-va)*(2.2+3*free)+T.k[ci]*spd*.4-(e-(c.lane||0)/T.hw)*.6,gd=-e*edge*(out?3.6:1.2);const m=1.6+.9*free;const K=T.k[ci],bend=cl((Math.abs(K)-1/1100)*700,0,1),into=cl(steer*Math.sign(K)*2.2,0,1); // corners have to be earned: help only once you turn in
    if(c.ai)r=cl(r+gd,-m,m)*A;else{const q=c.tcs||0,rim=Math.max(0,Math.abs(e)-RIM),near=cl(rim*(out?6:1.5),0,1);r=cl(r*(TRACK[q]+(GUARD[q]-TRACK[q])*near)-e*rim*(out?6:1.5)*GUARD[q],-m*GUARD[q],m*GUARD[q])}
    r*=(1-(tc?.95-tc.free:.95)*bend*(1-into))*(1-.3*turn*(Math.sign(steer)===Math.sign(r)?0:1))*cl(spd/200,0,1);
    if(!c.ai)r+=steer*CARVE[c.tcs||0]*cl(spd/200,0,1);
    c.a=wrap(c.a+r*dt);c.gyro=r}else c.gyro=0;
  vf+=ax*dt;vl+=al*dt;
  if(c.drift){const keep=Math.max(0,as-.7);vf-=vf*keep*.4*dt;if(inp.gas>.5&&spd>60&&!c.cut){const tgt=spd-26*dt*(1+as),n=Math.hypot(vf,vl);if(n<tgt){vf*=tgt/n;vl*=tgt/n}}} // sliding on throttle keeps momentum
  {const g=c.gyro*dt,cg=Math.cos(g),sg=Math.sin(g),X=vf*ca-vl*sa,Y=vf*sa+vl*ca;c.vx=X*cg-Y*sg;c.vy=X*sg+Y*cg}c.x+=c.vx*dt;c.y+=c.vy*dt;
  // road position, rails
  const i=c.i=locate(T,c.x,c.y,c.i);let d=lateral(T,c.x,c.y,i);
  const ext=c.spec.hwid-1.5+.32*c.spec.hl*Math.abs(Math.sin(c.a-Math.atan2(T.ty[i],T.tx[i]))),m=T.hw+RAILD-ext;c.hit=Math.max(0,c.hit-dt*3);
  if(Math.abs(d)>m){const sd=Math.sign(d),nx=-T.ty[i]*sd,ny=T.tx[i]*sd,vn=c.vx*nx+c.vy*ny,push=Math.abs(d)-m;c.x-=nx*push;c.y-=ny*push;d=sd*m;
    if(vn>0){c.vx-=nx*vn*1.2;c.vy-=ny*vn*1.2;const f=Math.max(.8,1-vn/1200);c.vx*=vn>40?f:1-dt*.6;c.vy*=vn>40?f:1-dt*.6;
      const rel=wrap(Math.atan2(T.ty[i],T.tx[i])-c.a),r2=Math.abs(rel)>Math.PI/2?0:rel;c.w+=r2*vn*.018;if(vn>45){c.hit=Math.min(1,vn/220);events?.push({t:'hit',c,p:c.hit,x:c.x+nx*14,y:c.y+ny*14});if(c.combo){c.pop={txt:'CRASH',bad:1,t:1.2};c.combo=0;c.mult=1;c.comboT=0}}}}
  // off either end of a point-to-point road
  if(!T.loop){const e=(c.x-T.x[i])*T.tx[i]+(c.y-T.y[i])*T.ty[i];if((i<14&&e<0)||(i>T.n-14&&e>0)){const v=c.vx*T.tx[i]+c.vy*T.ty[i];if((i<14)===(v<0)){c.vx-=T.tx[i]*v;c.vy-=T.ty[i]*v}}}
  if(T.lip){ // over the lip of the last corner at speed the car goes light: it floats, and hardly turns until it lands
    const o=T.I(c.pi-T.lip),q=T.I(i-T.lip);if(o>T.n/2&&q<20&&c.spd>215&&!c.hop){c.hop=1e-6;c.hopL=.3+c.spd*.0006;events?.push({t:'jump',c})}
    if(c.hop){c.hop+=dt;const u=c.hop/c.hopL;if(u>=1){c.hop=0;c.h=0;events?.push({t:'land',c})}else c.h=(9+c.spd*.045)*4*u*(1-u)}}
  c.lat=d;let di=i-c.pi;if(T.loop){if(di>T.n/2)di-=T.n;if(di<-T.n/2)di+=T.n}c.prog+=di;c.pi=i;
  c.s=c.prog*T.d+(c.x-T.x[i])*T.tx[i]+(c.y-T.y[i])*T.ty[i];c.sv=(c.vx*T.tx[i]+c.vy*T.ty[i])/Math.max(.4,1-T.k[i]*d); // place and pace along the centreline
  c.spd=Math.hypot(c.vx,c.vy);c.vf=vf;c.slip=slip;c.topSpd=Math.max(c.topSpd,c.spd);
  c.wrong=(c.vx*T.tx[i]+c.vy*T.ty[i]<-60)?c.wrong+dt:0;
  // gearbox for sound + HUD
  const R=GEARS,gr=c.gear;if(vf>R[gr]&&gr<6){c.gear++;events?.push({t:'shift',c})}else if(gr>1&&vf<R[gr-1]*.8)c.gear--;
  const lo=c.gear>1?R[c.gear-1]*.62:0,want=cl((Math.abs(vf)-lo)/(R[c.gear]-lo),0,1)*.8+.2+(c.drift&&inp.gas>.5?.12:0);c.rpm+=(Math.min(1,want)-c.rpm)*Math.min(1,dt*12);
  c.boost+=((inp.gas>.6?1:0)-c.boost)*dt*(inp.gas>.6?1.6:7);
}
const WORDS=[[600,'NICE','ナイス！'],[1500,'GREAT','すごい！'],[3000,'AWESOME','見事！'],[6000,'INSANE','神業！'],[12000,'DRIFT KING','最高！！']];
// Cars sliding the same way, nose to tail or door to door, link up into a chain. c.chain is how many cars are in it.
const LINK=165,MATCH=60; // reach along the road, and how close two speeds must be (px/s)
export function markTandem(cars){const L=cars.filter(c=>c.drift&&Math.abs(c.slip)>.12).sort((a,b)=>b.s-a.s);for(const c of cars){c.was=c.tan;c.tan=false;c.chain=1}
  for(let i=0;i<L.length;){let j=i;while(j+1<L.length&&L[j].s-L[j+1].s<LINK&&L[j].slip*L[j+1].slip>0&&Math.abs(L[j].sv-L[j+1].sv)<(L[j].was&&L[j+1].was?MATCH*1.7:MATCH)&&(L[j].x-L[j+1].x)**2+(L[j].y-L[j+1].y)**2<36000)j++;
    if(j>i)for(let k=i;k<=j;k++){L[k].tan=true;L[k].chain=j-i+1}i=j+1}}
export const tandemBonus=c=>beside(c)?2.25:c.tan?1.5+.25*(c.chain-2):1;
export function stepScore(c,dt){
  if(c.pop&&(c.pop.t-=dt)<=0)c.pop=null;
  const as=Math.abs(c.slip);if(c.drift&&as>.2&&c.spd>120){const near=1+.8*Math.max(0,(Math.abs(c.lat)-30)/40);c.combo+=c.spd*Math.min(1.1,as)*near*tandemBonus(c)*dt*.9;c.comboT+=dt;c.grace=.75;c.mult=Math.min(5,1+Math.floor(c.comboT/1.3)*.5)}
  else if(c.combo>0&&(c.grace-=dt)<=0){const v=Math.round(c.combo*c.mult);if(v>=100){c.score+=v;c.topCombo=Math.max(c.topCombo,v);let w=null;for(const q of WORDS)if(v>=q[0])w=q;c.pop={txt:w?w[1]:'',jp:w?w[2]:'',v,t:1.6}}c.combo=0;c.mult=1;c.comboT=0}}
// A bump costs a little speed, once per contact: the car that ran into the other pays full, the one that was hit half.
const BUMP=[.035,.055],thud=(a,b,rv)=>{if(rv<18||a.bt||b.bt)return;const f=BUMP[0]+BUMP[1]*Math.min(1,rv/200),late=(a.s??0)<=(b.s??0);for(const[c,w]of[[a,late?1:.5],[b,late?.5:1]]){c.vx*=1-f*w;c.vy*=1-f*w;c.bt=.6}};
export function collide(a,b,events){if(a.air||b.air)return;const dx=b.x-a.x,dy=b.y-a.y;if(dx*dx+dy*dy>6400)return;
  const ra=a.spec.hwid-.4,rb=b.spec.hwid-.4,D=ra+rb,oa=a.spec.hl-ra-3.5,ob=b.spec.hl-rb-3.5; // three circles along each car, at its own size
  for(const p of[-oa,0,oa])for(const q of[-ob,0,ob]){const ax=a.x+Math.cos(a.a)*p,ay=a.y+Math.sin(a.a)*p,bx=b.x+Math.cos(b.a)*q,by=b.y+Math.sin(b.a)*q;let ex=bx-ax,ey=by-ay;const d=Math.hypot(ex,ey);if(d>=D||d<.01)continue;ex/=d;ey/=d;
    const o=(D-d)/2,ma=b.spec.mass/(a.spec.mass+b.spec.mass),mb=1-ma;a.x-=ex*o*ma*2;a.y-=ey*o*ma*2;b.x+=ex*o*mb*2;b.y+=ey*o*mb*2;
    const rv=(a.vx-b.vx)*ex+(a.vy-b.vy)*ey;if(rv>0){const j=rv*1.25;a.vx-=ex*j*ma;a.vy-=ey*j*ma;b.vx+=ex*j*mb;b.vy+=ey*j*mb;thud(a,b,rv);if(rv>50)events?.push({t:'hit',c:a,o:b,p:Math.min(1,rv/260),x:(ax+bx)/2,y:(ay+by)/2})}return}}
// the grid goes by pace, fastest rival in front, so nobody has to come through from behind at the start
export const gridOrder=specs=>specs.map((s,i)=>i).sort((a,b)=>launch(specs[b])-launch(specs[a]));
const launch=s=>s.power+s.top;
// Getting away: for this many seconds everybody keeps to their own side of the road and drives their own race, no chains or pairs.
const AWAY=7,PUNCH=.8; // PUNCH: extra launch at the front
// ---- door to door: who runs beside whom ----
const split=(c,rest)=>{const p=c.pair;c.pair=null;c.rest=rest;if(p?.pair===c){p.pair=null;p.rest=Math.max(p.rest||0,p.ai?1:.3)}};
const join=(a,b)=>{a.pair=b;b.pair=a;a.half=a.lat>=b.lat?1:-1;b.half=-a.half;a.pairT=b.pairT=0;a.boss=!a.ai||b.ai&&a.s>=b.s;b.boss=!a.boss}; // the car in front sets the pace and does not wait
export function pairUp(cars,dt,T){const L=[];for(const c of cars){if(c.pair){c.pairT+=dt;if(c.done||c.pair.done||c.pair.pair!==c||!c.door||Math.abs(c.pair.s-c.s)>(c.ai&&c.pair.ai?190:300))split(c,1)}c.rest=Math.max(0,(c.rest||0)-dt)}
  for(const c of cars)if(c.door&&!c.pair&&!c.done&&!c.rest&&!c.air&&c.s!==undefined&&!(c.age<AWAY))L.push(c);
  for(const h of L)if(!h.ai&&!h.pair){let b=null,bd=260;for(const o of L){const g=Math.abs(o.s-h.s);if(o.ai&&!o.pair&&g<bd){bd=g;b=o}}if(b)join(h,b)}
  const F=L.filter(c=>c.ai&&!c.pair).sort((a,b)=>b.s-a.s);for(let i=0;i+1<F.length;i++){const a=F[i],b=F[i+1];if(a.s-b.s<170&&Math.abs(a.sv-b.sv)<90){join(a,b);i++}}}
export const beside=c=>!!(c.pair&&c.drift&&c.pair.drift&&c.slip*c.pair.slip>0&&Math.abs(c.pair.s-c.s)<62&&Math.min(Math.abs(c.slip),Math.abs(c.pair.slip))>.2);
// ---- computer drivers ----
// They run as a train. Each car tucks in behind the one ahead, on the same line, nose by its rear wheel, and copies
// its angle, so a slide passes down the line. A car only hooks on once its speed matches the car ahead, and lets go when
// it has more pace to give, pulling out to go by. Nobody waits. A player can be any link: leading, in the middle or last.
// agg: 0 polite .. 1 rough. Rough drivers pass anyone sooner, close the door, run door to door and lean on you.
export const makeAI=(skill,seed,agg=0)=>({skill,agg,lean:0,off:((seed*37)%11/5-1)*.35,t:seed*1.7,hb:0,stuck:0});
const FOLLOW=2.4,PACE=.92,TIGHT=.18,REACH=560,GAP=104,TUCK=12,HOLD=.11,PASS=.05,REST=2.5,GOBY=42,WIDE=.6,SIDE=52,LEVEL=8,LOOK=230,CLEAR=56,CHASE=600,KEEP=.05,HOLDL=1.4,HOLDD=1.5; // GAP: centre to centre along the road, a little more in tight bends; TUCK: how far inside the car ahead; HOLD: extra pace a car gives up to stay in line; PASS: extra pace it needs before it pulls out (in a bend, mid-slide, a hair is enough), REST: seconds before it tries again; SIDE: how far off the middle each half of a side-by-side slide runs, LEVEL: how far back the following car settles, LOOK, CLEAR: how far ahead and how wide a lane has to be free, CHASE, KEEP: how hard a car that is behind pushes to keep up, HOLDL, HOLDD: how firmly a sliding car holds that lane
const next=(c,cars,dir)=>{let b=null,bd=REACH;for(const o of cars){if(o===c||o.done)continue;const g=(o.s-c.s)*dir;if(g>0&&g<(b||o.ai?bd:1000)){bd=g;b=o}}return b};
// ---- the regulars at Ebisu ----
// They run in trains, quicker than any rival. Each car keeps to the other half of the road from the one ahead, most of a car
// length back, and matches its speed, so a train slides through a bend as one and never touches. A player ahead who is quick
// enough is joined for a while; anybody else is passed on the side with more room.
// the line a drift train takes: in to the clipping point early in the bend, then out wide with the rear hanging over the far edge.
// Bend just ahead pulls it in, bend already behind pushes it out. Every car takes it at the same place, so each slide and each
// change of direction passes down the train from front to back.
function trail(T){if(T.trail)return T.trail;const n=T.n,k=i=>cl(T.k[T.I(i)]*330,-1,1),a=Math.round(120/T.d),b=Math.round(230/T.d);let L=new Float32Array(n);
  for(let i=0;i<n;i++)L[i]=(k(i+a)*.5-k(i-b)*.44)*T.hw;for(let r=0;r<3;r++){const M=new Float32Array(n);for(let i=0;i<n;i++){let s=0;for(let j=-9;j<=9;j++)s+=L[T.I(i+j)];M[i]=s/19}L=M}return T.trail=L}
// crew: file = one car behind the other on that line. front = the bot ahead in the train (none for its leader), fast = pace, foe = the other driver in a 1v1, chase = who follows
// A player is a link of the train like any other, wherever they drive into it. The car behind them follows them, so a gap opens and
// stays open, and with nobody ahead of them they set the pace. The train never waits for a player behind it, nor for one in the
// middle who loses the car ahead: the cars behind go round and close up. The same goes for a player in front who lifts right off.
// near: px ahead of a car at which it takes notice. gap: car lengths behind a player. lost, lag: this far (px) behind the car ahead
// for this long (s) is not keeping up. crawl, slow: below this speed (px/s) for this long they go past; stop: and at once below this.
// hold: the most the cars in front of a player ease off (share of their pace) while a gap ahead of one who is in the middle stretches.
// cut: share of the next car's speed a player needs to be let in, again: the same for one who has just dropped out. rest: s before that
const LINKS={near:560,gap:1.5,lost:330,lag:1.6,crawl:170,slow:1.5,stop:80,cut:.72,again:.94,rest:1,hold:.1};
function links(tr,T,cars,dt){const L=T.len,B=tr.bots,n=B.length,K=LINKS,off=(a,b)=>(((a.s-b.s)%L)+L*1.5)%L-L*.5;for(const c of B)c.ai.crew.fr=c.ai.crew.front;let hold=0;
  for(const p of cars){if(p.ai||p.done)continue;let z=tr.pl.get(p);if(!z)tr.pl.set(p,z={t:0,lag:0,slow:0,rest:0,cut:K.cut,on:false,log:new Float32Array(T.n)});z.log[p.i]=p.sv;z.rest=Math.max(0,z.rest-dt);
    const d=B.map(c=>off(c,p));let k=z.k??d.filter(v=>v>0).length;while(k<n&&d[k]>20)k++;while(k>0&&d[k-1]<-20)k--;if(k!==z.k){z.k=k;z.on=false;z.t=z.lag=0} // k: how many of the train are ahead
    if(k===n||-d[k]>K.near){z.on=false;z.t=z.lag=z.slow=0;if(k===n&&d[n-1]>K.lost)z.cut=K.cut;continue}
    const a=B[k-1],b=B[k],away=p.age>0&&p.age<6; // getting away from the start: they wait a moment
    z.slow=p.sv<K.crawl&&!away?z.slow+dt*(p.sv<K.stop?5:1):Math.max(0,z.slow-dt*2);z.lag=a&&d[k-1]>K.lost&&p.sv<a.sv+8?z.lag+dt:Math.max(0,z.lag-dt);
    if(z.slow>K.slow||z.lag>K.lag){z.rest=K.rest;z.on=false;z.t=z.slow=z.lag=0;if(a)z.cut=K.again}
    if(!z.on&&!z.rest){z.t=(a?p.sv>(z.cut>K.cut?Math.max(a.sv,b.sv):b.sv)*z.cut&&d[k-1]<K.lost:away||p.sv>K.crawl)?z.t+dt:0;if(z.t>.15){z.on=true;z.cut=K.cut}}
    const q=b.ai.crew;if(z.on&&(q.fr===q.front||off(q.fr,p)>0))q.fr=p;if(z.on&&a)hold=Math.max(hold,cl((d[k-1]-130)/130,0,1)*K.hold)}
  tr.hold=(tr.hold||0)+(hold-(tr.hold||0))*Math.min(1,dt*1.5)}
const BAND=1.1,SOFT=60,FIRM=2.6,LOG=.1; // the train's rubber band: pull per px of gap, the most it ever pulls (px/s), and the push back when too close
function crew(ai,c,T,cars,own,bendy,bend,dt){
  const q=ai.crew,L=T.len,W=T.hw*.56,to=o=>(((o.s-c.s)%L)+L*1.5)%L-L*.5,pace=Math.min(bendy*q.fast,c.spec.top*(1+(c.cu||0))*.97);let vs=pace,push=1.3,lane=(q.side||1)*T.hw*.44,m=null;
  q.slim=Math.max(0,(q.slim||0)-dt);q.pace=pace;if(q.train?.bots[0]===c)links(q.train,T,cars,dt);const fr=q.train?q.fr:q.front;
  const follow=(o,gap,most)=>{const g=to(o);m=o;return Math.min(Math.max(o.sv,80)+cl((g-gap)*2.6,-110,120),pace*most)};
  if(q.foe){const o=q.foe,g=to(o);ai.sd=ai.sd||(o.lat>0?-1:1);if(Math.abs(o.lat)>16)ai.sd=-Math.sign(o.lat);
    if(q.chase){lane=cl(o.lat+ai.sd*66,-W,W);const near=Math.abs(lane-o.lat)<46;vs=follow(o,near?Math.max(112,q.gap):q.gap,1.16);if(g<20)vs=Math.min(vs,o.sv-30)}
    else if(g<-q.wait)vs=Math.max(pace*.62,Math.min(pace,o.sv+30-(-g-q.wait)*.3))} // wait for a partner who has dropped off
  else{
    if(q.file&&!fr){q.ease=(q.ease??1)+(1-(q.ease??1))*Math.min(1,dt*.9);vs=Math.min(vs,q.cap)*(1-(q.train?.hold||0))} // the leader holds back on the straights, so the train stays whole. It waits for nobody
    if(q.file){if(fr?.ai)q.ease=fr.ai.crew.ease??1;q.loose??=c.loose;c.loose+=(q.loose*(1-1.9*(1-Math.min(1,q.ease)))-c.loose)*Math.min(1,dt*2)} // slower, with looser tyres, is just as sideways
    if(q.file&&!q.front)(q.log??=new Float32Array(T.n))[c.i]=c.sv;if(q.file)lane=trail(T)[T.I(c.i+Math.round(c.spd*.3/T.d))];
    if(fr&&q.file){const o=fr,len=c.spec.hl+o.spec.hl,g=to(o),gp=o.ai?q.gap:LINKS.gap;let r=o,G=g,W0=gp*len;while(r.ai?.crew.fr){const f=r.ai.crew.fr;W0+=(f.ai?r.ai.crew.gap:LINKS.gap)*(r.spec.hl+f.spec.hl);G+=(((f.s-r.s)%L)+L*1.5)%L-L*.5;r=f}m=o;
      // a rubber band. The whole train keeps the leader's rhythm (its speed now, and its speed when it was at this spot), so nothing
      // builds up down the line; on top comes a gentle pull that grows with the gap, firm only when too close.
      const was=(r.ai?r.ai.crew.log:q.train.pl.get(r).log)?.[c.i]||r.sv,near=G<W0*2+400,e=(g-gp*len)*.5+(near?G-W0:g-gp*len)*.5,h=g-gp*len*.86;let v=near?Math.max(80,r.sv*(1-LOG)+was*LOG):Math.max(o.sv,80);if(!r.ai)v=Math.min(v,pace*1.08);
      const pull=e>0?SOFT*(1-Math.exp(-e*BAND/SOFT)):Math.max(-70,e*BAND);q.pull=(q.pull||0)+(pull-(q.pull||0))*Math.min(1,dt*2.5);vs=Math.min(v+q.pull,pace*1.3);if(h<0)vs=Math.min(vs,o.sv+(o.ai||Math.abs(o.lat-c.lat)<50?h*FIRM:Math.max(h*FIRM,-SOFT)));push=1.6; // a player alongside gets the gap opened gently
      if(!o.ai)q.ease=(q.ease??1)+(cl(vs/pace,.76,1.05)-(q.ease??1))*Math.min(1,dt*.9)}
    else if(q.front){const o=q.front;lane=-Math.sign(o.ai?.crew?.now||o.lat||1)*T.hw*.44;const alone=Math.abs(o.lat-c.lat)<46;vs=follow(o,alone?118:84,1.14);push=1.6}
    else{let g=L;for(const o of cars)if(o.ai?.crew&&o!==c&&o.ai.crew.id!==q.id){const d=((o.s-c.s)%L+L)%L;g=Math.min(g,d)}vs*=1+cl((g/L-.42)*.4,-.12,.06)} // keep the trains apart
    for(const o of cars){if(o.ai||o.done)continue;const g=to(o);if(g<-150||g>620)continue;
      if(q.train){const z=q.train.pl.get(o);if(g<0||z?.on||z&&q.train.bots[z.k]!==c&&q.train.bots[z.k]?.ai.crew.fr===o){const w=cl((105-Math.abs(g))/35,0,1);if(!w){q.by=0;continue}if(!q.by)q.by=Math.sign(c.lat-o.lat)||1;lane+=(cl(o.lat+q.by*78,-T.hw*.72,T.hw*.72)-lane)*w;if(w>.5)q.slim=.3;continue}} // in the train: only make room while level with it
      const at=o.lat+cl((o.vy*T.tx[o.i]-o.vx*T.ty[o.i])*.35,-45,45);if(!q.by||Math.abs(g)>62&&q.by*at>22)q.by=at>0?-1:1;lane=at+q.by*80; // at: where they are heading
      if(Math.abs(lane)>T.hw*.78)lane=q.by*T.hw*.78;if(Math.abs(g)<150)q.slim=.3;
      if(g>40&&g<150&&Math.abs(o.lat-c.lat)<50)vs=Math.min(vs,Math.max(60,o.sv+(g-100)*1.6))}} // no room yet: do not hit them
  // nobody hits the car in front, whoever it is
  for(const o of cars){if(o===c||o.done||q.file&&o===q.front)continue;const g=to(o);if(g>30&&g<120&&Math.abs(o.lat-c.lat)<44)vs=Math.min(vs,o.sv+(g-98)*1.8);
    if(Math.abs(g)<80&&!q.file&&o.ai?.crew&&Math.abs(o.lat-c.lat)<46)lane=cl(lane+Math.sign(c.lat-o.lat||q.side||1)*14,-T.hw*.66,T.hw*.66)}
  q.now=lane;return{lane,vs,push,m}}
export function drive(ai,c,T,cars,lead,dt){
  ai.t+=dt;c.assist=1;const s=c.spec,G=T.c.grip||1,g=G+(1-G)*s.awd*.45,rg=Math.sqrt(g),d=T.d;
  if(c.s===undefined){c.s=c.prog*d;c.sv=0}
  const pal=c.door&&c.pair||null;let m=next(c,cars,1);const ahead=n=>T.k[T.I(c.i+Math.round(c.spd*n/d))],k0=T.k[T.I(c.i+1)],k1=ahead(.16),k2=ahead(.42),k3=ahead(.7),bend=Math.abs(k1)>1/900?k1:Math.abs(k2)>1/700&&(!c.drift||k2*c.side>0)?k2:0;
  const straight=!bend&&Math.abs(k3)<1/900&&Math.abs(ahead(1.1))<1/900;
  // the pull of the chain: hardly there on straights and kinks, full in sweepers and hairpins, and not at all while getting away
  let turnK=0;for(const t of[0,.3,.6,.9])turnK=Math.max(turnK,Math.abs(ahead(t)));const away=cl((c.age-AWAY)/3,0,1),want0=cl((turnK-1/1000)*1500,0,1)*away;if(ai.tie===undefined)c.lane=c.lat; // pull away straight ahead
  ai.tie=(ai.tie||0)+cl(want0-(ai.tie||0),-dt*.4,dt*2.5);const tie=ai.tie;ai.home??=Math.sign(c.lat||1);
  // pace, measured along the centreline so inside and outside cars stay level
  const j=T.I(c.i+3),lvl=.79+.09*ai.skill,rub=lead&&lead.s>c.s?cl((lead.s-c.s)/500,0,1)*.02:0;let vs=T.vmax[j]*PACE*lvl*rg*Math.sqrt(s.slide/570)*(1+rub*away);
  vs*=1-TIGHT*cl((Math.max(Math.abs(k0),Math.abs(k1),Math.abs(k2))-1/240)*300,0,1); // hairpins and tight S-bends want patience
  vs*=1+(c.cu||0);const bendy=vs,own=Math.min(vs,s.top*(1+(c.cu||0))*(.91+.06*ai.skill));
  // hook on to the car ahead once the speeds match; let go when it is holding us up or pulling away
  const f=pal?null:m,gapF=f?f.s-c.s:0;if(ai.on&&(ai.on!==f||tie<.12))ai.on=null;if(pal)ai.go=null;
  if(f){const patient=(f.ai?HOLD:HOLD+.18*Math.max(0,1-ai.skill))*(1-.5*ai.agg),slow=own>f.sv*(1+patient)+8,lost=gapF>330||f.sv>c.sv+150;
    // quicker than the car ahead? pull out and pass, mid-slide or not, as long as the lane beside it is empty
    ai.rest=Math.max(0,(ai.rest||0)-dt);const need1=bend?.012:PASS,may=f.ai||ai.agg>.15||bend,quick=may&&gapF<200&&own>f.sv*(1+need1*(1-.6*ai.agg))+(bend?1:3);ai.q=quick?(ai.q||0)+dt:Math.max(0,(ai.q||0)-dt*.6);
    if(!ai.go&&c.age>2.5&&may&&ai.q>(bend?.2:.45)-(bend?.1:.25)*ai.agg&&!ai.rest){const sd=f.lat>0?-1:1,clear=x=>cars.every(o=>o===c||o===f||o.done||Math.abs(o.s-c.s)>190||(o.lat-f.lat)*x<34+30*ai.agg);
      const sB=bend?Math.sign(bend):sd,side=Math.abs(f.lat)>T.hw*.22?sd:sB;const x=clear(side)?side:clear(-side)&&-side*f.lat<T.hw*.2?-side:0;if(x){ai.go=f;ai.by=x;ai.goT=9;ai.on=null;ai.bad=ai.ok=0}}
    if(ai.on){ai.bad=slow||lost?(ai.bad||0)+dt:Math.max(0,(ai.bad||0)-dt*2);if(ai.bad>1.6){ai.on=null;ai.bad=0;ai.rest=.4}}
    else if(!ai.go){ai.ok=tie>.35&&gapF<300&&!slow&&Math.abs(f.sv-c.sv)<45?(ai.ok||0)+dt:0;if(ai.ok>.25){ai.on=f;ai.ok=0;ai.bad=0}}}
  if(ai.go){const o=ai.go;if(o.done||c.s>o.s+GAP*.85||c.s<o.s-260||(ai.goT-=dt)<0||own<o.sv-40){if(o.ai&&c.s>o.s)o.ai.rest=Math.max(o.ai.rest||0,1.5);ai.go=null;ai.q=0;ai.rest=REST*(1-.6*ai.agg);ai.by=0}}
  m=ai.on;const by=ai.go||(!m&&f&&gapF<240&&own>f.sv-10?f:null); // free and quicker: go by
  // which line to take

  // on their own they spread over the road: a side each while getting away, then lanes of their own that close up for the bends
  const own2=ai.home*.44*(1-away)+ai.off*.9*away;let lane=T.line[T.I(c.i+8)]*.45*(1-.6*(1-away))+own2*T.hw*(1-.8*tie);
  // side by side: whoever follows takes the other half of the road from the car it follows, and a car that is followed keeps to its own
  const half=Math.min(SIDE,T.hw*.56),mm=m||(!pal&&f&&gapF<230?f:null);
  // a quicker player coming up behind: file in behind the car ahead, so two cars never wall off the road
  ai.op=cars.some(o=>!o.ai&&!o.done&&c.s-o.s>-50&&c.s-o.s<220&&o.sv>c.sv+3)?1.3:Math.max(0,(ai.op||0)-dt);const open=ai.op>0&&mm&&mm.ai;
  if(open){ai.sd=mm.ai.sd||Math.sign(mm.lat||1);lane+=(ai.sd*half-lane)*Math.max(tie,.7)}
  else if(mm){const o=mm.ai?.sd||(Math.abs(mm.lat)>14||!ai.sd?Math.sign(mm.lat||1):-ai.sd);ai.sd=-o;const to=mm.ai?ai.sd*half:cl(mm.lat+ai.sd*half*2,-T.hw*.6,T.hw*.6);lane+=(to-lane)*tie}
  else if(!pal&&cars.some(o=>o.ai&&(o.ai.on===c||o.s<c.s&&c.s-o.s<230))){ai.sd=ai.sd||Math.sign(c.lat||1);lane+=(ai.sd*half-lane)*tie}else ai.sd=0;
  for(const o of cars)if(!o.ai&&o!==m&&!o.done&&Math.abs(o.s-c.s)<170&&Math.abs(o.lat-c.lat)>24)lane=cl(lane-Math.sign(o.lat-c.lat)*T.hw*.34*(1-ai.agg),-T.hw*.6,T.hw*.6); // a player is coming past: leave them a lane
  if(by){if(!ai.by)ai.by=by.lat>0?-1:1;lane=cl(by.lat+ai.by*78,-T.hw*WIDE,T.hw*WIDE);if(Math.abs(lane-by.lat)<50&&!ai.go)ai.by=-ai.by}else ai.by=0;
  for(const o of cars)if(o.ai&&o.ai.go===c)lane=cl(lane-o.ai.by*T.hw*.42,-T.hw*.5,T.hw*.5); // being passed: hold to our half
  if(ai.agg>.3){ // rough: lean on a car door to door for a moment, then back off; close the door on a player coming up behind
    ai.lean-=dt;if(ai.lean<-(4.2-2.6*ai.agg))ai.lean=.55+.5*ai.agg;let near=null,back=null;
    for(const o of cars){if(o===c||o.done)continue;const g=o.s-c.s,w=Math.abs(o.lat-c.lat);if(Math.abs(g)<62&&w<115&&(!o.ai||ai.agg>.6&&!ai.go&&o.ai.go!==c)&&(!near||!o.ai))near=o;if(!o.ai&&g<-70&&g>-230&&o.sv>c.sv-8)back=o}
    if(near&&ai.lean>0&&!(ai.go&&ai.go!==near)&&Math.max(Math.abs(k0),Math.abs(k2))<1/260)lane=cl(near.lat+Math.sign(c.lat-near.lat||1)*(near.ai?34:18),-T.hw*.66,T.hw*.66);
    else if(back&&!by)lane=cl(lane+(back.lat-lane)*.75*ai.agg,-T.hw*.6,T.hw*.6)}
  // the lane it wants is taken by a slower car just ahead: use a free one instead of lifting
  let shut=1;if(!pal){const lead1=x=>{let g=1e9;for(const o of cars){if(o===c||o.done)continue;const a=o.s-c.s;if(a>-55&&a<LOOK&&Math.abs(o.lat-x)<CLEAR&&(a<60||o.sv<own+12))g=Math.min(g,Math.max(0,a))}return g},here=lead1(lane);
    if(here<LOOK){let b=lane,bg=here+30;for(const u of[-.52,.52,0,-.66,.66]){const x=u*T.hw,g=Math.min(LOOK,lead1(x))-Math.abs(x-c.lat)*.35;if(g>bg){bg=g;b=x}}lane=b}
    shut=cl((Math.min(lead1(lane),lead1(c.lat))-95)/60,0,1)} // shut: 0 with somebody right in front: no extra push then
  let tight=false;if(pal){const lim=T.hw*.64;if(pal.ai)lane=c.half*Math.min(SEP/2,T.hw*.56);else{lane=cl(pal.lat+c.half*SEP,-lim,lim);tight=Math.abs(lane-pal.lat)<46} // no room beside a player in the middle of the road: tuck in by the rear wheel
    if(ai.agg>.3&&!pal.ai&&ai.lean>0&&!bend)lane=cl(pal.lat+c.half*(SEP-26*ai.agg),-lim,lim)}
  const move=(90+70*ai.agg)*(pal?1.35:1+.6*tie);c.lane=(c.lane||0)+cl(lane-(c.lane||0),-dt*move,dt*move);
  vs=own;let push=1;if(ai.go){vs=Math.max(own,Math.min(ai.go.sv+GOBY*(1+.7*ai.agg),bendy*(1.12+.05*ai.agg),s.top*(1.04+(c.cu||0))));push=1.35}
  if(pal){ // level with the partner; in a bend the inside car sits a touch back, so both can hang the tail out
    const e=tight?-70:bend?-STAG*Math.sign(bend)*c.half:0,off=pal.s+e-c.s;
    if(pal.ai&&c.boss){vs=Math.min(own+cl(off*2,0,60),bendy*(1.08+.14*ai.skill),Math.max(s.top,pal.spec.top)*1.08);push=1+cl(off/40,0,1)*.5}else{vs=Math.min(pal.sv+cl(off*FOLLOW,-80,80),bendy*(1.1+.14*ai.skill),Math.max(s.top,pal.spec.top)*1.08);push=1.15+cl(off/60,0,1)*.4}
    const fed=own>pal.sv*(1+.03*(1-.5*ai.agg))+2;ai.fed=fed?(ai.fed||0)+dt:Math.max(0,(ai.fed||0)-dt);if(ai.fed>.8&&c.pairT>2.5){split(c,3);ai.fed=0;ai.go=pal;ai.by=c.half;ai.goT=6}} // quicker: drive on past, slide or no slide
  else if(m){const gap=gapF,apart=cl((Math.abs(m.lat-c.lat)-40)/24,0,1),room=apart>.5?LEVEL:GAP;const want=m.sv+cl((gap-room)*FOLLOW,-90,60+40*ai.skill);
    vs=Math.min(want,bendy*(1.08+.14*ai.skill),Math.max(s.top,m.spec.top)*1.08);vs=own+(vs-own)*tie*shut;push=1+(.1+cl((gap-room)/60,0,1)*(.3+.2*ai.skill))*tie}
  else if(f&&!f.ai&&gapF>150&&gapF<900){vs=Math.max(vs,Math.min(f.sv+cl((gapF-120)*.8,0,30+60*ai.skill),bendy*(1.08+.14*ai.skill),Math.max(s.top,f.spec.top)*1.08));push=1.15+.35*ai.skill} // chase a player down
  if(away<1){const lead0=Math.max(0,1-cars.filter(o=>o!==c&&o.s>c.s).length/5)*(1-away);vs*=1+PUNCH*.2*lead0;push*=1+PUNCH*lead0; // the front of the grid launches hardest, the rest let the car ahead get clear
    vs=Math.min(vs,own*(1+PUNCH*.2*lead0))}
  // keep up with whoever leads: the further back, the harder it pushes. And never below its own pace for the sake of another car
  {let L=c.s;for(const o of cars)if(!o.done&&o.s>L)L=o.s;const back=cl((L-c.s-90)/CHASE,0,1)*shut*away;vs=Math.max(vs,own,Math.min(own*(1+KEEP*(.4+.6*ai.skill)*back),bendy*(1+KEEP)));push=Math.max(push,1+.4*back);
    // boxed in with a bumper right in front: match its speed rather than hit it
    let q=null;for(const o of cars){const g=o.s-c.s;if(o!==c&&!o.done&&g>45&&g<125&&Math.abs(o.lat-c.lat)<50&&(!q||o.s<q.s))q=o}
    if(q&&!(ai.agg>.6&&!q.ai))vs=Math.min(vs,Math.max(q.sv+(q.s-c.s-96)*1.5,own*.95))}
  if(ai.crew){const q=crew(ai,c,T,cars,own,bendy,bend,dt);ai.cl=(ai.cl??c.lat)+cl(q.lane-(ai.cl??c.lat),-dt*190,dt*190);c.lane=ai.cl;vs=q.vs;push=q.push;m=q.m;ai.sd=ai.sd||1}
  ai.lift=vs<own*.985; // for the tests: held below its own pace by another car
  const v=Math.max(60,vs*Math.max(.55,1-k0*c.lat)),over=c.spd-v;
  const inp={steer:0,gas:over<-6?push:over<10?.7:over<26?.4:0,brake:over>26?cl((over-16)/90,0,1):0,hb:false};
  if(ai.crew?.file){inp.gas=cl(.62-over*.035,0,push);inp.brake=cl((over-14)/90,0,1)} // the train works its pedals smoothly
  const mateGo=m&&m.drift&&m.s-c.s<155&&bend;
  if(bend&&c.spd>125&&Math.abs(c.slip)<1.2&&(c.drift||Math.abs(k1)>1/1200||mateGo)){ // slide: choose an angle, let the gyro hold it
    const sd=Math.sign(bend),K=Math.max(k1*sd,k2*sd*.8,0),want=c.door?need(c,c.spd*K):Math.asin(Math.min(c.loose?.86:.9,c.spd*K/slick(c))),err=(c.lat-c.lane)*sd/T.hw,drift=(c.vx*-T.ty[c.i]+c.vy*T.tx[c.i])*sd/Math.max(120,c.spd); // err +: too far inside, drift +: heading further in
    let ang=cl(want+(c.door?.09:ai.crew?ai.crew.slim?0:ai.crew.hang??.14:.05)-err*(ai.sd||pal?HOLDL:.45)-drift*(ai.sd||pal?HOLDD:.9),c.door?.24:.17,c.door?1.02:c.loose?1.08:.8);if(pal&&pal.drift&&pal.slip*sd<0)ang=ang*.75+cl(Math.abs(pal.slip),.24,1)*.25;if(m&&!ai.crew?.file&&m.drift&&m.slip*sd<0&&m.s-c.s<160)ang=ang*.6+cl(Math.abs(m.slip),.17,c.loose?1.05:.8)*.4; // copy the angle of the car ahead
    inp.slip=ang;inp.steer=sd*.5;
    if(!c.drift||c.side!==sd){inp.steer=sd*(c.drift?1:.3);if(c.drift)inp.slip=undefined;else inp.hb=true}
    if(c.drift){inp.gas=Math.max(inp.gas,over<40?.45:.35);inp.brake*=.6}
  }else{const look=5+Math.round(c.spd/d*.3),q=T.I(c.i+look),tx=T.x[q]-T.ty[q]*c.lane,ty=T.y[q]+T.tx[q]*c.lane,va=c.spd>60?Math.atan2(c.vy,c.vx):c.a;
    const e=wrap(Math.atan2(ty-c.y,tx-c.x)-(c.drift?c.a*.45+(c.a+wrap(va-c.a))*.55:c.a));inp.steer=cl(e*2.6,-.8,.8)}
  ai.stuck=c.spd<25?ai.stuck+dt:0;if(ai.stuck>1.2){inp.gas=0;inp.brake=1;inp.hb=false;inp.steer*=-1;if(ai.stuck>2)ai.stuck=0}
  return inp}
