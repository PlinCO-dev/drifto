import {spec} from './dials.js';import {sizeOf,drawGauge} from './gauges.js';
import {mark} from './practice.js';import {tandemBonus,nosMax,beside} from './physics.js';
import {SMOKES} from './wheels.js';import {wrapText} from './crowd.js';
import {A,ATLAS,paintCar,glint,text,CELL} from './assets.js';import {HD,newFrame} from './hd.js';
import {N64,N16,N32,nz,hash} from './track.js';import {mk} from './canvas.js';
export const PCOL=['#ff5040','#3ea0ff','#ffd21e','#4cd870','#ff7ad0','#9fe8ff'];
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>v/16);
// ---- generated effect sprites ----
const smoke={};export function smokeSet(k){if(smoke[k])return smoke[k];const pal={dry:[[250,250,252],[218,222,232],[176,182,200]],wet:[[190,214,240],[140,168,206],[96,120,166]],snow:[[255,255,255],[226,238,252],[186,204,232]]}[k]||SMOKES[k].pal;
  return smoke[k]=Array.from({length:30},(_,i)=>{const r=2+i*1.15,S=Math.ceil(r*2)+2,c=mk(S,S),g=c.getContext('2d');for(let y=0;y<S;y++)for(let x=0;x<S;x++){const dx=x-S/2+.5,dy=y-S/2+.5,q=Math.hypot(dx,dy)/r+(hash(x>>1,y>>1,i)-.5)*.5;if(q>1||(q>.72&&BAY[(y&3)*4+(x&3)]<(q-.72)*3))continue;const t=pal[(dx+dy)/r<-.35?0:(dx+dy)/r<.5?1:2];g.fillStyle=`rgb(${t})`;g.fillRect(x,y,1,1)}return c})}
let cone,glow={},mist;
function beam(){if(cone)return cone;const W=150,H=110;cone=mk(W,H);const g=cone.getContext('2d'),im=g.createImageData(W,H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let v=0;for(const o of[-3.5,3.5]){const dx=x+4,dy=y-H/2-o,a=Math.abs(Math.atan2(dy,dx)),r=Math.hypot(dx,dy)/W;v+=Math.max(0,1-a/.42)**.8*Math.max(0,1-r)**.9*Math.min(1,x/6)*.85}
    v=Math.min(1,v);v=Math.floor(v*9+BAY[(y&3)*4+(x&3)]*.9)/9;const o=(y*W+x)*4;im.data[o]=255*v;im.data[o+1]=242*v;im.data[o+2]=206*v;im.data[o+3]=255}g.putImageData(im,0,0);return cone}
function halo(col){if(glow[col])return glow[col];const S=64,c=mk(S,S),g=c.getContext('2d'),im=g.createImageData(S,S),k=col.split(',').map(Number);for(let y=0;y<S;y++)for(let x=0;x<S;x++){let v=Math.max(0,1-Math.hypot(x-31.5,y-31.5)/32)**1.4;v=Math.floor(v*8+BAY[(y&3)*4+(x&3)]*.9)/8;const o=(y*S+x)*4;for(let q=0;q<3;q++)im.data[o+q]=k[q]*v;im.data[o+3]=255}g.putImageData(im,0,0);return glow[col]=c}
function fog(){if(mist)return mist;mist=mk(256,256);const g=mist.getContext('2d'),im=g.createImageData(256,256);for(let y=0;y<256;y++)for(let x=0;x<256;x++){const v=nz(N64,x,y)*.65+nz(N32,x,y)*.25+nz(N16,x,y)*.1,a=Math.max(0,v-.5)*3.2,o=(y*256+x)*4;im.data[o]=206;im.data[o+1]=218;im.data[o+2]=240;im.data[o+3]=Math.floor(Math.min(1,a)*4+BAY[(y&3)*4+(x&3)]*.8)*26}g.putImageData(im,0,0);return mist}
// ---- one viewport ----
export function makeView(){return{cv:mk(2,2),lm:mk(2,2),cx:0,cy:0,shake:0,init:false}}
// more: how much wider than the screen to draw, for a camera that climbs and banks
export function sizeView(v,dw,dh,more=1){const wide=dw>dh,s=Math.max(1,Math.round(Math.min(dw/(wide?620:420),dh/(wide?370:420))));const w=Math.ceil(dw/s*more),h=Math.ceil(dh/s*more);if(v.cv.width!==w||v.cv.height!==h){v.cv.width=w;v.cv.height=h;v.lm.width=(w>>1)+1;v.lm.height=(h>>1)+1}v.s=s;v.w=w;v.h=h;
  // High def: the scenery keeps its pixels and the cars go straight onto the screen, at its own resolution. Only the demo's moving camera needs its picture on a canvas first
  v.direct=HD.on&&s>1&&more===1;const k=v.k=v.direct?s:HD.on&&s>1?s%3?2:3:1;if(k>1&&!v.direct){v.hd??=mk(2,2);if(v.hd.width!==w*k||v.hd.height!==h*k){v.hd.width=w*k;v.hd.height=h*k}}else v.hd=null;v.out=v.hd||v.cv}
// scr, box: the screen and this player's part of it. A direct view is left open there for the dials; restore it when they are drawn
export function drawWorld(v,R,alpha,scr,box){
  let g=v.cv.getContext('2d');const{T,W}=R,c=T.c,w=v.w,h=v.h,t=R.time;g.imageSmoothingEnabled=false;newFrame();
  const sh=R.reduced?0:v.shake*v.shake*5,cx=Math.round(v.cx+Math.sin(t*71)*sh),cy=Math.round(v.cy+Math.cos(t*83)*sh);
  g.globalAlpha=1;g.globalCompositeOperation='source-over';W.draw(g,cx,cy,w,h);
  const vis=(x,y,m)=>x>cx-m&&y>cy-m&&x<cx+w+m&&y<cy+h+m;
  // what lies under the cars is drawn with the scenery, at its own size: a quarter of the dots or fewer in High def
  const plain=smokeSet(c.wet?'wet':c.snow?'snow':'dry');const parts=lo=>{for(const p of R.smoke){if((p.z>0)===lo||lo&&!p.big||!vis(p.x,p.y,40))continue;const q=p.t/p.l,s=(p.col?smokeSet(p.col):plain)[Math.min(p.big?29:11,(p.s+q*p.g)|0)];g.globalAlpha=(p.big?1-q*q:1-q)*p.a*(lo?.5:1);g.drawImage(s,Math.round(p.x-cx-s.width/2),Math.round(p.y-cy-s.height/2-q*p.up))}g.globalAlpha=1};
  parts(true); // big smoke lies on the road, under the cars
  // spectators hop when a car comes by
  for(const f of W.fans){if(!vis(f.x,f.y,24))continue;const a=ATLAS[f.id];let near=0;for(const k of R.cars)if((k.x-f.x)**2+(k.y-f.y)**2<48400&&k.spd>90)near=1;const up=near&&!R.reduced?Math.max(0,Math.round(Math.sin(t*11+f.k*1.7)*3)):0;g.drawImage(A.props,a[0],a[1],a[2],a[3],f.x-a[4]-cx,f.y-a[5]-cy-up,a[2],a[3])}
  if(v.k>1){let X=0,Y=0;if(v.direct){g=scr;g.save();g.beginPath();g.rect(...box);g.clip();[X,Y]=box}else g=v.hd.getContext('2d');
    g.globalAlpha=1;g.globalCompositeOperation='source-over';g.imageSmoothingEnabled=false;g.setTransform(1,0,0,1,X,Y);g.drawImage(v.cv,0,0,w*v.k,h*v.k);g.setTransform(v.k,0,0,v.k,X,Y)}
  // ghost car
  const gh=R.ghost&&R.ghostAt;if(gh){g.globalAlpha=.42;paintCar(g,R.ghost.car,'#8ad8ff',gh[2],gh[0]-cx,gh[1]-cy);g.globalAlpha=1}
  const la=R.showGhost&&R.leader&&R.leadAt;if(la){g.globalAlpha=.55;paintCar(g,R.leader.car,'#ffcc33',la[2],la[0]-cx,la[1]-cy);g.globalAlpha=1}
  const order=[...R.cars].sort((a,b)=>a.y-b.y);
  for(const k of order){if(k.lost||!vis(k.x,k.y,70))continue;const x=k.x+k.vx*alpha-cx,gy=k.y+k.vy*alpha-cy,y=gy-(k.h||0);if(k.air||k.h>1){g.globalAlpha=.4;g.fillStyle='#0a0e1c';g.beginPath();g.ellipse(Math.round(x),Math.round(gy)+4,k.spec.hl*.8,k.spec.hwid*.9,k.a,0,7);g.fill();g.globalAlpha=1}paintCar(g,k.spec.art||k.spec.id,k.paint,k.a+k.w*alpha,x,y);if(k.paint.split('|')[1]==='gold')glint(g,x,y,R.reduced?.2:R.time);
    if(k.brake>.1||k.hb){const ca=Math.cos(k.a),sa=Math.sin(k.a);g.globalCompositeOperation='lighter';const re=k.spec.hl-3,tw=k.spec.hwid-4;for(const s of[-tw,tw]){const X=Math.round(x-ca*re-sa*s),Y=Math.round(y-sa*re+ca*s-7);g.fillStyle='#a01410';g.fillRect(X-2,Y-1,5,3);g.fillStyle='#ff5030';g.fillRect(X-1,Y,3,1)}g.globalCompositeOperation='source-over'}}
  parts(false);
  // start / finish gantries stand over the cars
  for(const i of T.loop?[T.s0]:[T.s0,T.s1]){const a=ATLAS.gantry,x=Math.round(T.x[i]-cx),y=Math.round(T.y[i]-cy);if(vis(T.x[i],T.y[i],200))g.drawImage(A.props,a[0],a[1],a[2],a[3],x-a[4],y-a[5],a[2],a[3])}
  weather(g,c.weather,cx,cy,w,h,t);
  if(c.ambient){const L=v.lm.getContext('2d'),lw=v.lm.width,lh=v.lm.height;L.globalCompositeOperation='source-over';L.setTransform(1,0,0,1,0,0);L.fillStyle=c.ambient;L.fillRect(0,0,lw,lh);
    if(c.night||c.lamps){L.globalCompositeOperation='lighter';L.imageSmoothingEnabled=false;const st=c.night||.45;
      for(const l of W.lights)if(vis(l.x,l.y,l.r)){L.globalAlpha=l.a*Math.min(1,st+.2);L.drawImage(halo(l.col),(l.x-l.r-cx)/2,(l.y-l.r*.8-cy)/2,l.r,l.r*.8)}
      for(const k of R.cars){if(!vis(k.x,k.y,340))continue;const x=(k.x-cx)/2,y=(k.y-cy)/2;L.globalAlpha=Math.min(1,st+.1);L.save();L.translate(Math.round(x),Math.round(y)-1);L.rotate(k.a);L.drawImage(beam(),k.spec.hl*.38,-55);L.restore();L.drawImage(halo('150,160,200'),x-28,y-25,56,46);
        const br=k.brake>.1||k.hb;L.globalAlpha=br?.9:.4;L.drawImage(halo('255,50,30'),x-Math.cos(k.a)*20-14,y-Math.sin(k.a)*20-15,28,24)}
      L.globalAlpha=1}
    g.globalCompositeOperation='multiply';g.drawImage(v.lm,0,0,lw,lh,0,0,lw*2,lh*2);g.globalCompositeOperation='source-over'}
  if(c.night||c.lamps||c.snow||c.fog){const f=fog(),ox=((-cx*1.15+t*9)%256+256)%256-256,oy=((-cy*1.15+t*3)%256+256)%256-256;g.globalAlpha=c.wet||c.fog?.42:.26;for(let y=oy;y<h;y+=256)for(let x=ox;x<w;x+=256)g.drawImage(f,Math.round(x),Math.round(y));g.globalAlpha=1}
  g.globalCompositeOperation='lighter';for(const p of R.sparks)if(vis(p.x,p.y,8)){const q=1-p.t/p.l;g.fillStyle=p.fl===2?(q>.55?'#e8fbff':q>.25?'#5cc8ff':'#2a5cff'):p.fl?(q>.5?'#ffe0a0':'#e05a18'):(q>.6?'#fff0b0':q>.3?'#ff9a30':'#a03010');const s=p.fl?Math.ceil(q*5):q>.5?2:1;g.fillRect(Math.round(p.x-cx-s/2),Math.round(p.y-cy-p.h-s/2),s,s)}g.globalCompositeOperation='source-over';
  return g}
const LEAF=['#e8542a','#f8a030','#c83a20','#f8cc48'],PET=['#ffd8e6','#f8b0cc','#fff0f6'];
function weather(g,k,cx,cy,w,h,t){const wrap=(v,m)=>((v%m)+m)%m;if(!k||k==='clear')return;const W=w+40,H=h+40,area=w*h/230400;
  if(k==='rain'){g.fillStyle='#a8c4ee';const n=130*area;for(let i=0;i<n;i++){const z=.8+hash(i,1)*.5,x=wrap(hash(i,2)*W-t*150*z-cx*z,W)-20,y=wrap(hash(i,3)*H+t*620*z-cy*z,H)-20;g.globalAlpha=.32*z;const X=Math.round(x),Y=Math.round(y);g.fillRect(X,Y,1,5);g.fillRect(X-1,Y+5,1,5)}
    g.globalAlpha=.5;for(let i=0;i<50*area;i++){const p=(t*2.4+hash(i,4))%1,q=Math.floor(t*2.4+hash(i,4)),x=Math.round(wrap(hash(i,q)*W-cx,W)-20),y=Math.round(wrap(hash(i,q,9)*H-cy,H)-20);const r=1+(p*3|0);g.fillRect(x-r,y,1,1);g.fillRect(x+r,y,1,1);g.fillRect(x,y-(r>>1)-1,1,1)}}
  else if(k==='snow'){g.fillStyle='#fff';for(let i=0;i<150*area;i++){const z=.8+hash(i,1)*.7,s=z>1.25?2:1,x=wrap(hash(i,2)*W+Math.sin(t*1.3+i)*9-t*26*z-cx*z,W)-20,y=wrap(hash(i,3)*H+t*46*z-cy*z,H)-20;g.globalAlpha=.65+.35*(z-.8);g.fillRect(Math.round(x),Math.round(y),s,s)}}
  else{const P=k==='petals'?PET:LEAF;for(let i=0;i<34*area;i++){const z=.9+hash(i,1)*.4,x=wrap(hash(i,2)*W+Math.sin(t*1.1+i*2)*16-t*34*z-cx*z,W)-20,y=wrap(hash(i,3)*H+t*30*z+Math.cos(t*1.7+i)*6-cy*z,H)-20,f=(t*5+i)%3|0;g.fillStyle=P[i%P.length];const X=Math.round(x),Y=Math.round(y);if(f===0)g.fillRect(X,Y,3,2);else if(f===1)g.fillRect(X,Y,2,3);else{g.fillRect(X,Y,2,1);g.fillRect(X+1,Y+1,2,1)}}}
  g.globalAlpha=1}
export const fmt=t=>{if(!(t<5999))return'-:--.--';t=Math.floor(t*100+1e-4)/100;const m=t/60|0,s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(2)};
// ---- HUD ----
export function hud(g,v,R,p,ins){
  const c=p.car,{T,W}=R,w=v.w,h=v.h,s=v.s,L=8+ins.l/s,Rr=w-8-ins.r/s,Tp=7+ins.t/s,pb=p.dev==='t'?(R.barW||162)*(R.dpr||1)/s:0,B=h-8-ins.b/s,touchy=p.dev==='t',small=w<430;
  bubble(g,v,p);const eb={w,h,l:L,r:Rr,t:Tp+(touchy?100:74),b:touchy&&h>w?B-200*(R.dpr||1)/s:B-60};for(const o of R.cars){speech(g,o,v.cx,v.cy,R.reduced,w,h);emote(g,o,v.cx,v.cy,R.reduced,eb)}
  const la=R.showGhost&&R.leader&&R.leadAt;if(la)text(g,R.leader.name,la[0]-v.cx,la[1]-v.cy-52,{col:'#ffd21e',al:.5});
  for(const o of R.cars){if(!o.tag||o.lost||o===c&&R.humans.length<2)continue;const x=o.x-v.cx,y=o.y-v.cy-52;if(x>-10&&y>-10&&x<w+10&&y<h+10){g.fillStyle='#0a0e1c';g.fillRect(x-5|0,y+13|0,9,2);g.fillStyle=o.col;g.fillRect(x-4|0,y+13|0,7,1);g.fillRect(x-3|0,y+14|0,5,1);g.fillRect(x-1|0,y+15|0,1,1);text(g,o.tag,x,y-4,{col:o.col,al:.5})}}
  const race=R.mode==='race';
  if(race){const n=R.rank.indexOf(c)+1,W1=text(g,n,L,Tp,{s:2,col:n===1?'#ffd21e':'#fff'});text(g,'/'+R.cars.length,L+W1+2,Tp+15)}else text(g,R.duel?`${R.duel.cars[R.duel.run]===c?'LEAD':'CHASE'} ${R.duel.run+1}/2`:R.mode==='practice'?'PRACTICE':R.mode==='drift'?'DRIFT ATTACK':'TIME ATTACK',L,Tp+2,{col:'#ffd21e'});
  const y2=Tp+(race?34:20);
  const drill=R.mode==='practice',D=R.duel;if(D){const q=D.cars.indexOf(c),s=n=>D.pts.reduce((a,p)=>a+p[n],0)+(D.over?0:mark(D.sum[n]));const w=text(g,`${s(q)}`,L,y2,{col:'#6cf08a'});text(g,`- ${s(1-q)} ${R.online?D.cars[1-q].name:D.cars[1-q].spec.code}`,L+w+6,y2)}else if(drill)text(g,c.lap0==null?'OUT LAP':`LAP ${c.laps+1}`,L,y2);else if(T.loop)text(g,`LAP ${Math.max(1,Math.min(R.laps,Math.floor(c.prog/T.n)+1))}/${R.laps}`,L,y2);else{const q=Math.max(0,Math.min(1,c.prog/T.raceLen));g.fillStyle='#0a0e1c';g.fillRect(L-1,y2+4,66,8);g.fillStyle='#dfe6f4';g.fillRect(L,y2+5,64,6);g.fillStyle=p.col;g.fillRect(L,y2+5,Math.round(64*q),6)}
  text(g,fmt(c.done||Math.max(0,drill&&!D?c.lap0==null?0:R.t-c.lap0:R.t)),Rr-pb,Tp,{al:1});if(R.best&&!small)text(g,'BEST '+fmt(R.best),Rr-pb,Tp+17,{al:1,col:'#a8c8ff'});
  if(drill&&!D){let y=Tp+34;const row=(t,col)=>{text(g,t,Rr-pb,y,{al:1,col});y+=17};if(c.lastLap)row((c.helped?'TOWED ':'LAST ')+fmt(c.lastLap),!c.helped&&c.lastLap<=c.bestLap?'#6cf08a':'#dfe6f4');if(c.bestLap)row('BEST '+fmt(c.bestLap),'#a8c8ff');if(c.topCombo>200)row('SLIDE '+Math.round(c.topCombo),'#ffd21e');if(R.room)row(R.room,'#6cd8ff')}
  // minimap
  const m=W.mini,mx=Math.round(touchy||h<230?L:L),my=Math.round(touchy?y2+22:B-m.cv.height);g.globalAlpha=.9;g.drawImage(m.cv,mx,my);g.globalAlpha=1;if(la){g.fillStyle='#ffcc33';g.fillRect(Math.round(la[0]*m.k+m.o)+mx-1,Math.round(la[1]*m.k+m.o)+my-1,3,3)}for(const o of R.cars){const x=Math.round(o.x*m.k+m.o)+mx,y=Math.round(o.y*m.k+m.o)+my,r=o===c?2:1;g.fillStyle='#0a0e1c';g.fillRect(x-r-1,y-r-1,r*2+3,r*2+3);g.fillStyle=o===c?'#fff':o.col;g.fillRect(x-r,y-r,r*2+1,r*2+1)}
  // speed + tacho
  const D8=p.dialD??=spec(c.spec.id,p.dial||''),tight=w<300||h<210,[dw,dh]=sizeOf(D8,tight),gx=Math.round(touchy?w/2-dw/2:Rr-dw),gy=Math.round(touchy&&h>w?B-148*(R.dpr||1)/s-dh:B-dh);
  drawGauge(g,D8,gx,gy,{spd:c.spd,rpm:c.rpm,gear:c.vf<-8?'R':c.gear,t:R.time,small:tight,night:!!T.c.night,keep:p.keep??={}});
  if(c.cut>.15&&(c.tcs||c.ease)&&!c.done)text(g,c.ease>.15?'GAP':'TCS',gx-5,gy+dh-18,{al:1,col:Math.floor(R.time*9)&1?'#ffd21e':'#ff9a30'}); // something is easing the gas: a bend that is too tight, or the car being chased
  // nitrous: shots left, and a nudge when a corner is there to be cut
  const N=nosMax(c.spec);if(N){const x0=gx+(dw>>1)-37,y0=gy-11;text(g,'N2O',x0,y0-5,{col:c.nt?'#fff':'#6cd8ff'});for(let q=0;q<N;q++){const f=Math.max(0,Math.min(1,c.nos-q));g.fillStyle='#0a0e1c';g.fillRect(x0+28+q*15,y0,14,7);g.fillStyle='#3a4666';g.fillRect(x0+29+q*15,y0+1,12,5);g.fillStyle=f>=1?'#5cd0ff':'#3a7cb0';g.fillRect(x0+29+q*15,y0+1,Math.round(12*f),5)}
    if(c.spot&&!c.done&&!c.air&&R.state==='run')text(g,c.nt?'STEER IN!':'NITRO = JUMP',c.x-v.cx,c.y-v.cy+34,{al:.5,col:'#6cd8ff'})}
  if(c.draft&&!c.done)text(g,'DRAFT!',c.x-v.cx,c.y-v.cy+34,{al:.5,col:Math.floor(R.time*8)&1?'#6cf08a':'#fff'});
  // drift
  const cxm=w/2,dy=Tp+(small&&!touchy?36:small?40:4);if(c.combo>40){text(g,Math.round(c.combo),cxm,dy,{s:2,al:.5,col:c.mult>=3?'#ff7a3a':c.mult>1.4?'#ffd21e':'#fff'});text(g,(beside(c)?'DOOR TO DOOR ':c.tan?(c.chain>2?'CHAIN '+c.chain+' ':'TANDEM '):'')+'x'+(c.mult*tandemBonus(c)).toFixed(1),cxm,dy+32,{al:.5,col:c.tan?'#6cf08a':'#fff'});const a=Math.min(1,Math.abs(c.slip)/1.1);g.fillStyle='#0a0e1c';g.fillRect(cxm-31,dy+50,62,5);g.fillStyle='#ff5a30';g.fillRect(cxm-30,dy+51,Math.round(60*a),3)}
  else if(c.pop){const u=c.pop;if(u.jp&&!R.noJp)text(g,u.jp,cxm,dy,{s:2,al:.5,col:'#ffd21e'});if(u.txt)text(g,u.txt,cxm,dy+(u.jp?33:0),{al:.5,s:u.bad?2:1,col:u.bad?'#ff5040':'#fff'});if(u.v)text(g,'+'+u.v,cxm,dy+(u.jp?50:0),{al:.5})}
  if(!drill&&c.score||R.mode==='drift')text(g,Math.round(c.score)+' pt',Rr-pb,Tp+(R.best&&!small?34:17),{al:1,col:'#ff9a5a'});
  if(R.mode==='time'){if(R.quick&&!small)text(g,`FASTEST ${fmt(R.quick.ms/1000)} ${R.quick.name}`,Rr-pb,Tp+(R.best?51:34),{al:1,col:'#a8c8ff'})}else if(R.top&&!small){const b=c.score>R.top.score;text(g,b?'NEW DRIFT RECORD':`RECORD ${R.top.score} ${R.top.name}`,Rr-pb,Tp+(R.best?51:34),{al:1,col:b?'#ffd21e':'#a8c8ff'})}
  if(R.state==='count'){const n=Math.ceil(-R.t);if(n<=3){text(g,n,cxm,h/2-70,{s:5,al:.5,col:'#ffd21e'})}if(D){const f=D.cars[D.run]===c;text(g,f?'YOU LEAD':'YOU CHASE',cxm,h/2+34,{s:2,al:.5});text(g,f?'Slide big, carry speed':'Stay close, match the slide',cxm,h/2+68,{al:.5})}}else if(R.t<1&&(!drill||D))text(g,'GO!',cxm,h/2-70,{s:4,al:.5,col:'#6cf08a'});
  if(c.done&&!R.over){text(g,'FINISH',cxm,h/2-58,{s:3,al:.5,col:'#ffd21e'});text(g,race?['1st','2nd','3rd'][c.place-1]||c.place+'th':R.mode==='drift'?Math.round(c.score)+' pt':fmt(c.done),cxm,h/2-8,{s:2,al:.5})}
  else if(c.wrong>.8&&Math.floor(R.time*4)&1)text(g,'WRONG WAY',cxm,h/2-50,{s:2,al:.5,col:'#ff5040'});
  if(p.lost)text(g,'Reconnect controller',cxm,h/2+20,{al:.5,col:'#ffd21e'})}

// what a spectator is shouting: fixed beside them, leaning over the verge so that it stays in view longer
function bubble(g,v,p){const q=p.talk?.say;if(!q)return;const f=q.spot,L=wrapText(q.s,v.w<430?14:18),bw=Math.max(...L.map(s=>s.length))*8+12,bh=L.length*15+8,fx=Math.round(f.x)-Math.round(v.cx),fy=Math.round(f.y)-Math.round(v.cy),up=f.ny<.45;
  const x=Math.round(fx-bw/2+f.nx*(bw/2-65)),y=Math.round((up?fy-22-bh:fy+14)-f.ny*27);if(x>v.w||y>v.h||x+bw<0||y+bh<0)return;
  g.globalAlpha=.94*Math.min(1,q.t*6,1-(q.end||0)/.3);panel(g,x,y,bw,bh,Math.max(x+6,Math.min(x+bw-13,fx-3)),up);
  L.forEach((s,i)=>text(g,s,x+6,y+4+i*15,{col:'#12182c',out:''}));g.globalAlpha=1}
function panel(g,x,y,w,h,tx,down){g.fillStyle='#0a0e1c';g.fillRect(x+1,y-1,w-2,h+2);g.fillRect(x-1,y+1,w+2,h-2);g.fillStyle='#f8f6ec';g.fillRect(x+1,y,w-2,h);g.fillRect(x,y+1,w,h-2);
  for(let i=0;i<6;i++){const Y=down?y+h+i:y-1-i;g.fillStyle='#0a0e1c';g.fillRect(tx-1+(i>>1),Y,8-i,1);if(i<5){g.fillStyle='#f8f6ec';g.fillRect(tx+(i>>1),Y,6-i,1)}}}
// the tC's emote: a hand with one finger up, sometimes two, sometimes with a word
const HAND=['....KKK......','...KYYDK.....','...KYYDK.....','...KYYDK.....','...KYYDK.....','.KKKYYDKKK...','KYYKYYDKYYKK.','KYYKYYDKYYKYK','KYYKYYDKYYKYK','KYYYYYYYYYYYK','KYYYYYYYYYYDK','KDYYYYYYYYYDK','.KDYYYYYYYDK.','..KDDYYYDDK..','..KDYYYYDK...','..KKKKKKKK...'],HC={K:'#1a1420',Y:'#ffcf3a',D:'#e89a1c'};let hand;
function handSprite(){if(hand)return hand;hand=mk(26,32);const g=hand.getContext('2d');HAND.forEach((r,y)=>[...r].forEach((c,x)=>{if(HC[c]){g.fillStyle=HC[c];g.fillRect(x*2,y*2,2,2)}}));return hand}
const FACE=['....KKKKKK....','..KKYYYYYYKK..','.KYYYYYYYYYYK.','.KYYYYYYYYYYK.','KYYKKYYYYKKYYK','KYKYYKYYKYYKYK','KYYYYYYYYYYYYK','KYYYYYYYYYYYYK','KYKKKKKKKKKKYK','KYYKWWWWWWKYYK','KDYYKRRRRKYYDK','.KDYKRRRRKYDK.','.KDDKRPPRKDDK.','..KKDKRRKDKK..','....KKKKKK....'],FC={...HC,W:'#fff',R:'#e0384a',P:'#ff8a94'};let face;
const JOY=['....KKKKKK....','..KKYYYYYYKK..','.KYYYYYYYYYYK.','.KYKKYYYYKKYK.','KYKYYKYYKYYKYK','KBYYYYYYYYYYBK','BBBYYYYYYYYBBB','BBBKKKKKKKKBBB','BBBKWWWWWWKBBB','KBYKRRRRRRKYBK','.KYYKRPPRKYYK.','.KDDYKKKKYDDK.','..KKDDDDDDKK..','....KKKKKK....'],JC={...FC,B:'#4ab4ff'};let joy;
function joySprite(){if(joy)return joy;joy=mk(28,28);const g=joy.getContext('2d');JOY.forEach((r,y)=>[...r].forEach((c,x)=>{if(JC[c]){g.fillStyle=JC[c];g.fillRect(x*2,y*2,2,2)}}));return joy}
function faceSprite(){if(face)return face;face=mk(28,30);const g=face.getContext('2d');FACE.forEach((r,y)=>[...r].forEach((c,x)=>{if(FC[c]){g.fillStyle=FC[c];g.fillRect(x*2,y*2,2,2)}}));return face}
// words from a car that has just been passed, under the car so they stay clear of the taunts above it
function speech(g,c,cx,cy,still,W,H){const e=c.say;if(!e)return;const w=[...e.s].reduce((a,ch)=>a+(ch>'\u2e80'?16:8),0)+16,h=28,pop=still?1:Math.min(1,e.t*7),X=c.x-cx,Y=c.y-cy;if(X<-20||Y<-20||X>W+20||Y>H+20)return;
  const x=Math.round(Math.max(4,Math.min(W-w-4,X-w/2))),y=Math.round(Y+34+h*(1-pop)),tx=Math.round(Math.max(x+4,Math.min(x+w-11,X-3)));g.globalAlpha=Math.min(1,pop,(2.6-e.t)*5);panel(g,x,y,w,h,tx,false);text(g,e.s,x+8,y+6,{col:'#12182c',out:''});g.globalAlpha=1}
// box: where a taunt may sit when the leader is out of view. It then waits at that edge of the screen, pointing the way.
export function emote(g,c,cx,cy,still,box){const e=c.emo;if(!e)return;const H=e.joy?joySprite():e.face?faceSprite():handSprite(),n=e.n||1,iw=e.face||e.joy?32:30,tw=e.s?[...e.s].reduce((a,ch)=>a+(ch>'\u2e80'?16:8),0)+6:0,w=n*iw+tw+8,h=40,pop=still?1:Math.min(1,e.t*7);let x=Math.round(c.x-cx-w/2),y=Math.round(c.y-cy-(c.h||0)-58-h*pop),tx=x+(w>>1)-3,down=true;
  if(e.taunt&&box){const X=c.x-cx,Y=c.y-cy,out=X<0||Y<0||X>box.w||Y>box.h;if(out&&Math.hypot(X-box.w/2,Y-box.h/2)>1800)return;const nx=Math.max(box.l,Math.min(box.r-w,x)),ny=Math.max(box.t,Math.min(box.b-h,y));if(out||nx!==x||ny!==y){x=Math.round(nx);y=Math.round(ny);tx=Math.round(Math.max(x+4,Math.min(x+w-11,X-3)));down=Y>y+h}}
  g.globalAlpha=Math.min(1,pop,((e.show||1.9)-e.t)*5);panel(g,x,y,w,h,tx,down);for(let i=0;i<n;i++){const j=still?0:Math.round(Math.abs(Math.sin(e.t*9+i*1.6))*4);g.drawImage(H,x+5+i*iw+(e.joy?tw:0),y+7-j)}
  if(e.s)text(g,e.s,e.joy?x+7:x+n*iw+7,y+12,{col:e.face||e.joy?'#12182c':'#c4201c',out:''});g.globalAlpha=1}
