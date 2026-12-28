// What a turbo does with its pressure when the throttle snaps shut: on every upshift, and when a rev is let go. Everything is
// synthesised; the shapes and numbers were measured from recordings of real cars.
// pull: a sequential valve. A whistle as it cracks open, a second breath when the big valve follows, then a rush that fades.
// push: a big valve that opens at once and holds a level roar until it snaps shut.
// flutter: no valve. The air chops back through the compressor: chu, chu, chu, slow at first and quicker as it dies.
// Only turbocharged cars are listed; the Hellcat is supercharged and has neither.
// len: seconds; hold: how long it lasts on a shift, before the gas comes back; whistle: from Hz, to Hz, seconds, level;
// tilt: brighter or darker, dB an octave; twin: seconds until the second turbo's valve; gap: seconds between beats, first and
// last; chu: where each beat starts and ends, Hz.
export const TURBO={
 rps13:{kind:'flutter',len:.95,hold:.55,gap:[.125,.075],chu:[860,560],tilt:.5,vol:1},                      // small turbo: quicker and higher
 s15:  {kind:'pull',len:1.0,hold:.45,whistle:[6100,6900,.10,1.3],tilt:0,vol:1},                            // the textbook sequential valve
 fd3s: {kind:'pull',len:.72,hold:.4,whistle:[7000,7900,.07,1.1],tilt:1.3,twin:.09,vol:1},                  // two turbos, two breaths
 jza80:{kind:'push',len:1.45,hold:.5,whistle:[6700,6000,.10,1.2],tilt:-.6,vol:1},                          // big single, long level roar
 r32:  {kind:'flutter',len:1.15,hold:.62,gap:[.15,.09],chu:[765,480],tilt:0,vol:1.05},                     // the real thing, as measured
 r34:  {kind:'push',len:1.1,hold:.42,whistle:[7300,6700,.07,.9],tilt:.5,twin:.03,vol:1},                   // twins, brighter and shorter
 evo6: {kind:'flutter',len:1.3,hold:.7,gap:[.175,.105],chu:[640,390],tilt:-.6,vol:1.1},                    // big rally turbo: slow and heavy
 gc8:  {kind:'pull',len:1.2,hold:.5,whistle:[5200,5900,.15,1.7],tilt:-.8,vol:1},                           // whistles longer and lower
 ant10:{kind:'pull',len:.6,hold:.34,whistle:[7600,8600,.07,1.5],tilt:1.2,vol:.9},                          // little kit turbo, a sharp chirp
};
// loudness by band, dB, as measured: when it opens and once it flows
const BAND=[630,1000,1600,2500,4000,6300,10000],TONE={pull:[[-30,-12,-7,-4,-3,-2,-6],[-25,-5,-3,-1,0,-2,-6]],push:[[-30,-20,-11,-3,0,-1,-8],[-12,-6,-3,0,0,-4,-13]],flutter:[[-11,-6,-11,-7,-3,-2,-1],[-11,-6,-9,-5,-2,-2,-2]]};
const TAU=Math.PI*2,rnd=s=>()=>{s=s+0x6d2b79f5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/2147483648-1},hump=(t,at,w)=>Math.exp(-(((t-at)/w)**2));
export const RATE=32000; // samples a second: enough for all of it, and a third less work for a phone
// when each beat of a flutter falls, with its loudness
export function beats(p,R){const o=[];let t=.03;for(let k=0;t<p.len-.08;k++){const u=t/p.len;o.push([t,(k?1:.85)*(1-.78*u)*(1+.07*R())]);t+=(p.gap[0]+(p.gap[1]-p.gap[0])*Math.min(1,u*1.15))*(1+.05*R())}return o}
// one release at full boost. take: 0, 1, 2 are slightly different, so two shifts running never sound copied
export function release(id,sr=RATE,take=0){const p=TURBO[id];if(!p)return null;const R=rnd(take*977+id.length*131+id.charCodeAt(0)*7),off=p.twin||0,n=Math.ceil((p.len+off+.03)*sr),d=new Float32Array(n),vary=1+(take-1)*.03,fl=p.kind==='flutter';
  const voice=(at,k,m)=>{const B=BAND.filter(f=>f*m<sr*.42),N=B.length,g0=[],g1=[],c0=[],c1=[],c2=[],z=new Float64Array(N*4);
    B.forEach((f,i)=>{const w=TAU*f*m/sr,a=Math.sin(w)/3.4,q=1+a;c0.push(a/q);c1.push(-2*Math.cos(w)/q);c2.push((1-a)/q);const t=p.tilt*Math.log2(f/2500),e=Math.sqrt(1000/f)*2.6*(i%2?-1:1);g0.push(e*10**((TONE[p.kind][0][i]+t)/20));g1.push(e*10**((TONE[p.kind][1][i]+t)/20))});
    const hit=fl?beats(p,R):null;let h=0,ph=0,ph2=0,sl=0,fa=0,wob=0;
    for(let i=Math.round(at*sr),j=0;i<n;i++,j++){const t=j/sr,u=t/p.len;if(u>=1)break;const x=R();
      let e,mix,tone=0;sl+=(R()-sl)*.003;fa+=(R()-fa)*.02;wob+=(R()-wob)*.004;const rough=1+sl*5+fa*1.6;
      if(fl){while(h<hit.length-1&&t>=hit[h+1][0]-.028)h++;const[b,l]=hit[h],s=t-b,r=s<0?Math.max(0,1+s/.028):Math.exp(-s/.036),o=s+.012,f=o>0?Math.min(1,o/.07):0;e=l*(r*r*(3-2*r)*.9+.1*(1-u));mix=u;
        if(o>0&&o<.12){const F=(p.chu[0]+(p.chu[1]-p.chu[0])*f)*vary*(1-.16*u);ph+=F/sr;ph2+=F*(1.84+.3*f)/sr;tone=l*Math.min(1,o/.012)*Math.exp(-Math.max(0,o-.035)/.018)*(.46*Math.sin(TAU*ph+.8*Math.sin(TAU*ph))+.27*Math.sin(TAU*ph2))*(1+fa*3)}else ph=ph2=0}
      else{const[a,b,s,l]=p.whistle,v=Math.min(1,t/s);mix=Math.min(1,t/.13);
        e=p.kind==='pull'?(1-Math.exp(-t/.003))*(1-.42*hump(t,.058*vary,.02)+.12*hump(t,.1*vary,.025))*Math.exp(-u*2.7):(1-Math.exp(-t/.007))*(.7+.3*Math.exp(-t/.05)-.32*u);e*=Math.min(1,(1-u)*(p.kind==='push'?14:5));
        ph+=(a+(b-a)*v)*vary*m*(1+wob*.12)/sr;tone=l*.36*Math.sin(TAU*ph)*Math.min(1,t/.008)*(t<s?1:Math.exp(-(t-s)/.022))*(.75+fa*4)}
      let y=0;for(let q=0;q<N;q++){const o=q*4,A=c0[q],b1=c1[q],b2=c2[q];let v=A*x+z[o];z[o]=z[o+1]-b1*v;z[o+1]=-A*x-b2*v;const w=A*v+z[o+2];z[o+2]=z[o+3]-b1*w;z[o+3]=-A*v-b2*w;y+=w*(g0[q]+(g1[q]-g0[q])*mix)}
      d[i]+=k*(y*e*rough+tone)}};
  voice(0,1,1);if(off)voice(off,.75,1.07);
  // the same loudness for every car: the loudest twentieth of a second is brought to one level
  const W=Math.round(sr*.05);let s=0,top=0;for(let i=0;i<n;i++){s+=d[i]*d[i];if(i>=W)s-=d[i-W]*d[i-W];if(s>top)top=s}const k=.2*p.vol/Math.sqrt(top/W);for(let i=0;i<n;i++)d[i]=Math.tanh(d[i]*k*1.05)/1.05;return d}
// When it lets go: one call a frame per car. Answers null, or how hard and for how many seconds. An upshift under boost is cut
// off when the gas comes back; with the gas let go it runs right out.
export function valve(id){const p=TURBO[id];let gear=0,gas=0,held=0,rest=0;if(!p)return()=>null;
  return(c,dt)=>{rest-=dt;const up=gear&&c.gear>gear,off=gas>.6&&c.gas<.3,b=Math.max(c.boost,held);held=Math.max(c.boost,held-dt*3);gear=c.gear;gas=c.gas;
    if(!(up||off)||rest>0||b<.3)return null;rest=.16;return[Math.min(1,.35+.65*b),off?9:p.hold]}}
