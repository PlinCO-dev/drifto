// Devices: k1 (WASD), k2 (arrows), g0..g3 (gamepads), t (touch). Each one can be a player.
const keys=new Set(),cl=(v,a=-1,b=1)=>v<a?a:v>b?b:v;
export const touch={steer:0,gas:0,brake:0,hb:false,autoGas:true};
export const isTouch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>1;
let onNav=()=>{};export const setNav=f=>onNav=f;
export let padsBlocked=false;
const NAV={KeyW:['k1','up'],KeyA:['k1','left'],KeyS:['k1','down'],KeyD:['k1','right'],Space:['k1','ok'],ArrowUp:['k2','up'],ArrowLeft:['k2','left'],ArrowDown:['k2','down'],ArrowRight:['k2','right'],Enter:['k2','ok'],NumpadEnter:['k2','ok'],Escape:['k1','back'],Backspace:['k2','back'],KeyP:['k1','start']};
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;if(NAV[e.code]||e.code.startsWith('Shift'))e.preventDefault();if(!e.repeat){keys.add(e.code);const n=NAV[e.code];if(n)onNav(n[0],n[1])}else{const n=NAV[e.code];if(n&&['left','right','up','down'].includes(n[1]))onNav(n[0],n[1],true)}});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
const prev={};
export function pads(){try{return[...(navigator.getGamepads?.()||[])].filter(p=>p&&p.connected)}catch{padsBlocked=true;return[]}}
try{const pp=document.permissionsPolicy||document.featurePolicy;if(pp&&pp.features?.().includes('gamepad')&&!pp.allowsFeature('gamepad'))padsBlocked=true}catch{}
const bt=(p,i)=>p.buttons[i]?.value||(p.buttons[i]?.pressed?1:0);
export function pollPads(){for(const p of pads()){const id='g'+p.index,x=p.axes[0]||0,y=p.axes[1]||0,s={left:x<-.55||bt(p,14)>.5,right:x>.55||bt(p,15)>.5,up:y<-.55||bt(p,12)>.5,down:y>.55||bt(p,13)>.5,ok:bt(p,0)>.5,back:bt(p,1)>.5,start:bt(p,9)>.5};
  const o=prev[id]||{};for(const k in s){if(s[k]&&!o[k]){onNav(id,k);s[k]=performance.now()+380}else if(s[k]&&['left','right','up','down'].includes(k)&&performance.now()>o[k]){onNav(id,k,true);s[k]=performance.now()+130}else if(s[k])s[k]=o[k]}prev[id]=s}}
const K=(...c)=>c.some(k=>keys.has(k))?1:0;
export function read(dev,solo){
  if(dev==='t')return{steer:Math.sign(touch.steer)*Math.abs(touch.steer)**1.25,gas:touch.brake?0:touch.autoGas?1:touch.gas,brake:touch.brake,hb:touch.hb};
  if(dev[0]==='k'){const a=dev==='k1'||solo,b=dev==='k2'||solo;return{dig:true,steer:(a&&K('KeyD')||b&&K('ArrowRight')?1:0)-(a&&K('KeyA')||b&&K('ArrowLeft')?1:0),gas:a&&K('KeyW')||b&&K('ArrowUp')?1:0,brake:a&&K('KeyS')||b&&K('ArrowDown')?1:0,hb:!!(a&&K('Space','ShiftLeft')||b&&K('Enter','ShiftRight','Numpad0','Slash'))}}
  const p=pads().find(q=>'g'+q.index===dev);if(!p)return{steer:0,gas:0,brake:0,hb:false,lost:true};
  let x=p.axes[0]||0;const m=Math.abs(x);x=m<.12?0:Math.sign(x)*((m-.12)/.88)**1.35;if(bt(p,14))x=-1;if(bt(p,15))x=1;
  return{steer:cl(x*1.05),gas:Math.max(bt(p,7),bt(p,0)),brake:Math.max(bt(p,6),bt(p,2)),hb:!!(bt(p,1)||bt(p,5)||bt(p,4))}}
export function rumble(dev,strong,weak,ms){try{if(dev[0]==='g')pads().find(q=>'g'+q.index===dev)?.vibrationActuator?.playEffect('dual-rumble',{duration:ms,strongMagnitude:strong,weakMagnitude:weak}).catch(()=>{});else if(dev==='t'&&strong>.3)navigator.vibrate?.(ms/3)}catch{}}
export const devName=d=>d==='k1'?'WASD':d==='k2'?'Arrow keys':d==='t'?'Touch':'Controller '+(+d.slice(1)+1);
// ---- on-screen controls ----
export function bindTouch(root){
  const pad=root.querySelector('#steer'),knob=pad.firstElementChild;let id=null,x0=0;
  const mv=e=>{const w=pad.clientWidth*.32;touch.steer=cl((e.clientX-x0)/w);knob.style.transform=`translateX(${touch.steer*w}px)`};
  pad.onpointerdown=e=>{e.preventDefault();if(id!==null)return;id=e.pointerId;try{pad.setPointerCapture(id)}catch{}const r=pad.getBoundingClientRect();x0=r.left+r.width/2;if(Math.abs(e.clientX-x0)<r.width*.14)x0=e.clientX;mv(e)};
  pad.onpointermove=e=>{if(e.pointerId===id)mv(e)};const up=e=>{if(e.pointerId!==id)return;id=null;touch.steer=0;knob.style.transform=''};pad.onpointerup=pad.onpointercancel=up;
  for(const[s,k,on,off]of[['#tgas','gas',1,0],['#tbrake','brake',1,0],['#tdrift','hb',true,false]]){const b=root.querySelector(s);b.onpointerdown=e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch{}touch[k]=on;b.classList.add('dn')};b.onpointerup=b.onpointercancel=()=>{touch[k]=off;b.classList.remove('dn')}}
  root.oncontextmenu=e=>e.preventDefault()}
export const resetTouch=()=>{touch.steer=touch.gas=touch.brake=0;touch.hb=false};
