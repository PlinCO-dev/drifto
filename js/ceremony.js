// The prize-giving: a night stage in the mountains, the winning car seen face-on, turning on the podium, a cup coming down out of the lights,
// confetti and a crowd. Drawn small and scaled up, like the game itself. kind: 'career', 'gold', 'diehard'
// (red and black, with a banner that counts the awards: n) or 'mk5' (cold white light).
import {drawFace,drawBig,glint,text} from './assets.js';import {mk} from './canvas.js';
const CUP=['..GGGGGGGGGGGG..','..GYYWWYYYYYGD..','GGGYYWWYYYYYGDGG','G.GYYWWYYYYYGD.G','G.GYYWWYYYYYGD.G','GGGYYWYYYYYYGDGG','..GYYWYYYYYYGD..','...GYYYYYYYGD...','....GYYYYYGD....','.....GYYYGD.....','......GYGD......','......GYGD......','.....GYYYGD.....','....KKKKKKKK....','....KSSSSSSK....','...KKKKKKKKKK...'],COL={G:'#c8860e',Y:'#ffc928',W:'#fff6c0',D:'#8a5208',K:'#2a2030',S:'#e8e0c8'};
const cup=(()=>{let c;return()=>{if(c)return c;c=mk(18,18);const g=c.getContext('2d');CUP.forEach((r,y)=>[...r].forEach((k,x)=>{if(COL[k]){g.fillStyle='#140d18';g.fillRect(x,y,3,3)}}));CUP.forEach((r,y)=>[...r].forEach((k,x)=>{if(COL[k]){g.fillStyle=COL[k];g.fillRect(x+1,y+1,1,1)}}));return c}})();
const rnd=n=>{const s=Math.sin(n*127.1)*43758.5;return s-Math.floor(s)},ease=t=>{t=Math.max(0,Math.min(1,t));return 1-(1-t)**3};
const LIGHT={gold:'255,210,90',career:'255,225,190',diehard:'255,70,60',mk5:'150,215,255'},PAPER={gold:['#ffd84a','#fff3b0','#e09a18','#fff'],career:['#e23a2e','#ffd21e','#58c8a8','#5a8af0','#f088b0','#fff'],diehard:['#e0262c','#f4f4f0','#8e1420','#ffd21e'],mk5:['#dfe8f4','#8ad0ff','#5a6478','#fff']};
// a cloth banner let down from the lights, swaying a little
function banner(g,cx,y,t,lines,[cloth,dark,ink],still){const W=Math.max(...lines.map(([s,k])=>[...s].length*9*k))+34,H=lines.reduce((a,[,k])=>a+20*k,10),x0=cx-W/2|0,off=x=>still?0:Math.round(Math.sin(x*.045+t*2)*1.6);
  g.fillStyle='#c8ccd4';g.fillRect(x0+12,0,1,y+4);g.fillRect(x0+W-13,0,1,y+4);
  for(let x=0;x<W;x+=2){const d=off(x),cut=Math.abs((x/12%2)-1)*7|0;g.fillStyle=dark;g.fillRect(x0+x,y+d-2,2,H+4+cut);g.fillStyle=x<4||x>W-6?dark:cloth;g.fillRect(x0+x,y+d,2,H+cut);g.fillStyle=ink;g.fillRect(x0+x,y+d+2,2,1);g.fillRect(x0+x,y+d+H-3,2,1)}
  let v=y+6;for(const[s,k]of lines){const m=[...s].length;text(g,s,cx+off(W/2),v,{col:ink,out:'#140a10',s:k,al:.5});v+=20*k}return y+H+7}
export function ceremony(g,w,h,t,{id,look,kind,n=0,still}){if(still)t=5+Math.floor(t)%1;g.imageSmoothingEnabled=false;const side=w>h,cx=Math.round(w*(side?.31:.5)),fy=Math.round(h*(side?.62:.36));
  ['#0b1030','#121a44','#1b2458','#28306c','#3a3a80'].forEach((c,i)=>{g.fillStyle=c;g.fillRect(0,Math.floor(fy*i/5),w,Math.ceil(fy/5)+1)});
  g.fillStyle='#dfe6ff';for(let i=0;i<60;i++)if(rnd(i+Math.floor(t*2)*.01*(i%7===0))>.2)g.fillRect(rnd(i)*w|0,rnd(i+99)*fy*.6|0,1,1);
  for(const[c,b,a,k]of[['#1a2350',.5,26,.021],['#111838',.36,18,.033]]){g.fillStyle=c;for(let x=0;x<w;x+=2){const m=fy*b+Math.sin(x*k+b*9)*a+Math.sin(x*k*2.7)*a*.4|0;g.fillRect(x,fy-m*.55|0,2,m)}}
  // fireworks over the ridge
  for(let i=0;i<4;i++){const T=t*.55+i*.27,n=Math.floor(T),p=T-n,X=(.12+.76*rnd(n*7+i))*w,Y=(.1+.25*rnd(n*13+i))*fy;if(t<1.4)break;g.fillStyle=['#ffd84a','#ff6a8a','#7ae0ff','#b48aff'][(n+i)%4];if(p<.7)for(let k=0;k<20;k++){const a=k/20*6.283,r=ease(p*1.5)*30*(k%2?1:.62);if(rnd(k+n)>p*1.3)g.fillRect(X+Math.cos(a)*r|0,Y+Math.sin(a)*r+p*p*18|0,2,2)}}
  // stage lights
  g.globalCompositeOperation='lighter';for(let i=0;i<4;i++){const a=(i-1.5)*.32+Math.sin(t*.8+i*1.9)*.16*(still?0:1),x=w*(.14+.24*i),on=Math.min(1,Math.max(0,t*2-i*.4));g.fillStyle=`rgba(${LIGHT[kind]},${.13*on})`;g.beginPath();g.moveTo(x-4,0);g.lineTo(x+4,0);g.lineTo(cx+a*70+46,fy+22);g.lineTo(cx+a*70-46,fy+22);g.fill()}g.globalCompositeOperation='source-over';
  // stage, and a round podium with the car turning on top of it
  g.fillStyle='#1c1830';g.fillRect(0,fy,w,h-fy);g.fillStyle='#2a2444';for(let y=fy+6;y<h;y+=9)g.fillRect(0,y,w,1);
  const Q=.31,el=(y,r,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(cx,y,r,r*Q,0,0,7);g.fill()},drum=(y,r,d,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(cx,y+d,r,r*Q,0,0,Math.PI);g.lineTo(cx-r,y);g.lineTo(cx+r,y);g.fill()},top=fy-4;
  el(top+45,112,'#0e0b1c');drum(top+24,106,16,'#232040');drum(top+24,106,3,'#8a5a14');el(top+24,106,'#d9a62c');el(top+24,103,'#383158');
  drum(top,88,22,'#5a3c10');drum(top,88,19,'#c8202c');drum(top,88,4,'#8a5a14');el(top,88,'#ffd24a');el(top,85,'#4a4270');el(top,70,'#564d80');
  const turn=Math.PI/2-.35+t*.75,spin=still?1.2:turn-.5*Math.sin(turn-Math.PI/2);g.fillStyle='#6a6098';for(let i=0;i<16;i++){const a=i/16*6.283+spin;for(let r=72;r<83;r+=2)g.fillRect(cx+Math.cos(a)*r|0,top+Math.sin(a)*r*Q|0,2,1)} // it lingers with its nose to the front; marks on the turntable show it moving
  g.fillStyle='#fff0b0';for(let i=0;i<26;i++){const a=i/26*Math.PI;if((i+Math.floor(t*4))%3)g.fillRect(cx+Math.cos(a)*105-1|0,top+30+Math.sin(a)*105*Q|0,2,2)}
  {const x=cx,y=top+30;g.fillStyle='#ffd24a';g.fillRect(x-2,y,5,13);g.fillRect(x-5,y+2,3,3);g.fillRect(x-6,y+12,13,3)} // number one
  const rise=Math.round((1-ease((t-.3)/1))*26);g.save();g.globalAlpha=still?1:Math.max(0,Math.min(1,(t-.3)*1.8));
  {g.fillStyle='#17122c99';const c=Math.abs(Math.cos(spin)),s=Math.abs(Math.sin(spin));g.beginPath();g.ellipse(cx,top,32+c*50,(14+s*66)*Q,0,0,7);g.fill()}
  if(!drawFace(g,id,look,spin,cx,top-rise)&&t>3){g.translate(cx-88,top-114);drawBig(g,id,look,spin)}g.restore(); // no podium art, offline perhaps: the garage picture will do
  if(kind==='gold'||look.split('|')[1]==='gold')for(let i=0;i<2;i++)glint(g,cx,top-20,t+i*1.7,2);
  // the banner, or the cup
  if(kind==='diehard'||kind==='mk5'){const y=Math.round(-90+ease((t-.6)/1.3)*98);kind==='mk5'?banner(g,cx,y,t,[['A90 SUPRA',2],['KEEP MOVING FORWARD',1]],['#23262f','#0f1118','#e8f0ff'],still):banner(g,cx,y,t,[['DIEHARD',2],[n>1?`AWARD x${n}`:'AWARD',1]],['#b81c24','#4a0a10','#f8f4ea'],still);if(t>2)for(let i=0;i<2;i++)glint(g,cx,top-20,t+i*1.7,2)}
  else{const k=3,cy=Math.round(-60+ease((t-.8)/1.5)*(Math.max(4,fy-142)+60)+Math.sin(t*2.2)*2*(still?0:1));g.fillStyle='#ffe07a';if(t>2)for(let i=0;i<12;i++){const a=i/12*6.283+t*.4,r=34+(i%2)*7;g.globalAlpha=.55;g.fillRect(cx+Math.cos(a)*r|0,cy+26+Math.sin(a)*r|0,3,3)}g.globalAlpha=1;g.drawImage(cup(),cx-27,cy,18*k,18*k);glint(g,cx,cy+30,t*1.2+.3,1);}
  // the crowd in front
  for(let r=0;r<2;r++)for(let i=0;i<w/13+1;i++){const n=i+r*50,x=i*13+r*6-4,hop=still?0:Math.max(0,Math.sin(t*(5+rnd(n)*3)+n*2))*4,y=h-22+r*11-hop|0;g.fillStyle=r?'#0a0814':'#141026';g.fillRect(x,y,9,30);g.fillRect(x+1,y-7,7,7);if(rnd(n+5)>.45){g.fillRect(x-2,y-9,2,12);g.fillRect(x+9,y-9,2,12)}if(!still&&rnd(n+Math.floor(t*5)*3.3)>.985){g.fillStyle='#fff';g.fillRect(x+1,y-10,6,6)}}
  // confetti
  if(t>1.2){const C=PAPER[kind];for(let i=0;i<110;i++){const v=22+rnd(i)*26,p=still?rnd(i+8)*(h+20):(t-1.2)*v-rnd(i+8)*h*.9;if(p<0)continue;const y=p%(h+20)-10,x=(rnd(i+3)*w+Math.sin(t*2+i)*7+w)%w,f=Math.sin(t*7+i);g.fillStyle=C[i%C.length];g.fillRect(x|0,y|0,f>0?3:2,Math.abs(f)>.5?2:1)}}}
