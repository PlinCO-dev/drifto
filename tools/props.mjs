import {Vox,M,noise,hash} from './vox.mjs';
const m=(...h)=>h.map(c=>M(c));
const pick=(set,s=2.2,seed=0)=>(x,y,z)=>set[Math.min(set.length-1,Math.floor((noise(x/s+seed,y/s+7,z/s)*.75+hash(x*2,y*2,z*2+seed)*.35)*set.length*.95))];
const CEDAR=m('#1d4a35','#28603c','#357a44','#4b9650'),PINE=m('#2a5a3a','#3c7544','#5a944c','#7fae58'),LEAF=m('#3c7a34','#549a3c','#74b848','#9cd45c'),
 MAPR=m('#a02420','#cc3a22','#ea5a2c','#ff8840'),MAPO=m('#c05a18','#e47e20','#f8a42c','#ffc850'),GINK=m('#c89a1c','#e6bc28','#f8d83c','#fff07a'),
 SAK=m('#d87aa4','#f09cc0','#fbbcd6','#ffe2ee'),BAMB=m('#4c8a38','#6aa840','#8cc44c','#b4dc6a'),MOSS=m('#4a7038','#62883e','#7c9e48');
const BARK=M('#5a4030'),BARKP=M('#8a5238'),CULM=M('#7cae4c'),SNOW=M('#eef4ff'),STONE=m('#74767e','#8a8c94','#a2a4aa'),STD=M('#5c5e68'),
 VERM=M('#e04428',{spec:.2}),VERMD=M('#b83020'),BLK=M('#24242c',{spec:.2}),WOOD=M('#7a5236'),WOODD=M('#50362a'),PLAS=M('#ece4d0'),
 TILE=M('#4a5264',{spec:.35}),TILED=M('#363c4c',{spec:.2}),THAT=m('#8a6e44','#a08250','#b89a62'),GLOW=M('#ffd880',{emit:1.05}),GLOWW=M('#f4fbff',{emit:1.1}),
 RED=M('#d8282c',{spec:.3}),BLU=M('#2860c8',{spec:.3}),WHT=M('#f0f0ec',{spec:.2}),STEEL=M('#a8b0ba',{spec:.5}),CONC=M('#9a9a96'),YEL=M('#f4c020',{spec:.2}),
 ORG=M('#f07820',{spec:.2}),MIR=M('#b8e0f4',{emit:.95}),DRED=M('#c01c28'),TYR=M('#202026'),GRY=M('#6a7078'),GRN=M('#2c8a5a'),SKIN=M('#f0c090'),GLASS=M('#2c4058',{spec:.6}),SIGNB=M('#1c50a8');
const conifer=(seed,h,r,set)=>{const v=new Vox(r*2+4,r*2+4,h+3,1.6);v.cyl(0,0,0,h*.3,2.2,BARK);const p=pick(set,2.4,seed);
  const T=8;for(let t=0;t<T;t++){const z0=h*.13+t*h*.105,rr=r*(1-t/T*.86),hh=h*.2;v.fill((x,y,z)=>{const a=Math.atan2(y,x),d=Math.hypot(x,y),q=(z-z0)/hh;if(q<0||q>1)return 0;
    const jag=.80+.22*Math.sin(a*(6+t%3)+seed*3+t*1.7)+.22*(noise(a*4+t*9,z/2,seed)-.5);const R=rr*(1-q)*jag+1;return d<R&&z>z0+(R-d)*.02+d*-.0?p(x,y,z*1.3):0},[-r-1,-r-1,z0,r+1,r+1,z0+hh])}
  return v};
const broad=(seed,h,r,set,bark=BARK,flat=.72)=>{const v=new Vox(r*2+6,r*2+6,h+4,1.6);v.cyl(0,0,0,h*.6,2.4,bark,1.4);const p=pick(set,2.3,seed);const n=16;
  for(let i=0;i<n;i++){const a=i*2.4+seed,d=r*.62*Math.sqrt(i/n),br=r*(.44-.12*(i/n))*(.85+.35*hash(i,seed)),z=h*.72-(d/r)**2*h*.28+hash(i,seed,3)*h*.12;
    const cx=Math.cos(a)*d,cy=Math.sin(a)*d;v.fill((x,y,z1)=>{const q=Math.hypot(x-cx,y-cy,(z1-z)/flat)/br;return q+noise(x/1.9,y/1.9,z1/1.9+seed)*.42<1.16&&q<1.05?p(x,y,z1):0},[cx-br,cy-br,z-br,cx+br,cy+br,z+br])}
  return v};
const pine=(seed,h,r)=>{const v=new Vox(r*2+8,r*2+8,h+4,1.6);const bx=z=>Math.sin(z/h*3+seed)*3;v.fill((x,y,z)=>Math.hypot(x-bx(z),y)<2.3-z/h?BARKP:0,[-8,-6,0,8,6,h*.9]);
  const p=pick(PINE,2,seed);for(let i=0;i<8;i++){const a=i*2.4+seed,z=h*(.42+.07*i),d=r*.6*(1-i/9),br=r*(.52-.03*i),cx=bx(z)+Math.cos(a)*d,cy=Math.sin(a)*d;
    v.fill((x,y,c)=>{const q=Math.hypot(x-cx,y-cy,(c-z)/.3)/br;return q+noise(x/1.7,y/1.7,c+seed)*.4<1.12?p(x,y,c):0},[cx-br,cy-br,z-br*.4,cx+br,cy+br,z+br*.4])}return v};
const bamboo=seed=>{const v=new Vox(40,40,64,1.6),p=pick(BAMB,1.5,seed);for(let i=0;i<9;i++){const x0=(hash(i,seed)-.5)*24,y0=(hash(i,seed,2)-.5)*22,h=44+hash(i,seed,5)*16,lx=(hash(i,seed,6)-.5)*8;
    v.fill((x,y,z)=>Math.hypot(x-x0-lx*(z/h)**2,y-y0)<.9?(Math.floor(z)%7===0?BAMB[3]:CULM):0,[x0-9,y0-2,0,x0+9,y0+2,h]);
    for(let k=0;k<5;k++){const z=h*(.55+k*.1),a=k*2.2+i,cx=x0+lx*(z/h)**2+Math.cos(a)*3,cy=y0+Math.sin(a)*3;v.fill((x,y,c)=>Math.hypot((x-cx)/5,(y-cy)/4,(c-z)/2.4)+noise(x*.9,y*.9,c)*.7<1.1?p(x,y,c):0,[cx-5,cy-4,z-3,cx+5,cy+4,z+3])}}return v};
const rock=(seed,r,moss)=>{const v=new Vox(r*2+4,r*2+4,r*1.3+2,2),p=pick(STONE,3,seed),g=pick(MOSS,2,seed);return v.fill((x,y,z)=>{const q=Math.hypot(x,y*1.15,z*1.3)/r;return q+noise(x/4+seed,y/4,z/4)*.6<1.15?(moss&&noise(x/3,y/3,seed+4)>.52&&z>r*.35?g(x,y,z):p(x,y,z)):0})};
const bush=(seed,r,set)=>{const v=new Vox(r*2+4,r*2+4,r+4,2),p=pick(set,1.7,seed);return v.fill((x,y,z)=>Math.hypot(x,y,z*1.25)/r+noise(x/2+seed,y/2,z/2)*.55<1.2?p(x,y,z):0)};
const roof=(v,w,d,z0,h,mat,dark,ov=0)=>v.fill((x,y,z)=>{const t=1-Math.abs(y)/(d/2),top=z0+h*(Math.pow(Math.max(0,t),1.12))+Math.max(0,Math.abs(x)/(w/2)-.75)*4*(t<.25?1:.3)*ov;return t>0&&Math.abs(x)<w/2&&z<top&&z>top-2.4?(z>z0+h-1.2?dark:(Math.floor(x+100)%3===0?dark:mat)):0},[-w/2,-d/2,z0-1,w/2,d/2,z0+h+5]);
const nobori=(col)=>{const v=new Vox(16,8,44,2);v.cyl(-5,0,0,42,.7,WHT);return v.box(-4.4,-.5,10,5,.6,40,(x,y,z)=>{const c=Math.floor((40-z)/7),q=(40-z)%7;return q>1.5&&q<5.6&&Math.abs(x-.3)<3&&hash(Math.floor(x*1),c*7+Math.floor(q),col)>.42?WHT:col})};
const person=(shirt,hair,arms)=>{const v=new Vox(12,10,20,3);v.box(-1.8,-1,0,-.3,1,5,BLK);v.box(.3,-1,0,1.8,1,5,BLK);v.box(-2.3,-1.3,5,2.3,1.3,10.6,shirt);v.ball(0,0,13,1.9,1.9,2.2,SKIN);v.ball(0,-.5,14,2.1,2,1.8,hair);
  if(arms){v.box(-3.4,-.7,9,-2.3,.7,15.5,shirt);v.box(2.3,-.7,9,3.4,.7,15.5,shirt)}else{v.box(-3.3,-.8,5.5,-2.3,.8,10.4,shirt);v.box(2.3,-.8,5.5,3.3,.8,10.4,shirt)}return v};
export const PROPS={
 cedar1:()=>conifer(1,66,17,CEDAR),cedar2:()=>conifer(2,54,15,CEDAR),cedar3:()=>conifer(5,76,19,CEDAR),
 leaf1:()=>broad(1,40,19,LEAF),leaf2:()=>broad(4,34,16,LEAF),
 red1:()=>broad(2,38,19,MAPR),red2:()=>broad(7,30,15,MAPR),org1:()=>broad(3,40,19,MAPO),org2:()=>broad(8,30,15,MAPO),gin1:()=>broad(5,46,17,GINK),
 sak1:()=>broad(6,36,21,SAK),sak2:()=>broad(9,30,17,SAK),pine1:()=>pine(1,46,20),pine2:()=>pine(3,38,17),bam1:()=>bamboo(1),bam2:()=>bamboo(4),
 scedar1:()=>conifer(1,66,17,CEDAR).crust(SNOW,2.2,.78),scedar2:()=>conifer(2,54,15,CEDAR).crust(SNOW,2.2,.82),scedar3:()=>conifer(5,76,19,CEDAR).crust(SNOW,2.2,.74),
 rock1:()=>rock(1,9,1),rock2:()=>rock(4,13,1),rock3:()=>rock(7,6,0),srock:()=>rock(4,12,0).crust(SNOW,2,.95),
 bush1:()=>bush(1,7,LEAF),bush2:()=>bush(2,6,MAPR),bush3:()=>bush(3,7,CEDAR),azalea:()=>bush(5,7,[LEAF[0],LEAF[1],SAK[0],SAK[1]]),
 torii:()=>{const v=new Vox(84,16,66,1.6);for(const s of[-1,1]){v.cyl(s*28,0,0,50,3.4,VERM,2.8);v.cyl(s*28,0,0,5,4,BLK)}
   v.box(-34,-2,38,34,2,42.5,VERM);v.fill((x,y,z)=>{const b=50+(x/40)**2*5;return z>b&&z<b+7?(z>b+4?BLK:VERM):0},[-40,-4,48,40,4,64]);v.box(-3,-2.6,42,3,2.6,50,(x)=>Math.abs(x)>2?BLK:YEL);return v},
 shrine:()=>{const v=new Vox(56,48,50,1.6);v.box(-22,-18,0,22,18,5,STONE[1]);v.box(-8,18,0,8,22,2.5,STONE[2]);v.box(-17,-13,5,17,13,22,(x,y,z)=>Math.abs(x)>15.6||Math.abs(y)>11.6&&Math.floor(x+60)%8<1.5?VERM:y>11?(Math.abs(x)<6?GLOW:PLAS):PLAS);
   roof(v,52,44,20,17,TILE,TILED,1);v.box(-25,-1.4,36,25,1.4,39.5,VERMD);for(const s of[-1,1])v.box(s*19-1,-1.2,38,s*19+1,1.2,45,YEL);return v},
 house:()=>{const v=new Vox(76,58,48,1.5);v.box(-30,-21,0,30,21,22,(x,y,z)=>{if(Math.abs(x)>28.8||Math.floor(x+90)%15<1.6||z>19.5||z<2)return WOODD;if(y>19)return z>6&&z<17?(Math.floor(x*1.01+90)%5<1||Math.abs(z-11.5)<.6?WOOD:GLOW):WOOD;return PLAS});
   v.box(-34,21,0,34,27,3,WOOD);v.fill((x,y,z)=>{const t=1-Math.abs(y)/28,top=20+24*Math.max(0,t)**.95;return t>0&&Math.abs(x)<35-(z-20)*.18&&z<top&&z>top-4?THAT[Math.floor(noise(x/2,y/5,z/2)*2.99)]:0},[-36,-28,18,36,28,46]);
   v.box(-26,-3,42,26,3,46,WOODD);for(let i=-4;i<=4;i++)v.box(i*6-.8,-5,41.5,i*6+.8,5,47,WOOD);v.box(24,24,0,25.5,25.5,20,WOODD);v.ball(20,25,14,2.6,2.6,3.4,DRED);return v},
 shop:()=>{const v=new Vox(76,50,34,1.6);v.box(-34,-20,0,34,16,24,(x,y,z)=>y>14.6?(z>18?(z>21.5||z<19?WHT:(Math.floor(x+90)%9<6?GRN:ORG)):(Math.abs(x)<31&&z>2?(Math.floor(x+90)%10<1?STEEL:GLOWW):WHT)):CONC);
   v.box(-35,-21,24,35,17,26,GRY);v.box(-30,-14,26,-18,-4,31,STEEL);v.box(6,-14,26,14,-6,30,STEEL);v.box(-34,16,17,34,21,18.6,(x)=>Math.floor((x+90)/4)&1?GRN:WHT);return v},
 lantern:()=>{const v=new Vox(16,16,26,3);v.box(-4,-4,0,4,4,3,STONE[1]);v.cyl(0,0,3,11,1.8,STONE[1]);v.box(-4,-4,11,4,4,13,STONE[2]);v.box(-3,-3,13,3,3,17.5,(x,y)=>Math.abs(x)<1.7||Math.abs(y)<1.7?GLOW:STONE[1]);v.fill((x,y,z)=>Math.max(Math.abs(x),Math.abs(y))<6.4-(z-17.5)*1.2?STONE[0]:0,[-7,-7,17.5,7,7,22]);v.ball(0,0,22.5,1.2,1.2,1.8,STONE[1]);return v},
 vend:()=>{const v=new Vox(30,14,24,3);for(const[x0,c]of[[-13,RED],[0.6,BLU]]){v.box(x0,-4.5,0,x0+12.4,4.5,20,(x,y,z)=>{if(y>3.8){const q=x-x0;if(z>9&&z<18.6&&q>1&&q<11.4)return Math.abs(z-13.6)<.5?WHT:(Math.floor(q*1.1)&1)?GLOWW:[ORG,GRN,RED,YEL][Math.floor(q*.55)%4];if(z>3&&z<5.6&&q>2&&q<10)return BLK;if(q>9.4&&z>6&&z<8.6)return STEEL}return c})}return v},
 lamp:()=>{const v=new Vox(34,10,62,2);v.cyl(-12,0,0,56,1.1,STEEL,.8);v.fill((x,y,z)=>Math.abs(z-(56+ (x+12)*.12))<.9&&Math.abs(y)<.8?STEEL:0,[-12,-1,54,10,1,60]);v.box(3,-2.2,56.4,13,2.2,59,(x,y,z)=>z<57.4?GLOW:STEEL);return v},
 pole:()=>{const v=new Vox(34,10,78,1.8);v.cyl(0,0,0,74,1.7,CONC,1.2);for(const z of[68,60])v.box(-14,-.9,z,14,.9,z+1.8,GRY);for(const x of[-13,-7,7,13])for(const z of[70,62])v.box(x-.8,-.8,z,x+.8,.8,z+2.6,WHT);v.cyl(4.6,0,46,56,3,STEEL);return v},
 mirror:()=>{const v=new Vox(16,8,36,3);v.cyl(0,0,0,24,.8,ORG);v.fill((x,y,z)=>{const r=Math.hypot(x,z-27);return r<6.4?(r>5?ORG:y>0?MIR:ORG):0},[-7,-1,20,7,1.6,34]);return v},
 chev:()=>{const v=new Vox(22,6,20,3);v.box(-7,-.6,0,-5.6,.6,8,GRY);v.box(5.6,-.6,0,7,.6,8,GRY);return v.box(-9.6,-.8,7,9.6,.9,17,(x,y,z)=>{const q=((x+Math.abs(z-12)*1.0+40)%8);return q<4?RED:WHT})},
 chevL:()=>{const v=new Vox(22,6,20,3);v.box(-7,-.6,0,-5.6,.6,8,GRY);v.box(5.6,-.6,0,7,.6,8,GRY);return v.box(-9.6,-.8,7,9.6,.9,17,(x,y,z)=>{const q=((-x+Math.abs(z-12)*1.0+40)%8);return q<4?RED:WHT})},
 warn:()=>{const v=new Vox(18,6,36,3);v.cyl(0,0,0,20,.7,GRY);return v.fill((x,y,z)=>{const r=Math.abs(x)+Math.abs(z-26);if(r>8.6)return 0;return r>7.4?BLK:(Math.abs(x-Math.sin((z-21)*.8)*1.3)<1&&z>21.6&&z<30.6)?BLK:YEL},[-9,-.7,16,9,.8,36])},
 board:()=>{const v=new Vox(46,6,34,2.4);v.box(-16,-.8,0,-14.6,.8,14,GRY);v.box(14.6,-.8,0,16,.8,14,GRY);return v.box(-21,-.9,12,21,1,30,(x,y,z)=>{if(Math.abs(x)>20||z<13||z>29)return WHT;const a=Math.floor((x+21)/1.2),b=Math.floor(z/1.2);if(z>21&&z<27&&Math.abs(x)<16)return Math.floor((x+21)/6)%6!==9&&(x+21)%6>1.1&&hash(a,b)>.42?WHT:SIGNB;if(z>15&&z<18.6&&Math.abs(x)<12)return hash(a,b,4)>.55?WHT:SIGNB;return SIGNB})},
 cone:()=>{const v=new Vox(10,10,12,3);v.box(-3.4,-3.4,0,3.4,3.4,1,ORG);return v.cyl(0,0,1,10,2.5,(x,y,z)=>z>4&&z<6.6?WHT:ORG,.6)},
 tyres:()=>{const v=new Vox(28,12,14,2.4);for(const x of[-8,0,8])v.fill((a,b,c)=>{const r=Math.hypot(a-x,b);return r<4.2&&r>1.4?(Math.floor(c/3.6)&1&&r>3.4?(x?WHT:RED):TYR):0},[x-5,-5,0,x+5,5,11]);return v},
 nob1:()=>nobori(RED),nob2:()=>nobori(BLU),
 fan1:()=>person(RED,BLK,1),fan2:()=>person(WHT,WOODD,0),fan3:()=>person(BLU,BLK,1),fan4:()=>person(YEL,ORG,0),
 kei:()=>{const v=new Vox(44,24,24,2.4);const A=WHT;v.box(-19,-8,2.5,17,8,7,A);v.box(6,-8,7,17,8,17,(x,y,z)=>{const f=17-(z-7)*.18;if(x>f)return 0;return z>10&&z<15.6&&(x>f-1||Math.abs(y)>7.2&&x<14.6&&x>8)?GLASS:A});
   v.box(-19,-8,7,5.4,8,11,(x,y)=>x<-18||x>4.4||Math.abs(y)>7?A:0);v.box(-17,-6.6,7,3,6.6,10,(x,y,z)=>z<8+noise(x/2,y/2,1)*3?MOSS[Math.floor(noise(x/2,y/2)*2.9)]:0);
   for(const x of[-12,11])for(const s of[-1,1])v.fill((a,b,c)=>Math.hypot(a-x,c-3)<3?TYR:0,[x-3,s*7.6-1.4,0,x+3,s*7.6+1.4,6]);v.box(16.4,-7,5,17.4,-4,7,GLOW);v.box(16.4,4,5,17.4,7,7,GLOW);return v},
 jizo:()=>{const v=new Vox(14,12,18,3);v.box(-4,-3.4,0,4,3.4,3,STONE[1]);v.ball(0,0,6.6,2.8,2.6,4.8,STONE[2]);v.ball(0,0,12.4,2.3,2.2,2.5,STONE[2]);v.ball(0,.8,8.8,2.7,2.3,1.4,RED);return v},
 gantry:()=>{const v=new Vox(12,184,64,1.4);for(const s of[-1,1])v.box(-3,s*86-3,0,3,s*86+3,54,(x,y,z)=>Math.floor((x+y+z+300)/4)%3?RED:WHT);
   return v.box(-3,-89,46,3,89,60,(x,y,z)=>z<48||z>58?RED:(x>-9?((Math.floor(y/4+200)+Math.floor(z/4))&1?WHT:BLK):RED))},
};
export const FACING={kei:[0,1.2,2.6]};
