// Tilt steering: hold the phone like a wheel. Steering follows how far the screen's right edge dips below level,
// so it works flat or upright, in portrait and in both landscape directions.
const FULL=26,DEAD=2,rad=Math.PI/180; // degrees of tilt for full lock, and the level zone
export function tiltAngle(beta,gamma,screenAngle){const b=beta*rad,g=gamma*rad,s=screenAngle*rad;
  const x=Math.cos(b)*Math.sin(g)*Math.cos(s)+Math.sin(b)*Math.sin(s);return Math.asin(Math.max(-1,Math.min(1,x)))/rad}
export function tiltSteer(deg){const m=Math.abs(deg);return m<DEAD?0:Math.sign(deg)*Math.min(1,(m-DEAD)/(FULL-DEAD))**1.15}
// live: the sensor has reported, so tilt has taken over from the joystick
export const tilt={on:false,live:false,steer:0};let run=0,wake=null;
const turned=()=>{const a=screen.orientation?.angle??window.orientation??0;return(a+360)%360};
function sense(e){if(e.beta==null||e.gamma==null)return;tilt.steer=tiltSteer(tiltAngle(e.beta,e.gamma,turned()));if(!tilt.live){tilt.live=true;wake?.()}}
// Resolves to '' once the sensor is live, a message if it can't be used, or null if it was switched off meanwhile.
// iPhones only show their permission prompt when this runs straight from a tap.
export async function tiltOn(){tiltOff();const me=run;
  if(!window.isSecureContext||!window.DeviceOrientationEvent)return'Tilt steering needs a phone and an https address';
  if(DeviceOrientationEvent.requestPermission){let r;try{r=await DeviceOrientationEvent.requestPermission()}catch{r='denied'}
    if(me!==run)return null;if(r!=='granted')return'Motion access is off. Allow it for this site to steer by tilting'}
  tilt.on=true;addEventListener('deviceorientation',sense);
  await new Promise(r=>{wake=r;setTimeout(r,2000)});if(me!==run)return null;if(tilt.live)return'';tiltOff();return'No tilt sensor found on this device'}
export function tiltOff(){run++;removeEventListener('deviceorientation',sense);tilt.on=tilt.live=false;tilt.steer=0;wake?.()}
