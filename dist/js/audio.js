// Everything you hear is synthesised: engines, tyres, impacts and a small eurobeat sequencer.
let ac,master,mus,sfx,noiseBuf,voices=[],tm=null;export const vol={music:true,sfx:true};
export function unlock(){if(ac){if(ac.state==='suspended')ac.resume().catch(()=>{});return}
  try{ac=new(window.AudioContext||window.webkitAudioContext)()}catch{return}
  master=ac.createDynamicsCompressor();master.connect(ac.destination);mus=ac.createGain();mus.gain.value=vol.music?.26:0;mus.connect(master);sfx=ac.createGain();sfx.gain.value=vol.sfx?.8:0;sfx.connect(master);
  noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;startMusic()}
export function setVol(){if(!ac)return;mus.gain.setTargetAtTime(vol.music?.26:0,ac.currentTime,.05);sfx.gain.setTargetAtTime(vol.sfx?.8:0,ac.currentTime,.05)}
const G=(v,to)=>{const g=ac.createGain();g.gain.value=v;g.connect(to);return g};
export function engines(specs){for(const v of voices)v.stop();voices=[];if(!ac)return;const n=Math.max(1,specs.length);
  voices=specs.map(s=>{const out=G(0,sfx),f=ac.createBiquadFilter();f.type='lowpass';f.Q.value=2;f.connect(out);const o1=ac.createOscillator(),o2=ac.createOscillator(),o3=ac.createOscillator();o1.type='sawtooth';o2.type='square';o3.type='triangle';
    o1.connect(G(.5,f));o2.connect(G(.22,f));o3.connect(G(.7,f));const sq=ac.createBufferSource();sq.buffer=noiseBuf;sq.loop=true;const bp=ac.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1500;bp.Q.value=5;const sg=G(0,sfx);sq.connect(bp);bp.connect(sg);
    const ts=ac.createOscillator(),tg=G(0,sfx);ts.type='sine';ts.connect(tg);[o1,o2,o3,sq,ts].forEach(x=>x.start());
    return{set(c,on){const t=ac.currentTime,b=(s.cyl===9?64:s.cyl===6?50:s.cyl===5?40:s.cyl===8?34:s.cyl===10?38:44)*(1+c.rpm*3.3);o1.frequency.setTargetAtTime(b,t,.02);o2.frequency.setTargetAtTime(b*(s.cyl===5||s.cyl===8?.75:.5),t,.02);o3.frequency.setTargetAtTime(b*2.01,t,.02);f.frequency.setTargetAtTime(380+c.rpm*2100+c.gas*900,t,.04);
        out.gain.setTargetAtTime(on?(.07+.09*c.gas+.05*c.rpm)/Math.sqrt(n):0,t,.05);const sl=c.drift?Math.min(1,Math.abs(c.slip)*1.5)*Math.min(1,c.spd/200):0;sg.gain.setTargetAtTime(on?sl*.34/Math.sqrt(n):0,t,.05);bp.frequency.setTargetAtTime(1050+c.spd*1.9+sl*300,t,.06);
        ts.frequency.setTargetAtTime(1800+c.boost*4200,t,.08);tg.gain.setTargetAtTime(on?c.boost*c.gas*s.turbo*.012/Math.sqrt(n):0,t,.08)},stop(){[o1,o2,o3,sq,ts].forEach(x=>{try{x.stop()}catch{}});[out,sg,tg].forEach(x=>x.disconnect())}}})}
export const engineSet=(i,c,on)=>ac&&voices[i]?.set(c,on);
function burst(dur,freq,q,v,type='bandpass',sweep=0){if(!ac)return;const s=ac.createBufferSource();s.buffer=noiseBuf;const f=ac.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;if(sweep)f.frequency.exponentialRampToValueAtTime(sweep,ac.currentTime+dur);const g=G(v,sfx);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+dur);s.connect(f);f.connect(g);s.start(0,Math.random());s.stop(ac.currentTime+dur)}
export const thud=p=>{burst(.22,240,1,.9*p+.1,'lowpass');burst(.12,2600,3,.3*p)};
export const nos=()=>{burst(1.3,1400,1.2,.42,'bandpass',5200);burst(.18,300,1,.5,'lowpass')};
export const blow=p=>burst(.28,3200,2,.16*p,'bandpass',900);
export function beep(f,d=.12,v=.22,type='square'){if(!ac)return;const o=ac.createOscillator();o.type=type;o.frequency.value=f;const g=G(v,sfx);g.gain.setValueAtTime(v,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);o.connect(g);o.start();o.stop(ac.currentTime+d)}
export const ui=k=>k==='ok'?(beep(880,.07,.12),setTimeout(()=>beep(1320,.1,.12),60)):k==='back'?beep(440,.1,.1):beep(660,.04,.07);
// ---- music: 152 bpm, Am-F-G-Em with an original lead ----
const hz=n=>440*2**((n-69)/12);
const CH=[[57,60,64],[53,57,60],[55,59,62],[52,55,59],[57,60,64],[53,57,60],[55,59,62],[56,59,64]],ROOT=[33,29,31,28,33,29,31,28];
const LEAD=['a4..c5.b4.a4.g4a4..','c5..a4.f4.a4.c5d5..','b4..d5.b4.g4.b4d5..','e5..b4.g4.e4.g4b4..','a4..e5.d5.c5.b4a4..','f5..e5.c5.a4.c5f5..','g5..f5.d5.b4.d5g5..','e5..g#4.b4.e5.d5b4..'].map(s=>{const o=[];for(const m of s.match(/[a-g]#?\d|\./g))o.push(m==='.'?0:12*(+m.at(-1)+1)+{c:0,d:2,e:4,f:5,g:7,a:9,b:11}[m[0]]+(m[1]==='#'?1:0));while(o.length<16)o.push(0);return o.slice(0,16)});
function startMusic(){let st=0,next=ac.currentTime+.1;const S=60/152/4;const note=(f,t,d,v,type,fc)=>{const o=ac.createOscillator(),g=ac.createGain(),l=ac.createBiquadFilter();o.type=type;o.frequency.value=f;l.type='lowpass';l.frequency.value=fc;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(l);l.connect(g);g.connect(mus);o.start(t);o.stop(t+d)};
  const hit=(t,d,v,fc,type)=>{const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noiseBuf;f.type=type;f.frequency.value=fc;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(f);f.connect(g);g.connect(mus);s.start(t,Math.random());s.stop(t+d)};
  tm=setInterval(()=>{if(!vol.music||ac.state!=='running'||document.hidden){next=ac.currentTime+.1;return}while(next<ac.currentTime+.2){const b=(st>>4)%8,q=st%16,sec=(st>>7)%4,t=next;
    if(q%4===0&&sec){const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(42,t+.12);g.gain.setValueAtTime(.8,t);g.gain.exponentialRampToValueAtTime(.001,t+.16);o.connect(g);g.connect(mus);o.start(t);o.stop(t+.17)}
    if(q%4===2)hit(t,.05,.28,8000,'highpass');if(q%8===4&&sec)hit(t,.14,.4,1800,'bandpass');
    note(hz(ROOT[b]+(q%4===2||q%4===3?12:0)),t,S*1.1,.34,'sawtooth',620);
    if(q%4===2||q===7||q===15)for(const n of CH[b])note(hz(n+12),t,S*1.7,.075,'sawtooth',2600);
    if(sec!==1){const l=LEAD[b][q];if(l){note(hz(l+12),t,S*2.6,.13,'square',3400);note(hz(l+12)*1.006,t,S*2.6,.09,'sawtooth',3000)}}else note(hz(CH[b][q%3]+24),t,S*1.2,.05,'square',4000);
    st++;next+=S}},60)}
