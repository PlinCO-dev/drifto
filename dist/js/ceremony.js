// The prize-giving: a night stage in the mountains, the winning car turning on its stand, a cup coming down out of the lights,
// confetti and a crowd. Drawn small and scaled up, like the game itself. kind: 'career' or 'gold'.
import {drawBig,glint} from './assets.js';import {mk} from './canvas.js';
const CUP=['..GGGGGGGGGGGG..','..GYYWWYYYYYGD..','GGGYYWWYYYYYGDGG','G.GYYWWYYYYYGD.G','G.GYYWWYYYYYGD.G','GGGYYWYYYYYYGDGG','..GYYWYYYYYYGD..','...GYYYYYYYGD...','....GYYYYYGD....','.....GYYYGD.....','......GYGD......','......GYGD......','.....GYYYGD.....','....KKKKKKKK....','....KSSSSSSK....','...KKKKKKKKKK...'],COL={G:'#c8860e',Y:'#ffc928',W:'#fff6c0',D:'#8a5208',K:'#2a2030',S:'#e8e0c8'};
const cup=(()=>{let c;return()=>{if(c)return c;c=mk(18,18);const g=c.getContext('2d');CUP.forEach((r,y)=>[...r].forEach((k,x)=>{if(COL[k]){g.fillStyle='#140d18';g.fillRect(x,y,3,3)}}));CUP.forEach((r,y)=>[...r].forEach((k,x)=>{if(COL[k]){g.fillStyle=COL[k];g.fillRect(x+1,y+1,1,1)}}));return c}})();
const rnd=n=>{const s=Math.sin(n*127.1)*43758.5;return s-Math.floor(s)},ease=t=>{t=Math.max(0,Math.min(1,t));return 1-(1-t)**3};
let car=null;
export function ceremony(g,w,h,t,{id,look,kind,still}){if(still)t=5+Math.floor(t)%1;g.imageSmoothingEnabled=false;const side=w>h,cx=Math.round(w*(side?.31:.5)),fy=Math.round(h*(side?.62:.36));
  ['#0b1030','#121a44','#1b2458','#28306c','#3a3a80'].forEach((c,i)=>{g.fillStyle=c;g.fillRect(0,Math.floor(fy*i/5),w,Math.ceil(fy/5)+1)});
  g.fillStyle='#dfe6ff';for(let i=0;i<60;i++)if(rnd(i+Math.floor(t*2)*.01*(i%7===0))>.2)g.fillRect(rnd(i)*w|0,rnd(i+99)*fy*.6|0,1,1);
  for(const[c,b,a,k]of[['#1a2350',.5,26,.021],['#111838',.36,18,.033]]){g.fillStyle=c;for(let x=0;x<w;x+=2){const m=fy*b+Math.sin(x*k+b*9)*a+Math.sin(x*k*2.7)*a*.4|0;g.fillRect(x,fy-m*.55|0,2,m)}}
  // fireworks over the ridge
  for(let i=0;i<4;i++){const T=t*.55+i*.27,n=Math.floor(T),p=T-n,X=(.12+.76*rnd(n*7+i))*w,Y=(.1+.25*rnd(n*13+i))*fy;if(t<1.4)break;g.fillStyle=['#ffd84a','#ff6a8a','#7ae0ff','#b48aff'][(n+i)%4];if(p<.7)for(let k=0;k<20;k++){const a=k/20*6.283,r=ease(p*1.5)*30*(k%2?1:.62);if(rnd(k+n)>p*1.3)g.fillRect(X+Math.cos(a)*r|0,Y+Math.sin(a)*r+p*p*18|0,2,2)}}
  // stage lights
  g.globalCompositeOperation='lighter';for(let i=0;i<4;i++){const a=(i-1.5)*.32+Math.sin(t*.8+i*1.9)*.16*(still?0:1),x=w*(.14+.24*i),on=Math.min(1,Math.max(0,t*2-i*.4));g.fillStyle=`rgba(255,${kind==='gold'?210:225},${kind==='gold'?90:190},${.13*on})`;g.beginPath();g.moveTo(x-4,0);g.lineTo(x+4,0);g.lineTo(cx+a*70+46,fy+22);g.lineTo(cx+a*70-46,fy+22);g.fill()}g.globalCompositeOperation='source-over';
  // stage and stand
  g.fillStyle='#1c1830';g.fillRect(0,fy,w,h-fy);g.fillStyle='#2a2444';for(let y=fy+6;y<h;y+=9)g.fillRect(0,y,w,1);
  const el=(y,r,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(cx,y,r,r*.36,0,0,7);g.fill()};el(fy+22,96,'#0e0b1c');el(fy+17,94,'#8a5a14');el(fy+13,94,'#d9a62c');el(fy+11,90,'#3a3358');el(fy+10,86,'#4a4270');
  g.fillStyle='#fff0b0';for(let i=0;i<22;i++){const a=i/22*6.283;if(Math.sin(a)>-.1&&(i+Math.floor(t*4))%3)g.fillRect(cx+Math.cos(a)*92-1|0,fy+15+Math.sin(a)*33|0,2,2)}
  const c=car||(car=mk(204,216)),q=c.getContext('2d'),rise=Math.round((1-ease(t/1.1))*30);q.clearRect(0,0,204,216);drawBig(q,id,look,still?.7:.7+t*.7);g.globalAlpha=Math.min(1,t*1.6);g.drawImage(c,cx-88,fy-114+rise);g.globalAlpha=1;
  if(kind==='gold'||look.endsWith('gold'))for(let i=0;i<2;i++)glint(g,cx,fy-6,t+i*1.7,1.8);
  // the cup
  const k=3,cy=Math.round(-60+ease((t-.8)/1.5)*(Math.max(4,fy-150)+60)+Math.sin(t*2.2)*2*(still?0:1));g.fillStyle='#ffe07a';if(t>2)for(let i=0;i<12;i++){const a=i/12*6.283+t*.4,r=34+(i%2)*7;g.globalAlpha=.55;g.fillRect(cx+Math.cos(a)*r|0,cy+26+Math.sin(a)*r|0,3,3)}g.globalAlpha=1;g.drawImage(cup(),cx-27,cy,18*k,18*k);glint(g,cx,cy+30,t*1.2+.3,1);
  // the crowd in front
  for(let r=0;r<2;r++)for(let i=0;i<w/13+1;i++){const n=i+r*50,x=i*13+r*6-4,hop=still?0:Math.max(0,Math.sin(t*(5+rnd(n)*3)+n*2))*4,y=h-22+r*11-hop|0;g.fillStyle=r?'#0a0814':'#141026';g.fillRect(x,y,9,30);g.fillRect(x+1,y-7,7,7);if(rnd(n+5)>.45){g.fillRect(x-2,y-9,2,12);g.fillRect(x+9,y-9,2,12)}if(!still&&rnd(n+Math.floor(t*5)*3.3)>.985){g.fillStyle='#fff';g.fillRect(x+1,y-10,6,6)}}
  // confetti
  if(t>1.2){const C=kind==='gold'?['#ffd84a','#fff3b0','#e09a18','#fff']:['#e23a2e','#ffd21e','#58c8a8','#5a8af0','#f088b0','#fff'];for(let i=0;i<110;i++){const v=22+rnd(i)*26,p=still?rnd(i+8)*(h+20):(t-1.2)*v-rnd(i+8)*h*.9;if(p<0)continue;const y=p%(h+20)-10,x=(rnd(i+3)*w+Math.sin(t*2+i)*7+w)%w,f=Math.sin(t*7+i);g.fillStyle=C[i%C.length];g.fillRect(x|0,y|0,f>0?3:2,Math.abs(f)>.5?2:1)}}}
