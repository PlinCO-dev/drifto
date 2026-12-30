// The line to the hub (worker/hub.js): how many people have the game open, who is up for a race, which rooms are open, and
// invites. Only open while the game is on screen; a tab in the background does not count as somebody online.
import {seat} from './net.js';
export const crowd={up:false,n:0,free:0,players:[],rooms:[]};
const H={news(){},invite(){},sent(){},no(){}},WAITS=[1e3,4e3,15e3,60e3];let ws=null,mine='',tries=0,timer=0,pinger=0,want=false,heard=0,hid=0;
export function hubOn(h){Object.assign(H,h);want=true;dial();
  document.addEventListener('visibilitychange',()=>{clearTimeout(hid);if(document.hidden)hid=setTimeout(()=>{want=false;shut()},20e3);else if(!want){want=true;tries=0;dial()}});
  addEventListener('pagehide',()=>{want=false;shut()});addEventListener('pageshow',()=>{if(!want){want=true;dial()}})}
const send=o=>{if(ws?.readyState!==1)return false;ws.send(JSON.stringify(o));return true};
let told='';export function iAm(o){mine=JSON.stringify({t:'me',...o});if(mine!==told&&ws?.readyState===1){told=mine;ws.send(mine)}}
export const invite=p=>send({t:'invite',to:p}),decline=p=>send({t:'no',to:p});
function shut(){clearTimeout(timer);clearInterval(pinger);const w=ws;ws=null;w?.close(1000,'bye');off()}
function off(){if(!crowd.up)return;Object.assign(crowd,{up:false,n:0,free:0,players:[],rooms:[]});H.news()}
function dial(){clearTimeout(timer);if(!want||ws||location.protocol==='file:')return;let w;try{w=ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/api/hub?id=${seat()}`)}catch{return}
  w.onopen=()=>{if(w!==ws)return;tries=0;told='';heard=performance.now();if(mine){told=mine;w.send(mine)}clearInterval(pinger);pinger=setInterval(()=>{if(performance.now()-heard>70e3){w.close();lost(w)}else w.send('ping')},25e3)};
  w.onmessage=e=>{if(w!==ws)return;heard=performance.now();if(e.data==='pong')return;let m;try{m=JSON.parse(e.data)}catch{return}
    if(m.t==='on'){Object.assign(crowd,{up:true,n:m.n,free:m.free});if(m.players){crowd.players=m.players;crowd.rooms=m.rooms}H.news()}else if(m.t!=='news'&&Object.hasOwn(H,m.t))H[m.t](m)};
  w.onclose=()=>lost(w)}
function lost(w){if(w!==ws)return;ws=null;clearInterval(pinger);off();if(want)timer=setTimeout(dial,WAITS[Math.min(tries++,3)]*(.8+Math.random()*.4))}
