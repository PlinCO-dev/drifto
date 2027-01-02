// Liveries: paint schemes laid over the finished car art. A livery is a function that says which of its colours goes at a
// point on the body, so every design fits every car and turns with it. No DOM.
// A point p: x 0 nose .. 1 tail, y -1 .. 1 across, a = |y|, z 0 ground .. 1 roof, top = facing up (else a flank),
// X and Y in mm, Z height in mm, hood / roof / deck / side = which panel, s = shape of this car. Answer 0 = the paint underneath.
import {GLYPHS} from './glyphs.js';import {bodyOf} from './data.js';
const W='#f4f4f0',K='#1e2029',R='#dc2c30',B='#2456c8',Y='#f4c81e',O='#f0701e',G='#2f9a56',T='#28b4b4',P='#f07ab0',V='#6a3cb0',S='#aab4c4',N='#1c2c60',C='#e6d8b4';
const fr=v=>v-Math.floor(v),h2=(a,b)=>fr(Math.sin(a*127.1+b*311.7)*43758.5453);
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return(h2(i,j)*(1-u)+h2(i+1,j)*u)*(1-v)+(h2(i,j+1)*(1-u)+h2(i+1,j+1)*u)*v};
// ---- brushes ----
const band=(v,c,w)=>Math.abs(v-c)<w;
const DIG={0:'757557',1:'262227',2:'717477',3:'717177',4:'557111',5:'747177',6:'747577',7:'711111',8:'757577',9:'757177'};
const dig=(ch,c,r)=>c>=0&&c<3&&r>=0&&r<6&&(+DIG[ch][r]>>(2-c)&1);
Object.assign(DIG,{D:'655556',I:'722227',E:'747447',H:'557555',A:'255755',R:'656555',X:'552255',' ':'000000'});
const num=(n,u,v,s)=>{n=String(n);const w=n.length*4-1,c=Math.floor(u/s+w/2),r=Math.floor(v/s+3);if(c<0||c>=w||c%4===3)return 0;return dig(n[c>>2],c%4,r)};
const kan=(ch,u,v,s)=>{const c=Math.floor(u/s+8),r=Math.floor(v/s+8);return c>=0&&c<17&&r>=0&&r<18&&GLYPHS[ch]?.[1][r]>>(c+1)&1};
// lettering reads the right way up from whichever side it is seen
const doorU=p=>(p.X-(p.s.door[0]+p.s.door[1])/2)*(p.y>0?-1:1);
const plate=(p,n,c,ink,r=300)=>{if(p.roof){const u=-(p.X-p.roofC),v=p.Y;if(Math.hypot(u,v)<r*1.25)return num(n,u,v,80)?ink:c}else if(p.side){const u=doorU(p),v=640-p.Z;if(Math.hypot(u,v*1.1)<r)return num(n,u,v,74)?ink:c}return 0};
const stripes=(p,c,w,i)=>p.top&&!p.side&&band(Math.abs(p.Y),c,w)?i:0;
const slash=(p,at,w,lean)=>band(p.X+(p.side?p.Z*lean:900*lean+Math.abs(p.Y)*lean*.5),at,w);
const flame=(p,reach,n)=>{const v=p.side?p.Z/520:p.Y/330,t=Math.abs(fr(v*n)-.5)*2;return p.X<reach*(.35+.65*Math.pow(1-t,.7)*(.7+.5*h2(Math.floor(v*n),3)))};
const bolt=(p,z,h)=>{const u=p.X/420,k=(fr(u)*2-1)*h;return p.side&&band(p.Z+k*(Math.floor(u)&1?1:-1),z,h*.55)};
const petal=(p,n,q)=>{const u=p.X/n,v=(p.side?p.Z+(p.y>0?4000:0):p.Y+9000)/n,i=Math.floor(u),j=Math.floor(v);if(h2(i,j)>q)return 0;const a=Math.atan2(v-j-.5,u-i-.5)+h2(j,i)*6,r=Math.hypot(u-i-.5,v-j-.5);return r<.13?2:r<.24+.19*Math.abs(Math.cos(a*2.5))?1:0};
// id: name, what it looks like, price, c: colours ('' = stands out from any paint), base: covers the car's own paint, only: the one car it is made for
const L=(name,info,cost,c,f,o={})=>({name,info,cost,c,f,...o});
export const LIVERIES={
 // ---- for every car ----
 stripe:L('Twin stripes','Two stripes, nose to tail.',12000,[''],p=>stripes(p,230,95,1)),
 carbon:L('Carbon bonnet','Bare woven bonnet and boot.',15000,['#30333d','#484c58'],p=>p.top&&(p.hood||p.deck)&&p.a<.8?(Math.floor(p.X/110)+Math.floor((p.Y+4000)/110)&1?1:2):0),
 split:L('Two-tone','A dark lower half with a pinstripe.',15000,[K,''],p=>p.side?p.Z<560?1:p.Z<625?2:0:0),
 slash:L('Speed slash','Three slashes thrown back over the doors.',18000,['',R],p=>!p.top||p.side||p.roof||p.deck?slash(p,2500,150,.55)?1:slash(p,2880,90,.55)?2:slash(p,3160,55,.55)?1:0:0),
 check:L('Chequered tail','Race flag fading in towards the back.',20000,[W,K],p=>{const u=Math.floor(p.X/170),v=Math.floor((p.side?p.Z:p.Y+3400)/170);return p.x>.62+.2*h2(u,v)?(u+v&1?1:2):0}),
 camo:L('Digital camo','Square-cut blocks in three greys.',22000,['#5c6470','#8d95a2','#343944'],p=>{const u=Math.floor(p.X/150),v=Math.floor((p.side?p.Z:p.Y+6000)/150),n=noise(u*.42,v*.42)*.75+h2(u,v)*.25;return n<.36?3:n<.52?1:n<.66?2:0}),
 petals:L('Night blossom','Cherry petals blown over the bodywork.',25000,['#f7b2cd','#fff2f6'],p=>petal(p,400,.3+.45*p.x)),
 fire:L('Bonnet fire','Old-school flames off the front wheels.',28000,[R,O,Y],p=>flame(p,1150,3)?3:flame(p,1600,3)?2:flame(p,1850,3)?1:0),
 // ---- made for one car ----
 pass:L('Mountain pass','White over black with the 峠 sign on the bonnet and doors.',45000,[W,K,R],p=>p.hood&&kan('峠',-p.Y,-(p.X-p.hoodC),46)?3:p.side&&kan('峠',doorU(p),660-p.Z,34)?3:p.Z<600||p.side&&slash(p,3300,240,.5)?2:1,{only:'ae86'}),
 paper:L('Paper round','Cream with a red coachline and number 86.',38000,[C,R,W,K],p=>plate(p,86,3,4)||(p.side&&band(p.Z,760,45)||p.top&&!p.side&&band(p.a,.72,.05)?2:1),{only:'ae86'}),
 surf:L('Surf break','Blue swell curling along the sides.',45000,[W,B,T],p=>{const z=(p.side?p.Z:920+p.Y*p.Y/4000),w=560+170*Math.sin(p.X/330)+p.x*220;return z<w-130?2:z<w?3:1},{only:'rps13'}),
 arcade:L('Arcade night','Neon grid on a violet dusk.',40000,['#241a4a',P,T],p=>{const g=p.side?p.Z:p.Y+3000;return band(fr(p.X/420),.5,.075)?2:band(fr(g/300),.5,.09)?3:1},{only:'rps13'}),
 spray:L('Street spray','Pink and blue thrown on with a spray can.',45000,[W,P,B,K],p=>{const n=noise(p.X/360,(p.side?p.Z:p.Y+3000)/260),m=noise(p.X/90,p.Y/90+p.Z/80);return p.x<.2+n*.3?2:p.x>.62+n*.3-.1?3:m>.86?4:1},{only:'s15'}),
 blade:L('Silver blade','Knife-cut silver over deep blue.',40000,[N,S,W],p=>{const v=p.side?p.Z-430-p.X*.1:560-Math.abs(p.Y)-p.X*.09;return v>0&&v<170?2:v>=170&&v<215?3:1},{only:'s15'}),
 rotor:L('Rotor heart','Triangles spinning over the bonnet and tail.',52000,[Y,K,R],p=>{const c=p.hood?p.hoodC:p.deck?p.deckC:0;if(c){const u=p.X-c,v=p.Y,r=Math.hypot(u,v),t=Math.cos(((Math.atan2(v,u)+7.33)%(Math.PI*2/3))-Math.PI/3);if(r*t<230)return r<95?3:2}return p.side&&p.Z<470?2:p.side&&p.Z<520?3:1},{only:'fd3s'}),
 lava:L('Lava flow','Cracked black crust with fire beneath.',48000,['#26222a',O,Y],p=>{const u=p.X/300,v=(p.side?p.Z+900:p.Y+3000)/260,n=Math.abs(noise(u,v)-.5)+Math.abs(noise(u*2.1+9,v*2.1)-.5)*.35;return n<.05?3:n<.115?2:1},{only:'fd3s'}),
 nine:L('Nine thousand','Tachometer ticks racing to the red.',45000,[W,K,R],p=>{const t=p.side?band(p.Z,660,95):p.top&&band(p.a,.62,.16);return t&&fr(p.X/210)<.52?p.x>.66?3:2:1},{only:'ap1'}),
 breeze:L('Coast breeze','Open-top pastels, sky into sand.',38000,['#8fd0ea',W,'#f6c89a'],p=>{const d=p.x+(h2(Math.floor(p.X/60),Math.floor((p.Y+p.Z)/60))-.5)*.12;return d<.38?1:d<.6?2:3},{only:'ap1'}),
 tower:L('Orange tower','Big block numbers and black sills.',52000,[O,K,W],p=>plate(p,80,3,2,330)||(p.side&&p.Z<430||p.deck||stripes(p,0,120,1)&&p.hood?2:1),{only:'jza80'}),
 dragon:L('Green dragon','Scales from nose to tail.',55000,['#1f7a4c','#0f4a34',Y],p=>{const j=Math.floor(p.X/150),v=(p.side?p.Z:p.Y+3000)/190+(j&1)*.5,q=Math.hypot(fr(v)-.5,fr(p.X/150));return q>.78?2:p.x<.12||q<.16?3:1},{only:'jza80'}),
 works:L('Works blue','Touring car blocks in blue, white and red.',45000,[B,W,R],p=>{const v=p.X+(p.side?p.Z*.8:700+Math.abs(p.Y)*.35);return plate(p,32,2,1)||(v<2150?1:v<2300?3:v<3900?2:v<4050?3:1)},{only:'r32'}),
 iron:L('Iron mask','Gunmetal with a red bonnet and face.',42000,['#4a515e',R,K],p=>p.hood||p.x<.09?p.a>.8?3:2:p.side&&p.Z<420?3:1,{only:'r32'}),
 aurora:L('Aurora','Northern lights over midnight blue.',58000,['#141c48','#2f6fd8','#39d0a8','#a060e0'],p=>{const z=p.side?p.Z:780+Math.abs(p.Y)*.3,w=520+150*Math.sin(p.X/520)+80*Math.sin(p.X/190+2),d=z-w;return d>0&&d<70?3:d>=70&&d<170?2:d>=170&&d<230?4:1},{only:'r34'}),
 circuit:L('Circuit board','Copper traces on deep green.',52000,['#10463a','#e0a050'],p=>{const s=210,u=Math.floor(p.X/s),v=Math.floor((p.side?p.Z:p.Y+4200)/s),f=fr(p.X/s),g=fr((p.side?p.Z:p.Y+4200)/s),k=h2(u,v);return Math.hypot(f-.5,g-.5)<(k<.3?.27:0)||(k<.68?band(g,.5,.11):band(f,.5,.11))?2:1},{only:'r34'}),
 stage:L('Gravel stage','Red and white rally cut with a door number.',48000,[W,R,K],p=>plate(p,6,1,3)||(p.X+(p.side?-p.Z*.9:-700)<700||p.X+(p.side?p.Z*.9:700)>3900?2:p.side&&p.Z<400?2:1),{only:'evo6'}),
 storm:L('Thunderhead','Yellow lightning down both sides.',45000,['#39404e',Y,W],p=>bolt(p,620,120)?2:p.hood&&band(Math.abs(p.Y)-p.X*.22,40,60)?2:1,{only:'evo6'}),
 star:L('Star field','Gold stars across rally blue.',48000,[ '#1f3f9c',Y],p=>{const n=430,u=p.X/n,v=(p.side?p.Z+200:p.Y+4300)/n,i=Math.floor(u),j=Math.floor(v),a=Math.atan2(v-j-.5,u-i-.5),r=Math.hypot(u-i-.5,v-j-.5);return h2(i,j)<.62&&r<.17+.17*Math.pow(Math.abs(Math.cos(a*2.5)),2)?2:1},{only:'gc8'}),
 snow:L('Snow drift','Blue ice under a layer of fresh powder.',42000,['#2f74c0',W,'#a8d8f0'],p=>{const w=(p.side?p.Z:900)-560-130*noise(p.X/230,p.y>0?3:8);return w>60?2:w>0?3:1},{only:'gc8'}),
 falcon:L('Falcon','Black wings spread over silver.',45000,['#c2c8d2',K,R],p=>{const v=p.side?p.Z-330-(p.X-900)*.17:0;if(p.side)return p.X>900&&v>0&&v<270&&fr((p.X-p.Z*.6)/330)>.18?2:p.Z<330?3:1;return p.roof||p.deck&&p.a>.45?2:1},{only:'ant10'}),
 ramen:L('Late-night ramen','Red lantern colours and a bowl-rim border.',38000,['#c8262c',C,K],p=>{const z=p.side?p.Z:0;if(p.side&&z>450&&z<640){const f=fr(p.X/260),g=(z-450)/190;return band(f,.5,.42)&&band(g,.5,.36)&&!(band(f,.5,.26)&&band(g,.5,.18))?1:2}return p.top&&band(p.a,.78,.06)?2:p.Z<330?3:1},{only:'ant10'}),
 seoul:L('Seoul nights','Magenta city lights streaking past.',45000,['#1c1a30','#f03c98','#38c8e8',W],p=>{const r=Math.floor((p.side?p.Z:p.Y+3000)/75),k=h2(r,7),f=fr(p.X/(700+900*k)+k*9);return k<.62&&f<.2+k*.4?(k<.25?2:k<.5?3:4):1},{only:'bk'}),
 tiger:L('White tiger','Black stripes over pale silver.',48000,['#eceef0',K],p=>{const m=p.side?p.Z/700:Math.abs(p.Y)/800+.2,v=p.X/300+noise(p.X/200,p.Z/200+p.Y/300)*1.1+m*.6;return fr(v)<.34*m+.05?2:1},{only:'bk'}),
 pony:L('Stallion','White with wide blue stripes and sills.',40000,[W,B],p=>stripes(p,280,190,2)||(p.side&&p.Z<440&&p.Z>330?2:1),{only:'fox'}),
 radio:L('Radio days','Brown, orange and yellow seventies bands.',38000,[C,'#7a3c20',O,Y],p=>{const v=p.side?p.Z-p.X*.05:1000-Math.abs(p.Y)*.75;return band(v,330,65)?2:band(v,460,65)?3:band(v,590,65)?4:1},{only:'fox'}),
 bumble:L('Hornet','Yellow and black with a stinger tail.',42000,[Y,K],p=>stripes(p,300,170,2)||(p.x>.72&&fr(p.X/330)<.5||p.side&&p.Z<330?2:1),{only:'z28'}),
 route:L('Route 28','Highway tarmac with the dashed line.',38000,['#4a4e58',Y,W],p=>plate(p,28,3,1)||(p.top&&!p.side&&p.a<.09&&fr(p.X/620)<.6?2:p.side&&band(p.Z,430,34)?3:1),{only:'z28'}),
 endur:L('Endurance','Yellow and white, racing through the night.',50000,[Y,K,W],p=>plate(p,64,3,2)||(p.X+(p.side?p.Z:700)>3500?2:p.hood&&band(p.a,.28,.1)?2:1),{only:'c6'}),
 patriot:L('Fourth of July','Stars up front, stripes behind.',50000,[N,W,R],p=>{if(p.X<1750){const n=300,u=p.X/n,v=(p.side?p.Z:p.Y+3000)/n;return Math.hypot(fr(u)-.5,fr(v)-.5)<.2?2:1}return fr((p.side?p.Z:p.Y+3000)/260)<.5?2:3},{only:'c6'}),
 venom:L('Venom','Snakeskin fading into poison green.',58000,['#1d2a20','#58c83c'],p=>{const u=(p.X+p.Y)/210,v=(p.X-p.Y+(p.side?p.Z*2:0))/210;return Math.max(Math.abs(fr(u)-.5),Math.abs(fr(v)-.5))>.5-.34*(1.1-p.x)?2:1},{only:'viper'}),
 lemans:L('Long straight','Blue with broad white stripes.',52000,['#1f48b0',W],p=>stripes(p,300,200,2)||(p.side&&band(p.Z,360,40)?2:1),{only:'viper'}),
 smoke:L('Burnout','Tyre smoke rolling up from the back.',48000,[K,S,W],p=>{const n=noise(p.X/330,(p.side?p.Z:p.Y+3000)/250)*.7+noise(p.X/140,p.Y/140+p.Z/120)*.3+p.x*.75;return n>1.02?3:n>.8?2:1},{only:'s550'}),
 neon:L('Neon sign','Glowing outline on flat black.',45000,['#20222c','#ff4a5a','#ffd0a0'],p=>p.side?band(p.Z,730,42)?2:band(p.Z,330,30)?3:1:band(p.a,.74,.055)||p.hood&&band(p.X,p.s.hood-90,50)?2:1,{only:'s550'}),
 plum:L('Plum crazy','Purple with a white bumblebee tail stripe.',50000,['#6c2ca8',W,K],p=>band(p.X,4080,150)?2:band(p.X,4320,60)?2:p.hood&&p.a<.42?3:1,{only:'hcat'}),
 inferno:L('Inferno','Fire from the grille to the doors.',58000,['#201c24',R,O,Y],p=>flame(p,1500,4)?4:flame(p,2150,4)?3:flame(p,2700,4)?2:1,{only:'hcat'}),
 // ---- a car that arrives in team colours can go plain ----
 plain:L('Plain paint','Just your paint colour, no team colours.',0,[''],()=>0,{kit:true}),
 // ---- the career reward ----
 gold:L('Golden','Solid gold. Won with first place on all fourteen stages in this car.',0,['#e8b020'],()=>1,{metal:true,prize:true}),
};
// Only heard of once it has been won (diehard.js). n: how many times; the car says so.
const SKULL=['..#######..','.#########.','###########','#..#####..#','#...###...#','##..###..##','#####.#####','.###...###.','..#######..','..#.#.#.#..','..#.#.#.#..'];
const DIE=n=>L(n>1?`Diehard x${n}`:'Diehard',n>1?`Skull, red claw marks and a count of ${n} on the roof.`:'A skull on the bonnet, red claw marks behind it.',0,['#181920','#e0262c',W,'#343742'],p=>{
  if(p.side){if(num('DIE HARD',doorU(p),655-p.Z,58))return 3;const j=430-p.Z+40*Math.sin(p.X/70);return p.Z<330+150*h2(Math.floor(p.X/130),4)*(.4+p.x)?2:band(p.Z,470,14)?2:1}
  if(p.hood){const c=Math.floor(p.Y/58+5.5),r=Math.floor((p.X-p.hoodC)/58+5.5);if(SKULL[r]?.[c]==='#')return 3;return p.a>.62&&p.a<.7?2:1}
  if(p.roof&&n>1){const u=-(p.X-p.roofC);if(Math.abs(p.Y)<330&&Math.abs(u)<520)return num('X'+n,u,p.Y,88)?3:Math.abs(p.Y)>290?2:1}
  const v=p.Y+(p.X-2000)*.16;return p.X>1500&&[-420,-140,140,420].some((c,i)=>Math.abs(v-c)<62*Math.sin(Math.min(1,Math.max(0,(p.X-1500-i*130)/2300))*Math.PI))?2:p.deck&&fr(p.Y/150)<.12?4:1},{base:true,prize:true});
const dies=[];export const livery=k=>LIVERIES[k]||TEAMS[k]||(/^diehard[1-6]$/.test(k)?dies[k.at(-1)]??=DIE(+k.at(-1)):undefined);
// The Mk5 is bare carbon: a twill weave, tinted by the paint colour, wherever a livery leaves the body alone. The High def art has the strands drawn in (tow).
// It can be painted instead ('plain'): the body and the stands of the wing take the colour, the blade stays carbon.
export const WEAVE=(p,mm=88)=>{if(p.tow)return p.tow;const u=Math.floor(p.X/mm),v=Math.floor((p.side?p.Z:p.Y+4400)/mm);return(u+v>>1&1)?1:2};
export const weaveOf=(rgb,fine)=>(fine?[[32,33,36],[58,59,62]]:[[36,39,48],[74,79,94]]).map((c,i)=>'#'+c.map((v,n)=>Math.round(v+(rgb[n]-v)*(.1+.06*i)).toString(16).padStart(2,'0')).join(''));
for(const k in LIVERIES)LIVERIES[k].base=(LIVERIES[k].only||k==='gold');
// ---- the teams that practise at Ebisu. Not for sale, and not in the shop. ----
export const TEAMS={
 raijin:L('Raijin','Lightning over black, number 7.',0,[K,Y,W,'#3aa0f0'],p=>plate(p,7,2,1)||(bolt(p,560,150)?2:p.side&&p.Z<360?4:p.hood&&band(Math.abs(p.Y)-p.X*.3,120,70)?2:1),{base:true}),
 momiji:L('Momiji Works','Maple red breaking up over white.',0,[W,R,O,K],p=>{const n=noise(p.X/300,(p.side?p.Z:p.Y+3000)/240)*.55+p.x;return plate(p,13,4,1)||(p.side&&p.Z<330?4:n>.98?2:n>.86?3:1)},{base:true}),
 kitsune:L('Kitsune Racing','Orange fox with a white tail.',0,[O,W,K,R],p=>{const z=p.side?p.Z/900:1-p.a*.35;return plate(p,86,2,3)||(p.x>.76+.05*Math.sin(z*22)?2:p.x<.1||p.side&&p.Z<400-p.x*90?3:p.hood&&p.a<.16?2:1)},{base:true}),
 aoi:L('Aoi Garage','Two blues cut by a pink slash.',0,['#1a3fb0','#38c0f0',P,W],p=>plate(p,24,4,1)||(slash(p,2050,110,.7)?3:slash(p,2300,60,.7)?4:p.X+(p.side?p.Z*.7:630+Math.abs(p.Y)*.35)<2100?2:1),{base:true}),
 matcha:L('Matcha Sliders','Green and cream blocks, black nose.',0,['#4cb050',C,K,'#1f6a3a'],p=>plate(p,3,2,4)||(p.x<.09?3:p.side&&band(p.Z,520,70)?2:p.hood&&band(p.a,.45,.12)?2:p.x>.7&&fr((p.X+(p.side?p.Z:p.Y))/260)<.5?4:1),{base:true}),
 yoru:L('Yoru Drive','Violet checks fading into the night.',0,['#2a1c56','#8a4ae0','#f060c0',W],p=>{const u=Math.floor(p.X/150),v=Math.floor((p.side?p.Z:p.Y+3400)/150);return plate(p,52,4,1)||(h2(u,v)<p.x*.9-.12?h2(v,u)<.35?3:2:1)},{base:true}),
};
// the team colours a won Ebisu car arrives in, and wears unless it is given something else
export const TEAM={ae86_k:'raijin',rps13_k:'kitsune',s15_k:'aoi',fd3s_k:'momiji',jza80_k:'matcha',r34_k:'yoru'};
export const coat=(car,k)=>k||TEAM[car]||'';
const under=car=>car==='a90'?'jza80':bodyOf(car).replace(/_k$/,''); // whose own liveries it can wear
export const canPlain=car=>!!TEAM[car]||car==='a90';
export const fits=(k,car)=>k==='diehard'||LIVERIES[k]&&!LIVERIES[k].tmp&&(LIVERIES[k].kit?canPlain(car):!LIVERIES[k].only||LIVERIES[k].only===under(car));
export const forCar=car=>Object.keys(LIVERIES).filter(k=>k!=='gold'&&!LIVERIES[k].kit&&fits(k,car)).sort((a,b)=>!!LIVERIES[b].only-!!LIVERIES[a].only);
// first places by car: one bit per career stage. All of them turns the car gold.
export const goldWins=(m,n)=>{let c=0;for(let i=0;i<n;i++)c+=(m||0)>>i&1;return c};
export const isGold=(save,car,n)=>goldWins(save.wins[car],n)>=n;
export const owns=(save,car,k,n)=>k==='gold'?isGold(save,car,n):k==='diehard'?save.kits.length>0:k==='plain'?canPlain(car):LIVERIES[k]?.custom&&!LIVERIES[k].cost?true:!!save.livs[car]?.includes(k);
export const wearing=(save,car,n)=>{const k=save.wear[car];return k&&fits(k,car)&&owns(save,car,k,n)?k:''};
