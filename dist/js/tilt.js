// Tilt steering: hold the phone like a wheel. Steering follows how far the screen's right edge dips below level,
// so it works flat or upright, in portrait and in both landscape directions.
const FULL=26,DEAD=2,rad=Math.PI/180; // degrees of tilt for full lock, and the level zone
export function tiltAngle(beta,gamma,screenAngle){const b=beta*rad,g=gamma*rad,s=screenAngle*rad;
  const x=Math.cos(b)*Math.sin(g)*Math.cos(s)+Math.sin(b)*Math.sin(s);return Math.asin(Math.max(-1,Math.min(1,x)))/rad}
export function tiltSteer(deg){const m=Math.abs(deg);return m<DEAD?0:Math.sign(deg)*Math.min(1,(m-DEAD)/(FULL-DEAD))**1.15}
// live: the sensor has reported, so tilt has taken over from the joystick
export const tilt={on:false,live:false,steer:0};let run=0,wake=null;
const turned=()=>{const a=screen.orientation?.angle??window.orientation??0;return(a+360)%360};
function sense(e){if(e.beta==null||e.gamma==null)return;turnAt=performance.now();tilt.steer=tiltSteer(tiltAngle(e.beta,e.gamma,turned()));if(!tilt.live){tilt.live=true;wake?.()}}
// Gravity alone also gives the tilt: for browsers that report motion but not orientation. Not used on iPhones, which flip its sign.
let gx=0,gy=0,gn=0;
export const gravityAngle=(x,y,z,screenAngle)=>{const s=screenAngle*rad;return Math.asin(Math.max(-1,Math.min(1,(y*Math.sin(s)-x*Math.cos(s))/(Math.hypot(x,y,z)||1))))/rad};
let gz=0,turnAt=0;function pull(e){const a=e.accelerationIncludingGravity;if(a?.x==null||performance.now()-turnAt<500)return;const k=gn++?.25:1;gx+=(a.x-gx)*k;gy+=(a.y-gy)*k;gz+=(a.z-gz)*k;if(gn<8)return; // give the better sensor a head start
  tilt.steer=tiltSteer(gravityAngle(gx,gy,gz,turned()));if(!tilt.live){tilt.live=true;wake?.()}}
export const needsAsk=()=>!!window.DeviceOrientationEvent?.requestPermission;
// Resolves to '' once the sensor is live, 'tap' if the browser wants a fresh tap before it will ask, a message if tilt can't
// be used ('quiet' for Firefox, whose strict privacy setting hides the sensor: the joystick just stays), or null if it was switched off meanwhile.
// iPhones only show their permission prompt when this runs straight from a tap.
export async function tiltOn(){tiltOff();const me=run;
  if(!window.isSecureContext||!window.DeviceOrientationEvent)return'Tilt steering needs a phone and an https address';
  if(DeviceOrientationEvent.requestPermission){let r;try{r=await DeviceOrientationEvent.requestPermission()}catch(e){r=e?.name==='NotAllowedError'?'tap':'denied'}
    if(me!==run)return null;if(r==='tap')return'tap';if(r!=='granted')return'Motion access was refused. Close this page, open it again and tap Allow to steer by tilting'}
  tilt.on=true;addEventListener('deviceorientation',sense);gn=0;turnAt=-1e4;if(!needsAsk())addEventListener('devicemotion',pull);
  await new Promise(r=>{wake=r;setTimeout(r,2000)});if(me!==run)return null;if(tilt.live)return'';
  let shut=false;try{shut=(await navigator.permissions.query({name:'accelerometer'})).state==='denied'}catch{}if(me!==run)return null;
  tiltOff();return shut?'Motion sensors are blocked for this site. Allow them in the browser\'s site settings':/Firefox/.test(navigator.userAgent)?'quiet':'No tilt sensor found on this device'}
export function tiltOff(){run++;removeEventListener('deviceorientation',sense);removeEventListener('devicemotion',pull);tilt.on=tilt.live=false;tilt.steer=0;wake?.()}
