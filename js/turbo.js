// What a turbo does with its pressure when the throttle snaps shut: on every upshift, and when a rev is let go.
// blow: a blow-off valve dumps it in one breath (psshh). flutter: there is no valve, or it is too small, so the air is chopped by
// the compressor on its way back out (stu-tu-tu). Only turbocharged cars are listed; the Hellcat is supercharged and has neither.
// len: seconds; hi, lo: where the rush of air starts and ends, Hz; q: how whistly; tone: the wheel spinning down, Hz and level;
// rate: flutters a second at the start and the end; body: the thump in each one; twin: seconds until the second turbo's valve.
export const TURBO={
 rps13:{kind:'flutter',len:.62,hi:2700,lo:1500,q:1.5,rate:[25,13],body:520,tone:[2300,.10],vol:.95},  // small turbo, no valve at all
 s15:  {kind:'blow',len:.44,hi:4300,lo:1700,q:1.0,tone:[3600,.10],vol:1},                              // crisp aftermarket valve
 fd3s: {kind:'blow',len:.32,hi:5600,lo:2300,q:1.3,tone:[4700,.13],twin:.085,vol:1},                    // two turbos, two quick breaths
 jza80:{kind:'blow',len:.88,hi:3300,lo:800,q:.8,tone:[2500,.16],vol:1.12},                             // one big turbo, long and deep
 r32:  {kind:'flutter',len:.55,hi:3300,lo:1900,q:1.7,rate:[31,17],body:680,tone:[3000,.12],vol:.95},   // twins chattering, fast and light
 r34:  {kind:'blow',len:.52,hi:4700,lo:1400,q:.9,tone:[3900,.12],twin:.045,vol:1.05},                  // twins through big valves
 evo6: {kind:'flutter',len:.78,hi:2300,lo:1100,q:1.3,rate:[21,9.5],body:400,tone:[2000,.12],vol:1.1},  // big rally turbo, slow and heavy
 gc8:  {kind:'blow',len:.58,hi:3000,lo:1250,q:2.1,tone:[2900,.22],vol:1},                              // whistles as it lets go
 ant10:{kind:'blow',len:.30,hi:6800,lo:3200,q:1.9,tone:[5200,.24],vol:.9},                             // little kit turbo, a sharp chirp
};
const TAU=Math.PI*2,rnd=s=>()=>{s=s+0x6d2b79f5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/2147483648-1};
// one release at full boost. take: 0, 1, 2 are slightly different, so two shifts running never sound copied
export function release(id,sr,take=0){const p=TURBO[id];if(!p)return null;const R=rnd(take*977+id.length*131+id.charCodeAt(0)*7),off=(p.twin||0),n=Math.ceil((p.len+off+.05)*sr),d=new Float32Array(n),vary=1+(take-1)*.035;
  const voice=(at,k,m)=>{let lo=0,bp=0,lo2=0,bp2=0,air=0,air2=0,ph=0,beat=0,b2=0,turb=0;for(let i=Math.round(at*sr);i<n;i++){const t=(i/sr-at),u=Math.min(1,t/p.len),f=p.lo+(p.hi-p.lo)*Math.exp(-u*3.2);
      // two bandpass filters in a row, following the pressure down
      const g=Math.min(1.2,2*Math.sin(Math.PI*Math.min(f*m*vary,sr*.2)/sr)),z=1/p.q,x=R();lo+=g*bp;bp+=g*(x-lo-z*bp);lo2+=g*bp2;bp2+=g*(bp-lo2-z*1.4*bp2);air+=(1-Math.exp(-TAU*f*1.0/sr))*(bp2-air);air2+=(1-Math.exp(-TAU*f*1.3/sr))*(air-air2);
      turb+=(R()-turb)*.004;let e;
      if(p.kind==='blow'){e=(1-Math.exp(-t*420))*(Math.exp(-u*3.6)+.35*Math.exp(-Math.pow((u-.16)/.13,2)))*(1+turb*5)*Math.min(1,(1-u)*6)}
      else{const r=p.rate[0]+(p.rate[1]-p.rate[0])*Math.sqrt(u);beat+=r*vary/sr;if(beat>=1){beat-=1;b2=0}b2+=1/sr;e=(1-Math.exp(-b2*900))*Math.exp(-b2*r*2.7)*Math.exp(-u*1.9)*Math.min(1,(1-u)*5)}
      // the wheel: a falling whistle, and for flutter a soft knock on every beat
      ph+=p.tone[0]*vary*m*(p.kind==='blow'?1-.62*u:1-.35*u)/sr;const w=Math.sin(TAU*ph)+.35*Math.sin(TAU*2*ph),kn=p.body?Math.sin(TAU*p.body*b2)*Math.exp(-b2*38)*(1-Math.exp(-b2*900))*.22*Math.exp(-u*1.6)*Math.min(1,(1-u)*5):0;
      d[i]+=k*(air2*1.6*e+w*p.tone[1]*e*.55+kn)}};
  voice(0,1,1);if(off)voice(off,.8,1.09);
  // the same loudness for every car: the loudest twentieth of a second is brought to one level
  const W=Math.round(sr*.05);let s=0,top=0;for(let i=0;i<n;i++){s+=d[i]*d[i];if(i>=W)s-=d[i-W]*d[i-W];if(s>top)top=s}const k=.2*p.vol/Math.sqrt(top/W);for(let i=0;i<n;i++)d[i]=Math.tanh(d[i]*k*1.05)/1.05;return d}
// When it lets go: one call a frame per car, answers how hard (0 for nothing). An upshift under boost, or the gas let go.
export function valve(id){let gear=0,gas=0,held=0,rest=0;if(!TURBO[id])return()=>0;
  return(c,dt)=>{rest-=dt;const up=gear&&c.gear>gear,off=gas>.6&&c.gas<.3,b=Math.max(c.boost,held);held=Math.max(c.boost,held-dt*3);gear=c.gear;gas=c.gas;
    if(!(up||off)||rest>0||b<.3)return 0;rest=.16;return Math.min(1,.35+.65*b)}}
