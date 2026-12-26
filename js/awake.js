// Keeps the screen on while racing: with tilt steering and automatic gas nobody touches it for minutes.
// The browser's wake lock does the work. Phones drop it whenever they like (turning the phone, full screen, switching apps), so it
// is asked for again as soon as it is lost and every few seconds until it is back. Where there is no wake lock, or it is refused,
// a tiny silent video plays instead: phones do not dim during a video.
let want=false,lock=null,busy=false,vid=null,told=false,next=0,fails=0;
const ua=navigator.userAgent,ios=/OS (\d+)_(\d+).*like Mac/.exec(ua);
const hollow=navigator.standalone&&ios&&+ios[1]+ios[2]/100<18.04; // home-screen apps before iOS 18.4 say yes to a wake lock and then sleep anyway
export const state=()=>lock&&!hollow?'lock':vid&&!vid.paused?'video':want?'none':'off';
async function ask(){if(busy||lock||!want||document.hidden)return;busy=true;
  try{const l=await navigator.wakeLock.request('screen');if(!want)l.release().catch(()=>{});else{lock=l;fails=0;l.addEventListener('release',()=>{if(lock===l){lock=null;next=0}})}}catch{fails++}
  busy=false;if(want&&(!lock||hollow))play();else if(lock)hush()}
function play(){if(document.hidden)return;if(!vid){vid=document.createElement('video');vid.muted=true;vid.playsInline=true;vid.setAttribute('playsinline','');vid.setAttribute('muted','');vid.setAttribute('aria-hidden','true');vid.disableRemotePlayback=true;vid.style.cssText='position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.02;pointer-events:none';
    for(const[t,e]of[['mp4','mp4'],['webm','webm']]){const s=document.createElement('source');s.src=`assets/awake/still.${e}`;s.type='video/'+t;vid.append(s)}
    vid.addEventListener('timeupdate',()=>{if(vid.currentTime>5)vid.currentTime=.1});document.body.append(vid)} // hop back instead of looping: iPhones may sleep during a looped video
  if(vid.paused)vid.play().catch(()=>{})}
const hush=()=>{if(vid&&!vid.paused)vid.pause()};
export function awake(on){want=!!on;next=0;if(want)return keepAwake(0);fails=0;hush();const l=lock;lock=null;l?.release().catch(()=>{})}
// called every frame; does something only when the screen is not being held
export function keepAwake(now=performance.now(),note){if(!want||document.hidden||now&&now<next)return;next=(now||performance.now())+3000;
  if(!lock)ask();else if(hollow)play();if(note&&!told&&now&&fails>3&&state()==='none'){told=true;note('This browser may let the screen sleep. Set a longer screen timeout in the phone settings')}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){next=0;keepAwake(0)}});
addEventListener('orientationchange',()=>{next=0});
for(const t of['pointerdown','click'])addEventListener(t,()=>{if(want&&state()==='none'){next=0;keepAwake(0)}},true); // some browsers only agree straight from a tap
