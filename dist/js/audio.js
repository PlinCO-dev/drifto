// Everything you hear is made live: simulated engines (Firing Order, see engine/), synthesised tyres and impacts, and a small
// eurobeat sequencer.
import {GAINS} from './engine-gains.js';import {CARS} from './data.js';import {GEARS} from './physics.js';
let ac,master,mus,sfx,noiseBuf,voices=[],tm=null;export const vol={music:true,sfx:true};
export function unlock(){if(ac){if(ac.state==='suspended')ac.resume().catch(()=>{});return}
  const AC=window.AudioContext||window.webkitAudioContext;try{ac=new AC({latencyHint:'interactive'})}catch{try{ac=new AC()}catch{return}}
  master=ac.createDynamicsCompressor();master.connect(ac.destination);mus=ac.createGain();mus.gain.value=vol.music?.26:0;mus.connect(master);sfx=ac.createGain();sfx.gain.value=vol.sfx?.8:0;sfx.connect(master);
  noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;startMusic();loadMotors()}
export function setVol(){if(!ac)return;mus.gain.setTargetAtTime(vol.music?.26:0,ac.currentTime,.05);sfx.gain.setTargetAtTime(vol.sfx?.8:0,ac.currentTime,.05)}
const G=(v,to)=>{const g=ac.createGain();g.gain.value=v;g.connect(to);return g};
// ---- engines ----
// quality: 'full', 'lite' (half the sample rate: phones, and three or more players), or '' for the plain oscillators that
// stand in when a browser can't run the simulation or can't keep up with it.
const code={};let ready=null,slow=0,now=[];const small=matchMedia('(pointer:coarse)').matches;
function loadMotors(){if(!ac.audioWorklet||typeof WebAssembly!=='object')return;
  const get=async q=>{const r=await fetch(`assets/engine/${q}.wasm`);if(!r.ok)throw Error(q);code[q]=await r.arrayBuffer()};
  ready=Promise.all([ac.audioWorklet.addModule(new URL('./engine-worklet.js',import.meta.url)),get('lite'),small?0:get('full')]).then(()=>{ready=true;if(now.length)engines(now)},()=>{ready=null})}
const quality=n=>ready!==true||slow>1?'':small||n>2||slow?'lite':'full';
export const motors=()=>voices.map(v=>v.q);
// a car that can't be simulated in time steps down a level
function tooSlow(load){if(load<.62/Math.max(1,voices.length)||slow>1)return;slow=Math.max(slow+1,small||now.length>2?2:1);engines(now)}
function tyres(n){const sq=ac.createBufferSource();sq.buffer=noiseBuf;sq.loop=true;const bp=ac.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1500;bp.Q.value=5;const sg=G(0,sfx);sq.connect(bp);bp.connect(sg);sq.start();
  return{set(c,on,t){const sl=c.drift?Math.min(1,Math.abs(c.slip)*1.5)*Math.min(1,c.spd/200):0;sg.gain.setTargetAtTime(on?sl*.34/Math.sqrt(n):0,t,.05);bp.frequency.setTargetAtTime(1050+c.spd*1.9+sl*300,t,.06)},stop(){try{sq.stop()}catch{}sg.disconnect()}}}
// How hard the engine turns, as a part of its redline: road speed through the gears, a slipping clutch off the line, and
// spinning rear wheels in a slide.
export function revs(c){const g=GEARS[c.gear]||GEARS[1],free=c.spd<30?Math.max(0,(c.rpm-.2)/.8):0;
  return Math.min(1.03,Math.max(Math.abs(c.vf)/g*.985,free,c.gas>.3&&c.gear===1&&c.spd>1?.42:0)+(c.drift&&c.gas>.5?.17*Math.min(1,Math.abs(c.slip)/.8):0))}
function motor(s,n,q){const w=new AudioWorkletNode(ac,'motor',{numberOfInputs:0,outputChannelCount:[2],processorOptions:{code:code[q],car:CARS.findIndex(c=>c.id===s.id),gains:GAINS[q][CARS.findIndex(c=>c.id===s.id)].slice(0,3)}}),out=G(.8*GAINS[q][CARS.findIndex(c=>c.id===s.id)][3]/Math.sqrt(n),sfx),ty=tyres(n);w.connect(out);
  w.port.onmessage=e=>tooSlow(e.data);w.onprocessorerror=()=>{slow=2;engines(now)};let gear=1,t0=-9,up=0;
  return{q,set(c,on){const t=ac.currentTime;if(c.gear!==gear){up=c.gear>gear;gear=c.gear;t0=t;w.port.postMessage('shift')}
    const d=t-t0,gas=d<.13?(up?0:.7):c.done?0:c.gas; // lift for an upshift, blip for a downshift
    w.port.postMessage([revs(c),gas,on]);ty.set(c,on,t)},stop(){w.port.postMessage('end');w.port.onmessage=null;w.onprocessorerror=null;out.gain.setTargetAtTime(0,ac.currentTime,.02);setTimeout(()=>{w.disconnect();out.disconnect()},150);ty.stop()}}}
function plain(s,n){const out=G(0,sfx),f=ac.createBiquadFilter();f.type='lowpass';f.Q.value=2;f.connect(out);const o1=ac.createOscillator(),o2=ac.createOscillator(),o3=ac.createOscillator();o1.type='sawtooth';o2.type='square';o3.type='triangle';
    o1.connect(G(.5,f));o2.connect(G(.22,f));o3.connect(G(.7,f));const ty=tyres(n);
    const ts=ac.createOscillator(),tg=G(0,sfx);ts.type='sine';ts.connect(tg);[o1,o2,o3,ts].forEach(x=>x.start());
    return{q:'',set(c,on){const t=ac.currentTime,b=(s.cyl===9?64:s.cyl===6?50:s.cyl===5?40:s.cyl===8?34:s.cyl===10?38:44)*(1+c.rpm*3.3);o1.frequency.setTargetAtTime(b,t,.02);o2.frequency.setTargetAtTime(b*(s.cyl===5||s.cyl===8?.75:.5),t,.02);o3.frequency.setTargetAtTime(b*2.01,t,.02);f.frequency.setTargetAtTime(380+c.rpm*2100+c.gas*900,t,.04);
        out.gain.setTargetAtTime(on?(.07+.09*c.gas+.05*c.rpm)/Math.sqrt(n):0,t,.05);ty.set(c,on,t);
        ts.frequency.setTargetAtTime(1800+c.boost*4200,t,.08);tg.gain.setTargetAtTime(on?c.boost*c.gas*s.turbo*.012/Math.sqrt(n):0,t,.08)},stop(){[o1,o2,o3,ts].forEach(x=>{try{x.stop()}catch{}});[out,tg].forEach(x=>x.disconnect());ty.stop()}}}
export function engines(specs){now=specs;for(const v of voices)v.stop();voices=[];if(!ac)return;const n=Math.max(1,specs.length),q=quality(n);
  voices=specs.map(s=>{if(q)try{return motor(s,n,q)}catch{}return plain(s,n)})}
export const engineSet=(i,c,on)=>ac&&voices[i]?.set(c,on);
function burst(dur,freq,q,v,type='bandpass',sweep=0){if(!ac)return;const s=ac.createBufferSource();s.buffer=noiseBuf;const f=ac.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;if(sweep)f.frequency.exponentialRampToValueAtTime(sweep,ac.currentTime+dur);const g=G(v,sfx);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+dur);s.connect(f);f.connect(g);s.start(0,Math.random());s.stop(ac.currentTime+dur)}
export const thud=p=>{burst(.22,240,1,.9*p+.1,'lowpass');burst(.12,2600,3,.3*p)};
export const nos=()=>{burst(1.3,1400,1.2,.42,'bandpass',5200);burst(.18,300,1,.5,'lowpass')};
export const blow=p=>voices[0]?.q||burst(.28,3200,2,.16*p,'bandpass',900);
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
