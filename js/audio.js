// Everything you hear is made live: simulated engines (Firing Order, see engine/), tyres from a real skid, synthesised impacts, and the
// songs in music.js.
import {GAINS} from './engine-gains.js';import {CARS} from './data.js';import {GEARS} from './physics.js';import {SONGS,player} from './music.js';import {TURBO,RATE,release,valve} from './turbo.js';import {slider,unpack,RATE as TYRE_RATE} from './tyres.js';
let ac,master,mus,sfx,noiseBuf,voices=[],tm=null;export const vol={music:7,sfx:8}; // 0 to 10, the sliders in the settings
const mg=(k=1)=>.42*(vol.music/10)**1.5*k,sg=()=>1.12*(vol.sfx/10)**1.5;
// ---- the balance in a race ----
// The engine leads. Tyres squeal under it (tyres.js) and grow with the slide; on wet and snow they only hiss, far down, or it sounds like wind; the turbo is a short accent just above it. test/mix.mjs measures
// all three as the ear weighs them. ear: each car's engine and turbo, trimmed so that no car is louder than the rest.
export const slide=c=>c.drift?Math.min(1,Math.abs(c.slip)*1.5)*Math.min(1,c.spd/200):0;
export const MIX={engine:.5,turbo:.5,q:5,tyre:c=>slide(c)**1.15*.09,pitch:c=>1050+c.spd*1.9+slide(c)*300,squeal:.24,
  ear:{ae86:[1.11],rps13:[1.49,1.01],s15:[1.29,0.82],fd3s:[1.3,0.85],ap1:[1.1],jza80:[1.32,1.09],r32:[0.85,1.3],r34:[0.87,0.99],evo6:[1.68,1.19],gc8:[1.1,0.77],ant10:[1.63,0.89],bk:[0.91],fox:[1.3],z28:[1.04],c6:[1.06],viper:[1.18],s550:[0.88],hcat:[1.16],roar:[,0.7]}};
const as=s=>s.as||s.id,ear=s=>MIX.ear[as(s)]?.[0]??1,lets=s=>s.gate??(TURBO[as(s)]?as(s):''); // lets: which turbo sound the car has, '' for none
let eng,world; // world: everything out on the road, so the demo can fade it in and out
// Browsers keep a page silent until its visitor has touched it, unless they already trust the site. So this is called at load, in
// case it is allowed, and again on every kind of input: a finger only counts once it lifts.
export const audible=()=>ac?.state==='running';
// Screen off, another app or another tab: everything stops dead, whatever was playing, and picks up again on the way back.
let asleep=false;
export function sleep(on){if(on===asleep)return;asleep=on;if(!ac||ac.state==='closed')return;(on?ac.suspend():ac.resume()).catch(()=>{})}
export function unlock(){if(document.hidden)return;asleep=false;if(ac){if(ac.state!=='running'&&ac.state!=='closed')ac.resume().catch(()=>{});return}
  const AC=window.AudioContext||window.webkitAudioContext;try{ac=new AC({latencyHint:'interactive'})}catch{try{ac=new AC()}catch{return}}
  master=ac.createDynamicsCompressor();master.connect(ac.destination);mus=ac.createGain();mus.gain.value=mg();mus.connect(master);sfx=ac.createGain();sfx.gain.value=sg();sfx.connect(master);world=G(1,sfx);eng=G(MIX.engine,world);
  noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;startMusic();loadMotors();loadTyres();if(ac.state!=='running')ac.resume().catch(()=>{})}
export function setVol(){if(!ac)return;mus.gain.setTargetAtTime(mg(show?.7:1),ac.currentTime,.05);sfx.gain.setTargetAtTime(sg(),ac.currentTime,.05)}
const G=(v,to)=>{const g=ac.createGain();g.gain.value=v;g.connect(to);return g};
// ---- engines ----
// quality: 'full', 'lite' (half the sample rate: phones, and three or more players), or '' when a browser can't run the
// simulation or can't keep up with it: then loops recorded from it play (tape), and plain oscillators only until those are here.
const code={};let ready=null,slow=0,now=[];const small=matchMedia('(pointer:coarse)').matches;
function loadMotors(){if(!ac.audioWorklet||typeof WebAssembly!=='object')return;
  const get=async q=>{const r=await fetch(`assets/engine/${q}.wasm`);if(!r.ok)throw Error(q);code[q]=await r.arrayBuffer()};
  ready=Promise.all([ac.audioWorklet.addModule(new URL('./engine-worklet.js',import.meta.url)),get('lite'),small?0:get('full')]).then(()=>{ready=true;if(now.length)build(now)},()=>{ready=null})}
const quality=n=>ready!==true||slow>1?'':small||n>2||slow?'lite':'full';
export const motors=()=>voices.map(v=>v.q);
// Engines that fall behind real time step down a level, but only after three slow spells of two seconds in a row: a single one is
// just the browser being busy or the page waking up. After a while the simulation gets another chance, up to three times.
let falls=0,again=0;
function stepDown(to,why){if(slow>1)return;slow=to;console.info(`Engine sound: ${why}, now ${to>1?'recorded':'half rate'}`);clearTimeout(again);if(++falls<=3)again=setTimeout(()=>{slow=0;if(now.length)build(now)},2e4*2**falls);if(now.length)build(now)}
const watch=()=>{let bad=0;return late=>{bad=late<1.12?0:bad+(late>1.5?1.5:1);if(bad>2)stepDown(small||now.length>2||late===Infinity?2:slow+1,late===Infinity?'silent':'too slow')}};
// Tyres. Dry tarmac: the two loops of a real skid, moved by tyres.js. Wet or snow, or until the loops are here: a soft hiss.
let skid=null,loose=false;
function loadTyres(k=0){Promise.all(['grit','low'].map(async f=>{const r=await fetch(`assets/tyres/${f}.bin`);if(!r.ok)throw Error(f);const d=unpack(await r.arrayBuffer()),b=ac.createBuffer(1,d.length,TYRE_RATE);b.copyToChannel(d,0);return b})).then(b=>{skid=b},()=>{if(k<3)setTimeout(loadTyres,5e3*2**k,k+1)})}
function tyres(n){const wet=loose,L=[],add=(b,to)=>{const s=ac.createBufferSource(),g=G(0,world);s.buffer=b;s.loop=true;if(to){s.connect(to);to.connect(g)}else s.connect(g);s.start(0,Math.random()*b.duration);const l={s,g,f:to};L.push(l);return l};
  let hiss=null,grit=null,low=null,last=ac.currentTime;const step=slider();
  const soft=(c,on,t)=>{if(!hiss){const f=ac.createBiquadFilter();f.type='bandpass';f.Q.value=MIX.q;hiss=add(noiseBuf,f)}hiss.g.gain.setTargetAtTime(on?MIX.tyre(c)/Math.sqrt(n):0,t,.05);hiss.f.frequency.setTargetAtTime(MIX.pitch(c),t,.06)};
  return{set(c,on,t){if(wet||!skid)return soft(c,on,t);if(!grit){if(hiss)hiss.g.gain.setTargetAtTime(0,t,.1);grit=add(skid[0]);low=add(skid[1])}
    const q=step(on?slide(c):0,Math.min(.1,Math.max(0,t-last))),v=MIX.squeal/Math.sqrt(n);last=t;if(q.bite){const p=grit.s.playbackRate;p.cancelScheduledValues(t);p.setValueAtTime(q.rate,t)}
    grit.s.playbackRate.setTargetAtTime(q.rate,t,.03);low.s.playbackRate.setTargetAtTime(q.deep,t,.05);grit.g.gain.setTargetAtTime(q.grit*v,t,q.grit?.025:.07);low.g.gain.setTargetAtTime(q.low*v,t,q.low?.025:.07)},
    stop(){for(const l of L){try{l.s.stop()}catch{}l.g.disconnect()}}}}
// How hard the engine turns, as a part of its redline: road speed through the gears, a slipping clutch off the line, and
// spinning rear wheels in a slide.
export function revs(c){const g=GEARS[c.gear]||GEARS[1],free=c.spd<30?Math.max(0,(c.rpm-.2)/.8):0;
  return Math.min(1.03,Math.max(Math.abs(c.vf)/g*.985,free,c.gas>.3&&c.gear===1&&c.spd>1?.42:0)+(c.drift&&c.gas>.5?.17*Math.min(1,Math.abs(c.slip)/.8):0))}
// The turbo letting go, for the cars that have one (turbo.js). Three takes of each car's are made the first time it is needed.
const puffs={};
const puff=(id,k)=>(puffs[id]??=[])[k]??=(()=>{const d=release(id,RATE,k),b=ac.createBuffer(1,d.length,RATE);b.copyToChannel(d,0);return b})();
function vent(s,n,solo){const id=lets(s),step=valve(id);if(!TURBO[id])return()=>{};for(let k=0;k<3;k++)setTimeout(()=>ac.state!=='closed'&&puff(id,k),k*90);let last=ac.currentTime,k=0,cur=null,open=false,wh=null,wg=null;if(s.kit){wh=ac.createOscillator();wg=G(0,solo?sfx:eng);wh.connect(wg);wh.start()} // a fitted turbo is heard spooling; the others have it in the engine itself
  const run=(c,on)=>{const t=ac.currentTime,p=step(c,t-last);last=t;if(wh){wh.frequency.setTargetAtTime(3200+c.boost*5200,t,.06);wg.gain.setTargetAtTime(on?c.boost**2*(.25+.75*c.gas)*.02/Math.sqrt(n):0,t,.05)}if(open&&cur&&(c.gas>.6||!on)){open=false;cur.gain.setTargetAtTime(0,t,.03)} // gas back on: it snaps shut
    if(!p||!on||c.done)return;const[hard,hold]=p,at=t+.015,b=ac.createBufferSource(),g=G(MIX.turbo*(MIX.ear[id]?.[1]??1)*(solo?1.5:1)*hard*hard/Math.sqrt(n),solo?sfx:world);if(cur)cur.gain.setTargetAtTime(0,t,.02);cur=g;open=hold>8;b.buffer=puff(id,k++%3);b.playbackRate.value=.95+.05*hard;b.connect(g);b.onended=()=>{g.disconnect();if(cur===g)cur=null};
    b.start(at);if(hold<b.buffer.duration){g.gain.setValueAtTime(g.gain.value,at+hold);g.gain.setTargetAtTime(0,at+hold,.03);b.stop(at+hold+.25)}vents++;vented=id};
  run.stop=()=>{try{wh?.stop()}catch{}wg?.disconnect()};return run}
export let vented='',vents=0; // how many so far, for the tests
function motor(s,n,q,solo){const w=new AudioWorkletNode(ac,'motor',{numberOfInputs:0,outputChannelCount:[2],processorOptions:{code:code[q],car:CARS.findIndex(c=>c.id===as(s)),gains:GAINS[q][CARS.findIndex(c=>c.id===as(s))].slice(0,3)}}),out=G(.8*ear(s)*GAINS[q][CARS.findIndex(c=>c.id===as(s))][3]/Math.sqrt(n),solo?sfx:eng),ty=tyres(n),bov=vent(s,n,solo);w.connect(out);
  const seen=watch();let heard=0,was=0;w.port.onmessage=solo?null:e=>{heard=0;seen(e.data)};w.onprocessorerror=()=>{stepDown(2,'failed');if(solo&&want)rev(want)};let gear=1,t0=-9,up=0;const base=out.gain.value;
  return{q,level(k){out.gain.setTargetAtTime(base*k,ac.currentTime,.4)},set(c,on){const t=ac.currentTime;if(c.gear!==gear){up=c.gear>gear;gear=c.gear;t0=t;w.port.postMessage('shift')}
    const d=t-t0,gas=d<.13?(up?0:.7):c.done?0:c.gas; // lift for an upshift, blip for a downshift
    if(!solo){if(on&&t-was<.25)heard+=t-was;was=t;if(heard>9)return stepDown(2,'no answer')}w.port.postMessage([revs(c),gas,on]);bov(c,on);ty.set(c,on,t)},stop(){w.port.postMessage('end');w.port.onmessage=null;w.onprocessorerror=null;out.gain.setTargetAtTime(0,ac.currentTime,.02);setTimeout(()=>{w.disconnect();out.disconnect()},150);ty.stop();bov.stop?.()}}}
// The recorded loops (tools/engine-loops.mjs): the two nearest in revs play at the right speed, blended, off and on the gas.
const tapes={}; // by car: its loops, a promise while they load, or null if they can't be had
const tapeOf=s=>tapes[as(s)]===undefined?tapes[as(s)]=(async id=>{try{const r=await fetch(`assets/engine/loops/${id}.bin`);if(!r.ok)throw Error(id);const b=await r.arrayBuffer(),v=new DataView(b),N=v.getUint32(0,true),L=[],T=Float32Array.from({length:256},(_,i)=>{const a=(i-128)/127;return Math.sign(a)*(256**Math.abs(a)-1)/255});let at=4+N*8;
  for(let k=0;k<N;k++){const n=v.getUint32(4+k*8,true),u=new Uint8Array(b,at,n),q=ac.createBuffer(1,n,24000),d=q.getChannelData(0);for(let i=0;i<n;i++)d[i]=T[u[i]];at+=n;L.push({b:q,part:v.getFloat32(8+k*8,true)})}return tapes[id]=L}catch{setTimeout(()=>delete tapes[id],2e4);return tapes[id]=null}})(as(s)):tapes[as(s)];
function tape(s,n,solo){const L=tapes[as(s)],M=L.length/2,out=G(.8*ear(s)*GAINS.full[CARS.findIndex(c=>c.id===as(s))][3]/Math.sqrt(n),solo?sfx:eng),base=out.gain.value,ty=tyres(n),bov=vent(s,n,solo),lo=L[0].part;let gear=1,t0=-9,up=0;
  const V=L.map(l=>{const a=ac.createBufferSource(),g=G(0,out);a.buffer=l.b;a.loop=true;a.connect(g);a.start();return{a,g,part:l.part,w:0}});
  return{q:'tape',level(k){out.gain.setTargetAtTime(base*k,ac.currentTime,.4)},set(c,on){const t=ac.currentTime;if(c.gear!==gear){up=c.gear>gear;gear=c.gear;t0=t}const d=t-t0,gas=Math.max(0,Math.min(1,d<.13?(up?0:.7):c.done?0:c.gas)),r=Math.max(lo,Math.min(1,revs(c)));let k=0;while(k<M-2&&r>L[k+1].part)k++;
    const x=Math.max(0,Math.min(1,Math.log(r/L[k].part)/Math.log(L[k+1].part/L[k].part)))*Math.PI/2;
    V.forEach((v,i)=>{const j=i%M,w=on&&(j===k||j===k+1)?(j===k?Math.cos(x):Math.sin(x))*Math.sqrt(i<M?1-gas:gas):0;if(w||v.w)v.g.gain.setTargetAtTime(w,t,.03);v.a.playbackRate.setTargetAtTime(r/v.part,t,.025);v.w=w});bov(c,on);ty.set(c,on,t)},
    stop(){out.gain.setTargetAtTime(0,ac.currentTime,.02);setTimeout(()=>{for(const v of V)try{v.a.stop()}catch{}out.disconnect()},150);ty.stop();bov.stop?.()}}}
function plain(s,n,solo){const bus=solo?sfx:eng,out=G(0,bus),f=ac.createBiquadFilter();f.type='lowpass';f.Q.value=2;f.connect(out);const o1=ac.createOscillator(),o2=ac.createOscillator(),o3=ac.createOscillator();o1.type='sawtooth';o2.type='square';o3.type='triangle';
    o1.connect(G(.5,f));o2.connect(G(.22,f));o3.connect(G(.7,f));const ty=tyres(n),bov=vent(s,n,solo);
    const ts=ac.createOscillator(),tg=G(0,bus);ts.type='sine';ts.connect(tg);[o1,o2,o3,ts].forEach(x=>x.start());
    return{q:'',set(c,on){bov(c,on);const t=ac.currentTime,b=(s.cyl===9?64:s.cyl===6?50:s.cyl===5?40:s.cyl===8?34:s.cyl===10?38:44)*(1+c.rpm*3.3);o1.frequency.setTargetAtTime(b,t,.02);o2.frequency.setTargetAtTime(b*(s.cyl===5||s.cyl===8?.75:.5),t,.02);o3.frequency.setTargetAtTime(b*2.01,t,.02);f.frequency.setTargetAtTime(380+c.rpm*2100+c.gas*900,t,.04);
        out.gain.setTargetAtTime(on?(.07+.09*c.gas+.05*c.rpm)/Math.sqrt(n):0,t,.05);ty.set(c,on,t);
        ts.frequency.setTargetAtTime(1800+c.boost*4200,t,.08);tg.gain.setTargetAtTime(on?c.boost*c.gas*s.turbo*.012/Math.sqrt(n):0,t,.08)},stop(){[o1,o2,o3,ts].forEach(x=>{try{x.stop()}catch{}});[out,tg].forEach(x=>x.disconnect());ty.stop();bov.stop?.()}}}
export function engines(specs,slick=false){loose=slick;clearTimeout(hush);shown=null;if(ac){world.gain.cancelScheduledValues(ac.currentTime);world.gain.setValueAtTime(1,ac.currentTime)}build(specs)}
// The race behind the title screen. Silent under the menu; once the menu has faded out its engines, tyres and bumps fade in.
// key: the race being shown, cars: the ones the camera is on.
let shown=null,hush=0,loud=false;const DEMO=.8;
export function demo(on,key,cars,slick=false){if(!ac||ac.state!=='running')return;const t=ac.currentTime;
  if(on&&vol.sfx){if(shown!==key){clearTimeout(hush);world.gain.cancelScheduledValues(t);world.gain.setValueAtTime(0,t);shown=key;loud=false;loose=slick;build(cars.map(c=>c.spec))}
    if(!loud){loud=true;clearTimeout(hush);world.gain.setTargetAtTime(DEMO,t+.15,.9)}cars.forEach((c,i)=>voices[i]?.set(c,true))}
  else if(loud){loud=false;world.gain.cancelScheduledValues(t);world.gain.setTargetAtTime(0,t,.14);hush=setTimeout(()=>{if(!loud&&shown){shown=null;build([])}},900)}}
export const demoLevel=()=>shown&&world?world.gain.value:0;
function build(specs){if(specs.length)revStop();now=specs;for(const v of voices)v.stop();voices=[];if(!ac)return;const n=Math.max(1,specs.length),q=quality(n);
  voices=specs.map(s=>{if(q)try{return motor(s,n,q)}catch{}if(typeof ready==='object'&&ready?.then&&slow<2)return plain(s,n);const L=tapeOf(s);if(Array.isArray(L))return tape(s,n);L?.then(l=>{if(l&&now===specs&&voices.some(v=>v.q===''))build(now)});return plain(s,n)})}
export const engineSet=(i,c,on)=>ac&&voices[i]?.set(c,on);
function burst(dur,freq,q,v,type='bandpass',sweep=0){if(!ac)return;const s=ac.createBufferSource();s.buffer=noiseBuf;const f=ac.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;if(sweep)f.frequency.exponentialRampToValueAtTime(sweep,ac.currentTime+dur);const g=G(v,world);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+dur);s.connect(f);f.connect(g);s.start(0,Math.random());s.stop(ac.currentTime+dur)}
export const thud=p=>{burst(.22,240,1,.9*p+.1,'lowpass');burst(.12,2600,3,.3*p)};
export const nos=()=>{burst(1.3,1400,1.2,.42,'bandpass',5200);burst(.18,300,1,.5,'lowpass')};
export function beep(f,d=.12,v=.22,type='square'){if(!ac)return;const o=ac.createOscillator();o.type=type;o.frequency.value=f;const g=G(v,sfx);g.gain.setValueAtTime(v,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);o.connect(g);o.start();o.stop(ac.currentTime+d)}
// prize-giving
export function fanfare(){[[523,0,.16],[523,.18,.1],[523,.3,.1],[698,.42,.4],[880,.42,.4],[784,.86,.16],[880,1.04,.16],[1047,1.22,1.1],[1319,1.22,1.1],[698,1.22,1.1]].forEach(([f,t,d])=>setTimeout(()=>{beep(f,d,.12,'triangle');beep(f,d*.8,.035,'sawtooth')},t*1000))}
export const ui=k=>k==='ok'?(beep(880,.07,.12),setTimeout(()=>beep(1320,.1,.12),60)):k==='back'?beep(440,.1,.1):beep(660,.04,.07);
// ---- music: the songs are in music.js, played in a shuffled order that only repeats once all have been heard ----
// Races draw from the songs for that course level, the menus from all of them.
let tier=0,on=null;const queues=[[],[],[],[]];
function pick(){const q=queues[tier];if(!q.length){q.push(...SONGS.filter(s=>!tier||s.for===tier));for(let i=q.length-1;i;i--){const j=Math.floor(Math.random()*(i+1));[q[i],q[j]]=[q[j],q[i]]}}
  if(q[0]===(on?.song||title)&&q.length>1)q.push(q.shift());return q.shift()}
export const mood=t=>tier=t;
let next=0,title=null;
export function nextSong(){title=pick();if(ac){on?.stop();on=player(ac,mus,title);next=ac.currentTime+.15}return title}
export const song=()=>on?.song||title;
function startMusic(){if(!on){title??=pick();on=player(ac,mus,title);next=ac.currentTime+.1}
  tm=setInterval(()=>{if(!vol.music||ac.state!=='running'||document.hidden){next=Math.max(next,ac.currentTime+.1);return}if(next<ac.currentTime)next=ac.currentTime+.05;
    while(next<ac.currentTime+.2){if(!on.step(next)){nextSong();break}next+=on.len}},60)}
// ---- a rev of the engine, to hear a car while choosing it ----
// Two blips, the second to the redline, then it settles and stays at that engine's own idle until another car is picked or the
// garage is left. The music steps back meanwhile.
const REV=[[0,.2],[.28,.2],[.55,.72],[.8,.62],[1.12,.3],[1.3,.32],[1.75,1],[2.05,.97],[2.75,.3],[3.3,.2]],revAt=t=>{for(let i=1;i<REV.length;i++)if(t<REV[i][0]){const[a,x]=REV[i-1],[b,y]=REV[i];return[x+(y-x)*(t-a)/(b-a),y>=x&&y>.4?1:0]}return[.2,0]};
let show=null,wait=0,want=null;
export function revStop(){want=null;clearTimeout(wait);if(show){clearInterval(show.tm);show.v.stop();show=null;if(ac)mus.gain.setTargetAtTime(mg(),ac.currentTime,.3)}}
export function rev(spec){revStop();if(!ac||!vol.sfx)return;want=spec;
  wait=setTimeout(()=>{if(ready&&ready!==true){ready.then(()=>{if(want===spec)rev(spec)});return}
    const q=quality(1);let v=null;if(q)try{v=motor(spec,1.6,q,true)}catch{}if(!v){const L=tapeOf(spec);if(L?.then){L.then(()=>{if(want===spec)rev(spec)});return}if(L)v=tape(spec,1.6,true)}v??=plain(spec,1.6,true);const t0=ac.currentTime,c={gear:1,vf:0,spd:0,slip:0,drift:false,done:0,rpm:.2,gas:0,boost:0};
    mus.gain.setTargetAtTime(mg(.35),t0,.08);let idle=false;const me=show={v,tm:0};
    me.tm=setInterval(()=>{const t=ac.currentTime-t0,[r,g]=revAt(t);c.rpm=r;c.gas=g;c.boost+=(g-c.boost)*.12;if(t>3&&!idle){idle=true;v.level?.(1.5);mus.gain.setTargetAtTime(mg(.7),ac.currentTime,.4)}v.set(c,!document.hidden)},25)},140)} // stepping quickly through the cars waits for the one you stop on
export const revving=()=>show?show.v.q||'plain':'';
