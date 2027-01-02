import {tilt} from './tilt.js';
// Devices: k1 (WASD), k2 (arrows), g0..g3 (gamepads), t (touch). Each one can be a player.
const keys=new Set(),cl=(v,a=-1,b=1)=>v<a?a:v>b?b:v;
export const touch={steer:0,gas:0,hb:false,nos:false,autoGas:true};
export const isMobile=matchMedia('(pointer:coarse)').matches; // phones and tablets: one player
export const isTouch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>1;
let onNav=()=>{};export const setNav=f=>onNav=f;
export let padsBlocked=false;
const NAV={KeyW:['k1','up'],KeyA:['k1','left'],KeyS:['k1','down'],KeyD:['k1','right'],Space:['k1','ok'],ArrowUp:['k2','up'],ArrowLeft:['k2','left'],ArrowDown:['k2','down'],ArrowRight:['k2','right'],Enter:['k2','ok'],NumpadEnter:['k2','ok'],Escape:['k1','back'],Backspace:['k2','back'],KeyP:['k1','start'],KeyE:['k1','cars'],KeyQ:['k1','tune'],Period:['k2','cars'],Comma:['k2','tune']};
addEventListener('keydown',e=>{if(e.target.matches?.('textarea,select'))return;if(e.target.matches?.('input:not([type=range])')){if(e.code==='Enter'||e.code==='NumpadEnter'){e.preventDefault();e.target.blur();onNav('k1','typed')}return}if(e.metaKey||e.ctrlKey||e.altKey)return;if(NAV[e.code]||e.code.startsWith('Shift'))e.preventDefault();if(!e.repeat){keys.add(e.code);const n=NAV[e.code];if(n)onNav(n[0],n[1])}else{const n=NAV[e.code];if(n&&['left','right','up','down'].includes(n[1]))onNav(n[0],n[1],true)}});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
const prev={};
export function pads(){try{return[...(navigator.getGamepads?.()||[])].filter(p=>p&&p.connected)}catch{padsBlocked=true;return[]}}
try{const pp=document.permissionsPolicy||document.featurePolicy;if(pp&&pp.features?.().includes('gamepad')&&!pp.allowsFeature('gamepad'))padsBlocked=true}catch{}
const bt=(p,i)=>p.buttons[i]?.value||(p.buttons[i]?.pressed?1:0);
export function pollPads(){for(const p of pads()){const id='g'+p.index,x=p.axes[0]||0,y=p.axes[1]||0,s={left:x<-.55||bt(p,14)>.5,right:x>.55||bt(p,15)>.5,up:y<-.55||bt(p,12)>.5,down:y>.55||bt(p,13)>.5,ok:bt(p,0)>.5,back:bt(p,1)>.5,start:bt(p,9)>.5,tune:bt(p,2)>.5,cars:bt(p,3)>.5};
  const o=prev[id]||{};for(const k in s){if(s[k]&&!o[k]){onNav(id,k);s[k]=performance.now()+380}else if(s[k]&&['left','right','up','down'].includes(k)&&performance.now()>o[k]){onNav(id,k,true);s[k]=performance.now()+130}else if(s[k])s[k]=o[k]}prev[id]=s}}
const K=(...c)=>c.some(k=>keys.has(k))?1:0;
export function read(dev,solo){
  if(dev==='t')return{steer:tilt.live?tilt.steer:Math.sign(touch.steer)*Math.abs(touch.steer)**1.25,gas:touch.autoGas?1:touch.gas,brake:0,hb:touch.hb,nos:touch.nos,auto:true};
  if(dev[0]==='k'){const a=dev==='k1'||solo,b=dev==='k2'||solo;return{dig:true,steer:(a&&K('KeyD')||b&&K('ArrowRight')?1:0)-(a&&K('KeyA')||b&&K('ArrowLeft')?1:0),gas:a&&K('KeyW')||b&&K('ArrowUp')?1:0,brake:a&&K('KeyS')||b&&K('ArrowDown')?1:0,hb:!!(a&&K('Space','ShiftLeft')||b&&K('Enter','ShiftRight','Numpad0','Slash')),nos:!!(a&&K('KeyE','KeyF')||b&&K('Period','NumpadDecimal'))}}
  const p=pads().find(q=>'g'+q.index===dev);if(!p)return{steer:0,gas:0,brake:0,hb:false,lost:true};
  let x=p.axes[0]||0;const m=Math.abs(x);x=m<.12?0:Math.sign(x)*((m-.12)/.88)**1.35;if(bt(p,14))x=-1;if(bt(p,15))x=1;
  return{steer:cl(x*1.05),gas:Math.max(bt(p,7),bt(p,0)),brake:Math.max(bt(p,6),bt(p,2)),hb:!!(bt(p,1)||bt(p,5)||bt(p,4)),nos:bt(p,3)>.5}}
export function rumble(dev,strong,weak,ms){try{if(dev[0]==='g')pads().find(q=>'g'+q.index===dev)?.vibrationActuator?.playEffect('dual-rumble',{duration:ms,strongMagnitude:strong,weakMagnitude:weak}).catch(()=>{});else if(dev==='t'&&strong>.3)navigator.vibrate?.(ms/3)}catch{}}
export const devName=d=>d==='k1'?'WASD':d==='k2'?'Arrow keys':d==='t'?'Touch':'Controller '+(+d.slice(1)+1);
// ---- on-screen controls ----
const letGo=[];
export function bindTouch(root){
  // floating joystick: its centre jumps to wherever the thumb lands in the zone
  const pad=root.querySelector('#steer'),base=pad.firstElementChild,knob=base.firstElementChild;let id=null,x0=0,y0=0;
  const mv=e=>{const r=base.offsetWidth*.36,dx=e.clientX-x0,dy=e.clientY-y0,k=Math.min(1,r/(Math.hypot(dx,dy)||1));touch.steer=cl(dx/r);knob.style.transform=`translate(${dx*k}px,${dy*k}px)`};
  pad.onpointerdown=e=>{e.preventDefault();if(id!==null||tilt.live)return;id=e.pointerId;try{pad.setPointerCapture(id)}catch{}const r=pad.getBoundingClientRect(),h=base.offsetWidth/2;
    x0=cl(e.clientX,r.left+h,r.right-h);y0=cl(e.clientY,r.top+h,r.bottom-h);base.style.transform=`translate(${x0-r.left-h}px,${y0-r.bottom+h}px)`;pad.classList.add('dn');mv(e)};
  const free=()=>{id=null;touch.steer=0;knob.style.transform=base.style.transform='';pad.classList.remove('dn')},up=e=>{if(e.pointerId===id)free()};
  pad.onpointermove=e=>{if(e.pointerId===id)mv(e)};pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=up;letGo.push(free);
  for(const[s,k,on,off]of[['#tgas','gas',1,0],['#tdrift','hb',true,false],['#tnos','nos',true,false]]){const b=root.querySelector(s);b.onpointerdown=e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch{}touch[k]=on;b.classList.add('dn')};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{touch[k]=off;b.classList.remove('dn')};letGo.push(b.onpointerup)}
  root.oncontextmenu=e=>e.preventDefault();root.addEventListener('touchmove',e=>e.preventDefault(),{passive:false})}
export const resetTouch=()=>{for(const f of letGo)f();touch.steer=touch.gas=0;touch.hb=touch.nos=false};
