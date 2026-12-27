// Draws the speedometer and tachometer in pixels. The faces are drawn once and kept; needles, bars and numbers every frame.
import {mk} from './canvas.js';import {text} from './assets.js';import {reads} from './dials.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,A0=Math.PI*.75,SWEEP=Math.PI*1.5; // dials run clockwise from lower left to lower right
const TINY={0:'75557',1:'26227',2:'71747',3:'71717',4:'55711',5:'74717',6:'74757',7:'71122',8:'75757',9:'75717',K:'55655',M:'57755',H:'55755',P:'75744',R:'65655',N:'65555'};
const tiny=(g,s,cx,cy,col)=>{s=String(s);let x=Math.round(cx-(s.length*4-1)/2);const y=Math.round(cy-2.5);g.fillStyle=col;for(const ch of s){const m=TINY[ch];if(m)for(let r=0;r<5;r++)for(let c=0;c<3;c++)if(+m[r]>>(2-c)&1)g.fillRect(x+c,y+r,1,1);x+=4}};
const line=(g,x0,y0,x1,y1,col,w=1)=>{const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))));g.fillStyle=col;for(let i=0;i<=n;i++)g.fillRect(Math.round(x0+(x1-x0)*i/n-(w-1)/2),Math.round(y0+(y1-y0)*i/n-(w-1)/2),w,w)};
// seven-segment numbers
const SEG=[119,36,93,109,46,107,123,37,127,111];
const seg=(g,n,right,y,h,col,off,digits=3)=>{const w=Math.round(h*.55),t=Math.max(2,Math.round(h/8)),m=Math.round((h-t)/2),s=String(Math.max(0,Math.round(n)));
  for(let i=0;i<digits;i++){const ch=s[s.length-1-i],b=ch===undefined?0:SEG[+ch],x=right-(i+1)*w-i*(t+1),P=[[x+1,y,w-2,t],[x,y+1,t,m],[x+w-t,y+1,t,m],[x+1,y+m,w-2,t],[x,y+m+1,t,h-m-2],[x+w-t,y+m+1,t,h-m-2],[x+1,y+h-t,w-2,t]];
    P.forEach((p,q)=>{const on=b>>q&1;if(on||off){g.fillStyle=on?col:off;g.fillRect(...p)}})}};
const plate=(g,x,y,w,h,col,edge)=>{g.fillStyle=edge;g.fillRect(x+2,y,w-4,h);g.fillRect(x,y+2,w,h-4);g.fillRect(x+1,y+1,w-2,h-2);g.fillStyle=col;g.fillRect(x+2,y+2,w-4,h-4)};
const faces=new Map();
// one round face: ring, ticks, numbers, red zone
function face(D,R,tacho,night){const key=[D.id,R,tacho,night].join();let c=faces.get(key);if(c)return c;if(faces.size>60)faces.clear();faces.set(key,c=mk(R*2+1,R*2+1));const g=c.getContext('2d'),ink=night?D.lit:D.ink,bg=night&&D.dark||D.face;
  for(let y=-R;y<=R;y++)for(let x=-R;x<=R;x++){const d=Math.hypot(x,y);if(d>R+.3)continue;g.fillStyle=d>R-.8?'#0a0e1c':d>R-2.2?D.ring:D.weave&&(x+R>>1)+(y+R>>1)&1?D.weave:bg;g.fillRect(x+R,y+R,1,1)}
  const max=tacho?D.rmax:D.vmax,big=tacho?1:20,at=v=>A0+SWEEP*v/max,P=(v,r)=>[R+Math.cos(at(v))*r,R+Math.sin(at(v))*r];
  if(tacho)for(let v=D.red;v<=max+.001;v+=.04)for(const r of[R-3.4,R-4.4]){const[x,y]=P(v,r);g.fillStyle='#ff3028';g.fillRect(Math.round(x),Math.round(y),1,1)}
  const n=max/big,lr=R-(R>30?12:11),gap=SWEEP/n*lr,skip=gap<(tacho?7:14)?2:1;
  for(let i=0;i<=n*2;i++){const v=i*big/2,col=tacho&&v>=D.red?'#ff3028':D.hot&&!tacho&&v>D.hot?'#ffa030':ink,[a,b]=P(v,R-3),[e,f]=P(v,R-(i&1?5:7));line(g,a,b,e,f,col);if(!(i&1)&&(i/2)%skip===0&&(tacho||R>23&&!(i===n*2&&v>=100))){const[x,y]=P(v,lr-(tacho?0:v>=100?1:0));tiny(g,Math.round(v),x+.5,y+.5,col)}}
  return c}
function round(g,D,cx,cy,R,v,tacho,night){g.drawImage(face(D,R,tacho,night),cx-R,cy-R);const max=tacho?D.rmax:D.vmax,a=A0+SWEEP*cl(v/max,0,1.045),co=Math.cos(a),si=Math.sin(a);
  line(g,cx-co*4,cy-si*4,cx+co*(R-5),cy+si*(R-5),D.needle,R>28?2:1);g.fillStyle='#0a0e1c';g.fillRect(cx-3,cy-2,7,5);g.fillRect(cx-2,cy-3,5,7);g.fillStyle=D.ring;g.fillRect(cx-1,cy-1,3,3)}
const lcd=(g,s,cx,cy,col)=>{const w=String(s).length*8+5;g.fillStyle='#0a0e1c';g.fillRect(Math.round(cx-w/2),cy,w,15);text(g,s,Math.round(cx),cy-1,{al:.5,col,out:''})};
const unit=D=>D.unit==='m'?'MPH':'KMH';
const KINDS={
 round:{size:(D,s)=>{const[t,v]=radii(D,s);return[t*2+v*2-3,Math.max(t,v)*2+1]},draw(g,D,q,x,y,s,night){const[t,v]=radii(D,s),left=D.tach==='l',h=Math.max(t,v)*2+1,rt=[x+(left?t:v*2-4+t),y+h-1-t],sp=[x+(left?t*2-4+v:v),y+h-1-v];
   const T=()=>{round(g,D,...rt,t,q.r,1,night);lcd(g,q.gear,rt[0],rt[1]+Math.round(t*.36),'#ffd21e')},V=()=>{round(g,D,...sp,v,q.v,0,night);if(!s)tiny(g,unit(D),sp[0]+.5,sp[1]-6,night?D.lit:D.ink);lcd(g,Math.round(q.v),sp[0],sp[1]+Math.round(v*.3),'#fff')};if(t>=v){V();T()}else{T();V()}}},
 // S2000: a sweep of bars over a digital speed
 arc:{size:()=>[124,52],draw(g,D,q,x,y){plate(g,x,y,124,52,'#120d0c','#3a3032');const N=36,P=(u,r)=>{const a=Math.PI*(1.16+.68*u);return[x+62+Math.cos(a)*r*1.02,y+64+Math.sin(a)*r]};
   for(let i=0;i<N;i++){const u=(i+.5)/N,on=q.r/D.rmax>=(i+.4)/N,hot=u*D.rmax>=D.red-.6,[a,b]=P(u,58),[c,d]=P(u,50);line(g,a,b,c,d,on?hot?'#ff3028':'#ff9a2a':hot?'#4a1814':'#3c2614',2)}
   for(let i=0;i<=D.rmax;i++){if(D.rmax>9&&i&1)continue;const[a,b]=P(i/D.rmax,44);tiny(g,i,a,b,i>=D.red-.6?'#ff5a40':'#ffb868')}
   seg(g,q.v,x+72,y+28,18,'#ffa838','#2c1c10');tiny(g,unit(D),x+83,y+46,'#ffb868');text(g,q.gear,x+83,y+27,{al:.5,col:'#ffd21e',out:''})}},
 bar:{size:()=>[98,42],draw(g,D,q,x,y){const sx=x+97,sy=y+8;text(g,Math.round(q.v),sx-34,sy,{s:2,al:1});text(g,D.unit==='m'?'mph':'km/h',sx,sy+16,{al:1,col:'#c8d4ec'});text(g,q.gear,sx,sy-1,{al:1,col:'#ffd21e'});
   for(let i=0;i<16;i++){const on=q.rpm*16>i;g.fillStyle='#0a0e1c';g.fillRect(sx-97+i*6,sy-8,6,7);g.fillStyle=on?(i>13?'#ff4030':i>10?'#ffd21e':'#eef4ff'):'#3a4666';g.fillRect(sx-96+i*6,sy-7,4,5)}}},
 digi:{size:()=>[126,50],draw(g,D,q,x,y){plate(g,x,y,126,50,'#07140f','#2c3a36');const N=20;for(let i=0;i<N;i++){const h=5+Math.round(i*i*.036),on=q.r/D.rmax*N>i+.3,hot=(i+.5)/N*D.rmax>=D.red;g.fillStyle=on?hot?'#ff4030':'#58f0a0':hot?'#38100e':'#123428';g.fillRect(x+6+i*6,y+22-h,4,h)}
   for(let i=0;i<=D.rmax;i+=2)tiny(g,i,x+7+i/D.rmax*N*5.9,y+27,'#38a878');seg(g,q.v,x+66,y+31,15,'#7cffb8','#0e2a20');tiny(g,unit(D),x+76,y+43,'#38a878');text(g,q.gear,x+108,y+30,{al:.5,col:'#ffc840',out:''});g.fillStyle='#38a878';for(const[a,b,w,h]of[[98,30,20,1],[98,46,20,1],[98,30,1,17],[117,30,1,17]])g.fillRect(x+a,y+b,w,h)}},
 track:{size:(D,s)=>s?[59,59]:[79,79],draw(g,D,q,x,y,s,night){const R=s?29:39,c={...D,face:'#101218',ink:'#fff',ring:'#c8ccd4',needle:'#ffd21e',lit:'#ffb868',id:D.id},cx=x+R,cy=y+R;q.peak=Math.max(q.r,(q.peak||0));round(g,c,cx,cy,R,q.r,1,night);
   const a=A0+SWEEP*cl(q.peak/D.rmax,0,1);line(g,cx+Math.cos(a)*(R-9),cy+Math.sin(a)*(R-9),cx+Math.cos(a)*(R-3),cy+Math.sin(a)*(R-3),'#ff3028',2);
   const hot=q.r>D.red*.93;g.fillStyle='#0a0e1c';g.fillRect(x+R*2-11,y,12,12);g.fillStyle=hot?Math.floor(q.t*14)&1?'#ff3028':'#ffb0a0':'#4a1814';g.fillRect(x+R*2-10,y+1,10,10);
   text(g,q.gear,cx,cy-Math.round(R*.62),{al:.5,col:'#ffd21e'});lcd(g,Math.round(q.v),cx,cy+Math.round(R*.32),'#fff');if(!s)tiny(g,unit(D),cx+.5,cy+31,'#c8ccd4')}},
 hud:{size:()=>[104,46],draw(g,D,q,x,y){const G='#7cffc0',N=26;for(let i=0;i<N;i++){const on=q.r/D.rmax*N>i+.3,hot=(i+.5)/N*D.rmax>=D.red,Y=y+Math.round(9*((i/(N-1)-.5)*2)**2);g.fillStyle='#0a0e1c';g.fillRect(x+i*4,Y,4,8);g.fillStyle=on?hot?'#ff5a40':G:hot?'#6a2a28':'#24584a';g.fillRect(x+i*4+1,Y+1,2,6)}
   for(const[a,b]of[[-1,0],[1,0],[0,-1],[0,1],[1,1]])seg(g,q.v,x+66+a,y+20+b,22,'#0a0e1c',0);seg(g,q.v,x+66,y+20,22,G,0);text(g,D.unit==='m'?'mph':'km/h',x+103,y+31,{al:1,col:G});text(g,q.gear,x+103,y+16,{al:1,col:'#ffd21e'})}},
 logger:{size:()=>[134,54],draw(g,D,q,x,y){plate(g,x,y,134,54,'#0c0f18','#4a5264');const u=q.r/D.red;for(let i=0;i<10;i++){const on=u>.62+i*.036,c=['#30e070','#30e070','#30e070','#30e070','#ffd21e','#ffd21e','#ffd21e','#ff4030','#ff4030','#ff4030'][i];g.fillStyle=u>.97?Math.floor(q.t*16)&1?'#48a8ff':'#123058':on?c:'#262c3c';g.fillRect(x+8+i*12,y+4,9,5)}
   const W=122,w=Math.round(W*cl(q.r/D.rmax,0,1)),rx=Math.round(W*D.red/D.rmax);g.fillStyle='#1c2232';g.fillRect(x+6,y+12,W,8);g.fillStyle='#481a1c';g.fillRect(x+6+rx,y+12,W-rx,8);for(let i=0;i<w;i++){const f=i/rx;g.fillStyle=f<.55?'#38b8ff':f<.82?'#48e080':f<1?'#ffd21e':'#ff4030';g.fillRect(x+6+i,y+12,1,8)}
   for(let i=1;i<D.rmax;i++){const X=x+6+Math.round(W*i/D.rmax);g.fillStyle='#0c0f18';g.fillRect(X,y+12,1,8);tiny(g,i,X+.5,y+24,i>=D.red?'#ff6a58':'#8a98b8')}
   seg(g,q.v,x+43,y+30,17,'#fff','#1a2030');tiny(g,unit(D),x+12,y+49.5,'#8a98b8');text(g,q.gear,x+67,y+24,{s:2,al:.5,col:'#ffd21e',out:''});tiny(g,'RPM',x+118,y+49.5,'#8a98b8');text(g,Math.round(q.r*10)*100,x+128,y+30,{al:1,col:'#c8d4ec',out:''})}},
};
const radii=(D,s)=>s?D.big?[27,20]:[24,22]:D.big?[36,26]:[31,29];
export const sizeOf=(D,small)=>KINDS[D.kind].size(D,small);
// keep: an object that lives as long as the race, for the peak marker
export function drawGauge(g,D,x,y,{spd,rpm,gear,t=0,small=false,night=false,keep={}}){const q=reads(D,spd,rpm);g.imageSmoothingEnabled=false;Object.assign(q,{rpm,gear,t,peak:keep.peak});KINDS[D.kind].draw(g,D,q,Math.round(x),Math.round(y),small,night);keep.peak=q.peak}
