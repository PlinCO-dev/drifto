// Car sculptor. Everything is in real millimetres: X = back from the front bumper, Y = out from the middle, Z = up.
// Overall sizes, wheels and glass line come from js/dims.js; each car below adds its body lines and its own parts.
import {Vox,M} from './vox.mjs';import {hayabusa} from './decals.mjs';import {DIM,U} from '../js/dims.js';
const P=M('#fff',{paint:1}),PD=M('#fff',{paint:1,up:-1}),LN=M('#fff',{paint:1,line:50,flat:1,w:1.9}),Q=M('#fff',{paint:2}),QL=M('#fff',{paint:2,line:50,flat:1,w:1.6}),
 BK=M('#17171d'),INK=M('#0f0e14',{flat:1,w:1.5}),CF=M('#33343d'),MESH=M('#23242b',{flat:1}),TRIM=M('#22232a'),IC=M('#8d96a4',{flat:1}),
 G1=M('#23262f',{flat:1}),G2=M('#3d4352',{flat:1}),G3=M('#626b7d',{flat:1}),GR1=M('#2c303b',{flat:1}),
 TY=M('#1c1c22'),SV=M('#c3c9d2',{w:1.2}),WHR=M('#f0f0ee',{w:1.2}),GD=M('#d9a62c',{w:1.2}),GM=M('#5b606c',{w:1.2}),CAL=M('#d22b2b',{flat:1}),CH=M('#d5dae2',{flat:1}),
 LH=M('#2a2c36',{flat:1}),LC=M('#dcebf4',{flat:1,w:1.3,keep:1}),LW=M('#ffffff',{flat:1,w:1.4,keep:1}),LG=M('#a9bccb',{flat:1}),AM=M('#ff8f1e',{flat:1,w:1.3,keep:1}),RD=M('#f0222c',{flat:1,w:1.3,keep:1}),RDd=M('#8e1420',{flat:1}),RP=M('#ff7a6a',{flat:1,keep:1}),
 SH=M('#2f3440',{flat:1,w:1.2}),DISC=M('#8b919c',{w:1.1}),RAIL=M('#1b1b22',{flat:1,w:1.6}),COWL=M('#26272f',{flat:1,w:1.2}),WIP=M('#6d7484',{flat:1,w:1.5}),STR=M('#eef0f4',{w:1.2}),PLT=M('#f4f4ee',{flat:1}),INT=M('#2a2228'),SEAT=M('#c0262f'),SEATD=M('#7c1a22');
// lettering: near-black on most paints, gold on dark ones
const DK=M('#fff',{paint:2,line:96,flat:1,w:1.35});
const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
// smooth curve through points that never overshoots
const curve=p=>{const n=p.length,h=[],s=[],m=[];for(let i=0;i<n-1;i++){h[i]=p[i+1][0]-p[i][0];s[i]=(p[i+1][1]-p[i][1])/h[i]}m[0]=s[0];m[n-1]=s[n-2];for(let i=1;i<n-1;i++)m[i]=s[i-1]*s[i]<=0?0:2*s[i-1]*s[i]/(s[i-1]+s[i]);
  const f=x=>{if(x<=p[0][0])return p[0][1];if(x>=p[n-1][0])return p[n-1][1];let i=0;while(x>p[i+1][0])i++;const t=(x-p[i][0])/h[i],u=t*t,v=u*t;return(2*v-3*u+1)*p[i][1]+(v-2*u+t)*h[i]*m[i]+(3*u-2*v)*p[i+1][1]+(v-u)*h[i]*m[i+1]};
  const c=new Map;return x=>{let v=c.get(x);if(v===undefined){v=f(x);if(c.size<9e4)c.set(x,v)}return v}};
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k/4};
// drawing helpers, all in mm
const box=(x,y,a,b,c,d)=>x>a&&x<b&&y>c&&y<d;
const ell=(x,y,cx,cy,rx,ry=rx)=>((x-cx)/rx)**2+((y-cy)/ry)**2<1;
const ln=(x,y,pts,w=15)=>{for(let i=2;i<pts.length;i+=2){const a=pts[i-2],b=pts[i-1],c=pts[i]-a,d=pts[i+1]-b,t=cl(((x-a)*c+(y-b)*d)/(c*c+d*d||1));if(Math.hypot(x-a-c*t,y-b-d*t)<w)return 1}return 0};
const poly=(x,y,p)=>{let c=0;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)if(p[i+1]>y!==p[j+1]>y&&x<(p[j]-p[i])*(y-p[i+1])/(p[j+1]-p[i+1])+p[i])c^=1;return c};
const edge=(x,y,p,w=14)=>ln(x,y,[...p,p[0],p[1]],w);
const louvre=(x,p=80)=>((x%p)+p)%p<p*.42?INK:CF;
// a projector / reflector lamp in a dark or clear housing
const lamp=(a,b,ca,cb,r)=>ell(a,b,ca,cb,r*.6)?LW:ell(a,b,ca,cb,r)?LG:0;
const popup=(X,Y,x0,x1,y0,y1,r=60)=>{const p=[x0+r,y0,x1,y0,x1,y1-r,x1-r,y1,x0+r*1.6,y1,x0,y1-r*1.6,x0,y0+r];return edge(X,Y,p,15)?LN:0};
const plate=(Y,Z,z0)=>box(Y,Z,-1,165,z0,z0+110)?(Y>150||Z<z0+14||Z>z0+96?INK:PLT):0;

export const CARS={
 // Trueno three-door: two-tone "panda", flip-up lamps, black bumpers, full-width tail lamps
 ae86:{rails:1,rwip:1,qv:[3300,3500],bulge:[470,12],nose:1,prof:[[0,500],[50,630],[140,730],[420,790],[1270,905],[2900,905],[3800,930],[4000,935],[4160,900],[4205,850]],
  plan:[[0,690],[70,765],[300,798],[775,812],[1400,800],[2800,802],[3175,812],[3900,792],[4130,765],[4205,705]],fend:[12,8],roof:[545,705],rim:[SV,8],two:560,lip:35,
  hood:[330,640,1250,690],door:[1500,2640],sg:[1500,3560],pil:[2650],wing:['lip',BK],
  top:(X,Y)=>popup(X,Y,150,440,370,690,30)||(ln(X,Y,[520,330,1240,420])&&PD),
  front:(Y,Z)=>box(Y,Z,-1,720,575,660)?(Z<590||Z>648?INK:Y>390?QL:MESH):box(Y,Z,470,690,410,480)?AM:box(Y,Z,-1,430,250,350)?(Z<268||Z>332?INK:MESH):plate(Y,Z,400)||(Z<560?Q:0),
  rear:(Y,Z)=>box(Y,Z,0,745,600,770)?(Z<618||Z>752?INK:Y>620?AM:Y>250?(Z>690&&Y>430&&Y<610?RP:RD):plate(Y,Z,620)||BK):Z<560?Q:0},
 // 180SX Type X: long smooth nose, flip-up lamps, twin nose slots, huge glass hatch, round-cornered lamps, rear wing
 rps13:{rwip:1,bulge:[330,16],moul:1,prof:[[0,520],[70,610],[260,690],[800,800],[1400,880],[2800,890],[3700,925],[4180,920],[4430,870],[4520,800]],
  plan:[[0,560],[50,680],[180,775],[450,822],[905,845],[1500,822],[2700,825],[3380,845],[4100,815],[4400,760],[4520,650]],fend:[28,12],roof:[545,725],rim:[GD,5],lip:40,
  hood:[430,610,1380,705],door:[1620,2820],sg:[1640,3620],pil:[2850],wing:['mid',P,170],
  top:(X,Y)=>popup(X,Y,290,590,350,700,70)||(ln(X,Y,[640,300,1360,460])&&PD)||(ln(X,Y,[250,0,262,400,330,680,420,790])&&LN),
  front:(Y,Z)=>box(Y,Z,80,330,470,530)?INK:ell(Y,Z,610,475,95,45)?AM:box(Y,Z,-1,430,215,360)?(Z<232||Z>344||Y>414?INK:MESH):ell(Y,Z,575,290,80,52)?(ell(Y,Z,575,290,52,34)?LW:INK):plate(Y,Z,370),
  rear:(Y,Z)=>box(Y,Z,-1,730,610,780)?(Z<626||Z>764||Y>715?INK:Y<290?plate(Y,Z,640)||BK:ell(Y,Z,410,695,72)?(ell(Y,Z,410,695,30)?RP:RD):ell(Y,Z,580,695,72)?(ell(Y,Z,580,695,30)?RP:RD):Y>660?AM:RDd):0},
 // S15 Spec-R: swept triangular lamps, V-creased bonnet, wide mouth, factory aero wing
 s15:{bulge:[300,24],nose:1,prof:[[0,530],[60,630],[250,710],[700,800],[1370,900],[2900,905],[3730,945],[4100,945],[4360,900],[4445,830]],
  plan:[[0,540],[50,680],[180,775],[450,825],[885,847],[1450,815],[2700,820],[3410,847],[4100,812],[4330,755],[4445,640]],fend:[34,18],roof:[545,725],rim:[SV,5],lip:45,
  hood:[330,560,1350,700],door:[1600,2780],sg:[1600,3350],pil:[2800],boot:[3830,600,4400],wing:['aero',P,250],
  top:(X,Y)=>{const p=[170,470,300,430,640,745,560,800,330,790,190,690];return poly(X,Y,p)?(edge(X,Y,p,16)?INK:lamp(X,Y,330,590,72)||lamp(X,Y,430,700,56)||(X<250&&Y>600?AM:LC)):(ln(X,Y,[330,170,800,300,1340,430])&&PD)||0},
  front:(Y,Z)=>box(Y,Z,-1,470,235,420)?(Z<252||Z>404||Y>452?INK:Z>340?MESH:IC):poly(Y,Z,[540,250,690,270,690,390,560,400])?(ell(Y,Z,625,325,42)?LW:INK):box(Y,Z,-1,300,500,540)?INK:plate(Y,Z,425),
  rear:(Y,Z)=>poly(Y,Z,[390,800,380,700,560,640,800,660,800,810])?(edge(Y,Z,[390,800,380,700,560,640,800,660,800,810],16)?INK:ell(Y,Z,500,735,50)?RP:Y>690?AM:RD):plate(Y,Z,560)||(box(Y,Z,-1,560,190,290)&&BK)},
 // RX-7: the reference car. Pinched waist, big rear hips, flush flip-up lamps, twin bonnet vents, bubble roof, GT wing
 fd3s:{rwip:1,bulge:[520,-20],nose:1,gill:1,prof:[[0,470],[60,560],[250,650],[600,760],[900,800],[1420,835],[2400,820],[3200,900],[3690,915],[4050,860],[4285,740]],
  plan:[[0,470],[40,600],[130,715],[330,810],[640,862],[890,872],[1200,842],[1700,790],[2300,785],[2800,835],[3315,880],[3700,868],[4020,790],[4180,690],[4285,540]],fend:[62,34],roof:[555,735],rim:[SV,5],lip:75,skirt:1,
  hood:[560,470,1400,690],door:[1640,2640],sg:[1660,3130],pil:[2680],wing:['gt',CF,300],
  top:(X,Y)=>popup(X,Y,360,650,400,740,110)||(poly(X,Y,[790,110,1130,170,1120,400,1000,440,800,330])?(edge(X,Y,[790,110,1130,170,1120,400,1000,440,800,330],20)?INK:Math.abs(X-960)<22?LN:CF):0)||(ln(X,Y,[250,0,262,330,300,560,360,700,470,815])&&LN)||(ln(X,Y,[1180,560,1330,570,1380,640])&&PD)||(ell(X,Y,1330,130,18)&&INK),
  front:(Y,Z)=>{const p=[395,430,440,520,650,500,760,440,740,390,560,385];return poly(Y,Z,p)?(edge(Y,Z,p,15)?INK:ell(Y,Z,500,455,38)?AM:ell(Y,Z,610,445,42)?LW:LH):box(Y,Z,-1,370,190,370)?(Z>355||Y>355?INK:MESH):box(Y,Z,-1,150,395,440)?INK:poly(Y,Z,[450,220,700,240,690,350,480,340])?INK:0},
  rear:(Y,Z)=>poly(Y,Z,[0,730,0,600,560,585,740,640,700,740])?(edge(Y,Z,[0,730,0,600,560,585,740,640,700,740],15)?INK:ell(Y,Z,360,662,55)?RD:ell(Y,Z,490,662,55)?RD:ell(Y,Z,612,665,46)?AM:LH):plate(Y,Z,440)||(box(Y,Z,-1,520,180,290)&&BK)},
 // S2000: long bonnet, low wide lamps, open two-seat cabin with roll hoops, short tail
 ap1:{bulge:[420,16],nose:1,prof:[[0,520],[60,620],[230,700],[765,810],[1540,880],[2700,890],[3400,905],[3900,890],[4080,850],[4135,790]],
  plan:[[0,570],[50,700],[170,800],[420,855],[765,875],[1300,845],[2500,848],[3165,875],[3800,845],[4040,790],[4135,680]],fend:[40,26],roof:[560,745],rim:[SV,5],lip:35,open:1,
  hood:[360,560,1500,700],door:[1760,2700],boot:[3230,560,4080],wing:['lip',P],
  top:(X,Y)=>{const p=[170,560,290,470,620,740,560,835,330,830,190,740];return poly(X,Y,p)?(edge(X,Y,p,16)?INK:lamp(X,Y,350,650,75)||lamp(X,Y,460,745,52)||(X<270&&Y>690?AM:LC)):(ln(X,Y,[360,330,900,430,1490,520])&&PD)||0},
  front:(Y,Z)=>poly(Y,Z,[0,400,0,220,520,220,440,400])?(edge(Y,Z,[0,400,0,220,520,220,440,400],16)?INK:MESH):poly(Y,Z,[590,250,740,280,740,370,610,370])?INK:plate(Y,Z,420),
  rear:(Y,Z)=>poly(Y,Z,[480,800,460,660,790,650,800,790])?(edge(Y,Z,[480,800,460,660,790,650,800,790],15)?INK:ell(Y,Z,555,725,48)?RP:ell(Y,Z,675,725,54)?RD:Y>735?AM:RDd):plate(Y,Z,520)||(box(Y,Z,-1,600,180,280)&&BK)},
 // Supra RZ: triple round lamps under clear lenses, wide mouth, side scoops, four round tail lamps, hoop wing
 jza80:{rwip:1,bulge:[400,18],nose:1,prof:[[0,520],[60,610],[260,710],[700,815],[1480,880],[2500,880],[3400,975],[4010,970],[4350,890],[4520,790]],
  plan:[[0,500],[45,640],[140,755],[380,850],[700,890],[920,900],[1450,865],[2300,850],[2900,880],[3470,905],[3950,890],[4300,800],[4440,700],[4520,570]],fend:[45,40],roof:[565,765],rim:[SV,5],lip:40,
  hood:[430,590,1460,740],door:[1720,2830],sg:[1720,3380],pil:[2850],wing:['hoop',P,330],
  top:(X,Y)=>{const p=[200,560,330,480,700,700,720,790,560,840,330,800,220,700];return poly(X,Y,p)?(edge(X,Y,p,16)?INK:lamp(X,Y,330,590,66)||lamp(X,Y,450,675,78)||lamp(X,Y,600,760,60)||(X<290&&Y>660?AM:LC)):(ln(X,Y,[430,260,900,330,1450,440])&&PD)||0},
  front:(Y,Z)=>box(Y,Z,-1,400,200,420)?(Z<216||Z>404||Y>384?INK:Z>330?MESH:IC):poly(Y,Z,[470,230,720,260,700,400,490,400])?(ell(Y,Z,560,330,44)?AM:INK):plate(Y,Z,425),
  rear:(Y,Z)=>poly(Y,Z,[250,800,250,650,700,650,790,700,770,810])?(edge(Y,Z,[250,800,250,650,700,650,790,700,770,810],15)?INK:ell(Y,Z,335,725,54)?RD:ell(Y,Z,460,725,54)?RD:ell(Y,Z,585,728,54)?AM:ell(Y,Z,700,735,46)?RD:LH):plate(Y,Z,560)||(box(Y,Z,-1,560,180,280)&&BK),
  side:(X,Z)=>poly(X,Z,[2830,560,3010,620,3010,360,2900,360])?INK:0},
 // R32: slim square lamps, slatted grille, square mouth with intercooler, blistered arches, four round lamps
 r32:{rails:1,bulge:[430,16],prof:[[0,600],[40,690],[160,745],[700,840],[1430,915],[3000,920],[3740,950],[4300,940],[4480,900],[4545,840]],
  plan:[[0,690],[50,780],[200,825],[560,845],[905,877],[1260,838],[2900,838],[3520,877],[3950,848],[4400,810],[4545,730]],fend:[24,20],roof:[560,745],rim:[GM,5],lip:40,
  hood:[110,690,1410,730],door:[1640,2820],sg:[1640,3360],pil:[2840],boot:[3800,650,4500],wing:['mid',P,240],
  top:(X,Y)=>(ln(X,Y,[180,330,1400,430])&&PD)||(box(X,Y,60,100,-1,690)?INK:0),
  front:(Y,Z)=>box(Y,Z,-1,800,560,675)?(Z<576||Z>660?INK:Y>720?AM:Y>370?(lamp(Y,Z,460,618,46)||lamp(Y,Z,620,618,50)||LC):Y>350?INK:Z%44<20?CF:INK):box(Y,Z,-1,480,200,440)?(Z<216||Z>424||Y>464?INK:Z>360?MESH:IC):box(Y,Z,560,720,360,430)?AM:box(Y,Z,560,720,230,320)?INK:plate(Y,Z,445),
  rear:(Y,Z)=>box(Y,Z,250,790,640,840)?(Z<655||Z>825||Y<266?INK:ell(Y,Z,390,740,74)?(ell(Y,Z,390,740,28)?RP:RD):ell(Y,Z,600,740,74)?(ell(Y,Z,600,740,28)?RP:RD):Y>720?AM:P):plate(Y,Z,650)||(Z<230&&BK)},
 // R34: heavy angular lamps, deep trapezoid mouth, bonnet duct, wing vents, big blade wing
 r34:{rails:1,bulge:[430,26],diff:1,nose:1,prof:[[0,610],[40,710],[150,790],[600,880],[1430,960],[3000,965],[3800,1000],[4350,995],[4540,950],[4600,880]],
  plan:[[0,730],[45,810],[180,845],[560,860],[905,892],[1270,850],[2950,850],[3570,892],[4000,865],[4460,825],[4600,760]],fend:[26,24],roof:[565,760],rim:[SV,6],lip:80,
  hood:[180,640,1410,740],door:[1650,2880],sg:[1650,3420],pil:[2900],boot:[3870,660,4550],wing:['blade',CF,360],
  top:(X,Y)=>{const p=[60,430,150,400,330,610,360,840,60,830];return poly(X,Y,p)?(edge(X,Y,p,15)?INK:lamp(X,Y,190,560,62)||lamp(X,Y,210,710,66)||(X<115?AM:LC)):(poly(X,Y,[600,-9,600,60,900,190,900,-9])?(X>870||ln(X,Y,[600,60,900,190],18)?LN:X>760?INK:PD):0)||(ln(X,Y,[200,330,1400,470])&&PD)},
  front:(Y,Z)=>box(Y,Z,420,820,570,700)?(Z<586?INK:Y>745?AM:lamp(Y,Z,545,645,52)||lamp(Y,Z,680,645,52)||LC):box(Y,Z,-1,340,560,620)?(Z<572||Y>326?INK:MESH):poly(Y,Z,[0,450,0,200,560,200,480,450])?(edge(Y,Z,[0,450,0,200,560,200,480,450],16)?INK:Z>380?MESH:IC):poly(Y,Z,[640,230,770,250,770,390,600,400])?INK:plate(Y,Z,452),
  rear:(Y,Z)=>box(Y,Z,270,820,650,880)?(ell(Y,Z,400,765,86)?(ell(Y,Z,400,765,36)?RP:RD):ell(Y,Z,400,765,102)?INK:ell(Y,Z,630,765,86)?(ell(Y,Z,630,765,36)?RP:RD):ell(Y,Z,630,765,102)?INK:0):plate(Y,Z,560)||(Z<270&&(Math.abs(Y%130-65)<14?INK:CF)),
  side:(X,Z)=>box(X,Z,1270,1390,480,640)?louvre(Z,55):0},
 // Evo VI: aggressive lamps, giant mouth with offset plate and big fogs, bonnet louvre, four doors, tall two-tier wing
 evo6:{rails:1,bulge:[470,24],diff:1,flap:1,prof:[[0,610],[40,710],[160,790],[600,890],[1230,965],[3000,970],[3680,1010],[4130,1005],[4290,960],[4350,890]],
  plan:[[0,700],[45,790],[180,835],[540,860],[890,885],[1240,848],[3050,848],[3400,885],[3800,860],[4220,815],[4350,740]],fend:[22,18],roof:[565,745],rim:[WHR,8],lip:45,
  hood:[190,620,1210,720],door:[1400,2330,3010],sg:[1400,3400],pil:[2350,3050],boot:[3740,640,4300],wing:['twin',P,400],
  top:(X,Y,y)=>{const p=[60,430,170,370,370,640,380,830,70,820];return poly(X,Y,p)?(edge(X,Y,p,15)?INK:lamp(X,Y,190,545,60)||lamp(X,Y,230,695,64)||(X<130&&Y>640?AM:LC)):(box(X,Y,620,900,-1,330)?(edge(X,Y,[620,-20,900,-20,900,330,620,330],16)&&Y>10?LN:louvre(X,92)):0)||(y>380&&y<560&&X>560&&X<720?(y<396||y>544||X<576?LN:INK):0)||(ln(X,Y,[200,390,1200,520])&&PD)},
  front:(Y,Z,y)=>box(Y,Z,390,800,580,700)?(Z<596?INK:Y>730?AM:lamp(Y,Z,515,650,50)||lamp(Y,Z,650,650,50)||LC):box(Y,Z,30,330,580,670)?(Z<594||Z>656||Y>316||Y<44?INK:MESH):box(y,Z,130,460,430,540)?(y<146||y>444||Z<444||Z>526?INK:PLT):poly(Y,Z,[0,520,0,200,430,200,430,520])?(Z<216||Z>504||Y>414?INK:Z>390?MESH:IC):ell(Y,Z,610,330,105)?(ell(Y,Z,610,330,78)?(ell(Y,Z,590,350,34)?LW:LC):INK):0,
  rear:(Y,Z)=>poly(Y,Z,[430,880,430,690,810,690,810,880])?(edge(Y,Z,[430,880,430,690,810,690,810,880],15)?INK:Z<745?(Y>640?AM:RP):RD):plate(Y,Z,700)||(Z<260&&BK)},
 // 22B: wide two-door shell, oval lamps, big bonnet scoop with side louvres, huge fog covers, gold wheels, tall wing
 gc8:{rails:1,bulge:[420,22],nose:1,flap:1,prof:[[0,590],[50,690],[200,770],[600,860],[1240,945],[2900,950],[3640,985],[4120,975],[4290,930],[4365,860]],
  plan:[[0,640],[50,750],[200,820],[520,860],[880,885],[1270,812],[2850,812],[3400,885],[3830,840],[4230,780],[4365,690]],fend:[34,32],roof:[555,725],rim:[GD,5],lip:45,scoop:[700,1080,260],
  hood:[230,560,1220,690],door:[1420,2640],sg:[1420,3320],pil:[2660],boot:[3700,600,4310],wing:['stand',P,370],
  top:(X,Y)=>{const p=[90,470,190,390,360,560,390,760,250,810,110,740];return poly(X,Y,p)?(edge(X,Y,p,15)?INK:lamp(X,Y,235,590,82)||(X<200&&Y>690?AM:LC)):(poly(X,Y,[640,340,900,380,900,560,660,500])?(edge(X,Y,[640,340,900,380,900,560,660,500],15)?LN:louvre(X,80)):0)||(ln(X,Y,[260,300,640,310])&&PD)},
  front:(Y,Z)=>box(Y,Z,-1,330,575,680)?(Z<590||Z>664||Y>314?INK:Math.abs(Z-627)<12?CH:MESH):box(Y,Z,400,780,585,680)?(Z<598?INK:Y>700?AM:lamp(Y,Z,540,640,46)||LC):box(Y,Z,-1,360,210,420)?(Z<226||Z>404||Y>344?INK:Z>340?MESH:IC):ell(Y,Z,565,330,112)?(ell(Y,Z,565,330,88)?(ell(Y,Z,545,352,34)?LW:LC):INK):plate(Y,Z,430),
  rear:(Y,Z)=>poly(Y,Z,[400,860,400,690,790,690,780,860])?(edge(Y,Z,[400,860,400,690,790,690,780,860],15)?INK:Z>800?AM:Y<520&&Z<745?RP:RD):plate(Y,Z,600)||(Z<250&&BK)},
 // Scion tC: tall cabin, full glass roof, rounded lamps, one wide lower mouth, hatch
 ant10:{lhd:1,bulge:[430,14],nose:1,fin:1,prof:[[0,590],[60,690],[230,780],[600,890],[1150,985],[3000,990],[3700,1030],[3930,1030],[4300,970],[4420,880]],
  plan:[[0,600],[55,730],[200,815],[500,860],[895,877],[1400,855],[2900,858],[3595,877],[4000,850],[4300,775],[4420,660]],fend:[18,16],roof:[575,745],rim:[SV,5],lip:20,pano:1,
  hood:[240,560,1130,710],door:[1400,2680],sg:[1350,3560],pil:[2700],wing:['lip',P],
  top:(X,Y,y)=>{const p=[110,500,210,430,420,620,450,790,300,830,140,770];if(hayabusa((440-y)/880,(1105-X)/850))return DK;return poly(X,Y,p)?(edge(X,Y,p,15)?INK:lamp(X,Y,240,570,64)||lamp(X,Y,320,700,62)||(X<190&&Y>670?AM:LC)):0},
  front:(Y,Z)=>box(Y,Z,-1,350,570,640)?(Z<584||Z>628||Y>336?INK:Y<70?CH:MESH):box(Y,Z,460,780,590,690)?(Z<604?INK:Y>720?AM:lamp(Y,Z,580,650,46)||LC):poly(Y,Z,[0,440,0,220,600,220,500,440])?(edge(Y,Z,[0,440,0,220,600,220,500,440],15)?INK:MESH):ell(Y,Z,690,310,58)?(ell(Y,Z,690,310,36)?LW:INK):plate(Y,Z,452),
  rear:(Y,Z)=>poly(Y,Z,[500,920,470,720,800,690,820,900])?(edge(Y,Z,[500,920,470,720,800,690,820,900],15)?INK:ell(Y,Z,600,800,60)?RP:Z>870?AM:RD):plate(Y,Z,620)||(Z<260&&BK)},
 // Genesis Coupe: long bonnet, big wrap-round lamps, hexagon grille, Z-crease flanks, dropped rear side glass, twin pipes
 bk:{lhd:1,bulge:[400,24],nose:1,fin:1,prof:[[0,580],[60,680],[250,770],[845,890],[1470,955],[2700,945],[3400,1010],[4030,1025],[4450,975],[4630,880]],
  plan:[[0,600],[50,740],[190,845],[470,905],[845,930],[1500,890],[2700,895],[3665,932],[4100,905],[4480,825],[4630,700]],fend:[40,34],roof:[585,790],rim:[GM,5],lip:40,
  hood:[260,590,1450,760],door:[1720,3000],sg:[1700,3640],pil:[3020],boot:[4090,640,4560],wing:['mid',P,170],
  top:(X,Y)=>{const p=[110,520,210,440,640,790,620,880,380,880,150,790];return poly(X,Y,p)?(edge(X,Y,p,16)?INK:lamp(X,Y,260,610,76)||lamp(X,Y,400,755,62)||(X<240&&Y>700?AM:LC)):(ln(X,Y,[260,220,800,340,1440,400])&&PD)||0},
  front:(Y,Z)=>poly(Y,Z,[0,560,0,480,330,480,390,560])?(edge(Y,Z,[0,560,0,480,330,480,390,560],14)?INK:MESH):poly(Y,Z,[0,400,0,200,520,200,430,400])?(edge(Y,Z,[0,400,0,200,520,200,430,400],15)?INK:MESH):ell(Y,Z,680,330,70)?(ell(Y,Z,680,330,44)?LW:INK):plate(Y,Z,410),
  rear:(Y,Z)=>poly(Y,Z,[470,900,440,740,820,700,880,860])?(edge(Y,Z,[470,900,440,740,820,700,880,860],15)?INK:Z<775?(Y>640?AM:RP):RD):plate(Y,Z,640)||(Z<290&&BK),
  side:(X,Z)=>ln(X,Z,[1300,640,2500,600,3100,700,3500,780],17)?LN:0},
 // Fox-body Mustang hatch: square nose with flush lamps, three-slat tail lamps, flat boxy flanks, black side moulding
 fox:{lhd:1,rwip:0,bulge:[420,10],moulB:1,prof:[[0,600],[50,690],[200,760],[800,840],[1480,910],[2900,915],[3900,955],[4400,950],[4520,900],[4562,840]],
  plan:[[0,700],[60,790],[260,830],[930,867],[1500,845],[2900,848],[3480,866],[4100,840],[4460,790],[4562,720]],fend:[12,10],roof:[555,735],rim:[SV,5],lip:35,
  hood:[230,650,1460,720],door:[1660,2900],sg:[1660,3500],pil:[2920],wing:['mid',P,110],
  top:(X,Y)=>box(X,Y,40,170,430,830)?(edge(X,Y,[40,430,170,430,170,830,40,830],14)?INK:Y>760?AM:LC):(ln(X,Y,[260,300,1420,360])&&PD)||0,
  front:(Y,Z)=>box(Y,Z,410,860,600,700)?(Z<614||Z>688?INK:Y>770?AM:lamp(Y,Z,520,650,40)||lamp(Y,Z,660,650,40)||LC):box(Y,Z,-1,330,600,660)?(Z<612?INK:MESH):box(Y,Z,-1,480,250,370)?(Z<264||Z>356?INK:MESH):ell(Y,Z,630,320,56)?(ell(Y,Z,630,320,36)?LW:INK):plate(Y,Z,420),
  rear:(Y,Z)=>box(Y,Z,330,810,680,850)?(Z<694||Z>836||Y<344?INK:Math.abs(Z-740)<9||Math.abs(Z-790)<9?P:Y>690?AM:RD):plate(Y,Z,640)||(Z<270&&BK)},
 // 1969 Camaro: full-width black grille with round lamps, coke-bottle hips, cowl bonnet, twin black stripes, ducktail
 z28:{lhd:1,bulge:[300,34],nose:1,stripe:[130,380,Q],prof:[[0,650],[40,740],[200,810],[900,870],[1640,935],[2900,930],[3500,975],[4200,960],[4600,940],[4724,850]],
  plan:[[0,800],[60,860],[300,900],[950,935],[1700,890],[2500,880],[3200,925],[3693,938],[4200,900],[4560,850],[4724,790]],fend:[26,38],roof:[560,745],rim:[SV,5],lip:20,
  hood:[180,720,1600,790],door:[1850,3020],sg:[1850,3480],pil:[],boot:[3960,640,4640],wing:['lip',P],
  top:(X,Y)=>0,
  front:(Y,Z)=>box(Y,Z,-1,850,520,730)?(Z<536||Z>714||Y>834?INK:ell(Y,Z,680,625,84)?(ell(Y,Z,680,625,66)?(ell(Y,Z,670,640,30)?LW:LC):CH):Math.abs(Y%90-45)<9||Math.abs(Z-625)<8?CF:MESH):box(Y,Z,-1,880,390,510)?(Y<170?plate(Y,Z,395)||CH:CH):box(Y,Z,460,640,280,350)?AM:0,
  rear:(Y,Z)=>box(Y,Z,360,850,620,760)?(Z<634||Z>746||Y<374?INK:Math.abs(Y-520)<10||Math.abs(Y-690)<10?INK:RD):box(Y,Z,-1,880,430,550)?CH:plate(Y,Z,600),
  side:(X,Z)=>[0,1,2,3].some(k=>ln(X,Z,[3230+k*75,600,3180+k*75,720],12))?INK:0},
 // Corvette C6 Z06: long low nose with fixed lamps, bonnet scoop, front wing vents, glass hatch, four round lamps, quad pipes
 c6:{lhd:1,bulge:[360,22],nose:1,gill:1,vent:1,prof:[[0,430],[50,540],[250,650],[700,770],[1050,810],[1500,850],[2700,870],[3500,950],[4100,945],[4380,900],[4460,800]],
  plan:[[0,470],[50,640],[180,790],[450,895],[900,950],[1500,890],[2300,880],[3000,930],[3585,962],[4000,945],[4350,880],[4460,780]],fend:[62,46],roof:[560,760],rim:[GM,5],lip:50,skirt:1,
  hood:[420,560,1470,760],door:[1720,2760],sg:[1720,3180],pil:[],boot:[4130,700,4400],wing:['lip',P],
  top:(X,Y)=>{const p=[330,600,470,560,760,800,720,890,520,860,360,740];return poly(X,Y,p)?(edge(X,Y,p,16)?INK:lamp(X,Y,480,680,70)||lamp(X,Y,610,780,58)||LC):(box(X,Y,330,420,-1,260)?(Y<235&&X<395?INK:LN):0)||(ln(X,Y,[440,330,1440,420])&&PD)||0},
  front:(Y,Z)=>poly(Y,Z,[0,380,0,200,560,200,470,380])?(edge(Y,Z,[0,380,0,200,560,200,470,380],15)?INK:MESH):poly(Y,Z,[620,230,800,280,790,390,640,350])?(ell(Y,Z,710,320,40)?LW:INK):plate(Y,Z,400),
  rear:(Y,Z)=>ell(Y,Z,390,690,112)?(ell(Y,Z,390,690,92)?(ell(Y,Z,390,690,34)?RP:RD):INK):ell(Y,Z,650,690,112)?(ell(Y,Z,650,690,92)?(ell(Y,Z,650,690,34)?RP:RD):INK):plate(Y,Z,500)||(Z<300&&BK),
  side:(X,Z)=>box(X,Z,3080,3200,430,590)?INK:0},
 // Viper GTS: double-bubble roof, huge bonnet with vents, side exhaust gills, twin white stripes
 viper:{lhd:1,bulge:[330,40],nose:1,gill:1,stripe:[90,330,STR],prof:[[0,460],[60,570],[260,680],[800,800],[1200,840],[1760,870],[2800,880],[3400,970],[4000,960],[4350,900],[4488,800]],
  plan:[[0,560],[50,720],[200,850],[500,925],[990,960],[1500,890],[2100,870],[2700,905],[3433,960],[3900,930],[4300,850],[4488,740]],fend:[66,60],roof:[550,740],rim:[SV,5],lip:40,skirt:1,
  hood:[300,700,1700,800],door:[1900,2860],sg:[1920,3150],pil:[],boot:[4020,600,4440],wing:['lip',P],
  top:(X,Y)=>{const p=[300,610,420,560,700,800,650,900,470,860,330,760];return poly(X,Y,p)?(edge(X,Y,p,16)?INK:lamp(X,Y,440,680,72)||lamp(X,Y,570,800,56)||(X<360?AM:LC)):(poly(X,Y,[900,430,1180,470,1180,640,920,580])?(edge(X,Y,[900,430,1180,470,1180,640,920,580],15)?LN:louvre(X,90)):0)},
  front:(Y,Z)=>poly(Y,Z,[0,430,0,220,440,220,380,430])?(edge(Y,Z,[0,430,0,220,440,220,380,430],15)?INK:Y<40||Math.abs(Z-330)<14?P:MESH):ell(Y,Z,650,320,80,56)?(ell(Y,Z,650,320,48,34)?LW:INK):0,
  rear:(Y,Z)=>poly(Y,Z,[330,800,330,690,760,670,840,760,820,820])?(edge(Y,Z,[330,800,330,690,760,670,840,760,820,820],15)?INK:Y>700?AM:RD):plate(Y,Z,560)||(box(Y,Z,-1,560,190,310)&&BK),
  side:(X,Z)=>poly(X,Z,[1480,330,1760,330,1660,600,1540,600])?INK:0},
 // Mustang GT (2015): shark nose, trapezoid grille, slim lamps, fastback, three-bar tail lamps in a black panel
 s550:{lhd:1,bulge:[420,28],nose:1,fin:1,diff:1,prof:[[0,600],[50,720],[230,800],[850,900],[1530,975],[2800,975],[3700,1035],[4350,1030],[4680,980],[4784,890]],
  plan:[[0,620],[50,760],[200,870],[500,925],[900,955],[1500,905],[2700,905],[3620,958],[4100,925],[4600,850],[4784,760]],fend:[36,42],roof:[570,775],rim:[GM,10],lip:55,
  hood:[220,660,1500,780],door:[1760,2990],sg:[1760,3560],pil:[3010],boot:[4260,680,4700],wing:['lip',P],
  top:(X,Y)=>{const p=[90,540,200,520,430,830,400,890,200,880,110,740];return poly(X,Y,p)?(edge(X,Y,p,15)?INK:lamp(X,Y,200,650,62)||lamp(X,Y,280,790,54)||(X<140?AM:LC)):(poly(X,Y,[880,380,1130,410,1130,540,900,500])?(edge(X,Y,[880,380,1130,410,1130,540,900,500],15)?LN:louvre(X,85)):0)||(ln(X,Y,[240,260,1450,420])&&PD)},
  front:(Y,Z)=>poly(Y,Z,[0,700,0,480,440,480,520,700])?(edge(Y,Z,[0,700,0,480,440,480,520,700],16)?INK:MESH):poly(Y,Z,[560,620,860,600,850,690,570,700])?(Y>780?AM:LC):poly(Y,Z,[0,400,0,220,620,220,560,400])?(Z<236||Z>384?INK:MESH):ell(Y,Z,720,330,58)?(ell(Y,Z,720,330,36)?LW:INK):plate(Y,Z,420),
  rear:(Y,Z)=>box(Y,Z,-1,860,720,900)?(Z<734||Z>886?INK:Y>470?((Y-470)%130<92?RD:INK):Y<90?CH:CF):plate(Y,Z,560)||(Z<300&&BK)},
 // Challenger Hellcat: slab-sided and wide, quad round lamps in a black slot, twin-nostril bonnet, full-width tail lamp
 hcat:{lhd:1,bulge:[480,24],fin:1,prof:[[0,650],[40,770],[200,850],[960,940],[1700,1020],[3000,1020],[3800,1075],[4500,1060],[4920,1010],[5021,900]],
  plan:[[0,800],[60,870],[260,920],[960,955],[1700,915],[2700,910],[3300,940],[3906,960],[4400,935],[4860,880],[5021,810]],fend:[26,34],roof:[590,775],rim:[GM,5],lip:60,
  hood:[180,740,1660,800],door:[1920,3160],sg:[1920,3640],pil:[3180],boot:[4180,690,4940],wing:['mid',P,90],
  top:(X,Y)=>poly(X,Y,[620,-9,620,150,1000,190,1000,-9])?(edge(X,Y,[620,-20,620,150,1000,190,1000,-20],16)&&Y>8?LN:X<720?INK:CF):poly(X,Y,[820,340,1090,360,1090,500,840,470])?(edge(X,Y,[820,340,1090,360,1090,500,840,470],15)?LN:louvre(X,90)):0,
  front:(Y,Z)=>box(Y,Z,-1,860,590,750)?(Z<604||Z>736||Y>846?INK:ell(Y,Z,720,670,70)?(ell(Y,Z,720,670,30)?LW:LC):ell(Y,Z,545,670,62)?(ell(Y,Z,545,670,28)?INK:LG):MESH):box(Y,Z,-1,620,260,440)?(Z<276||Z>424||Y>604?INK:Z>360?MESH:IC):ell(Y,Z,750,350,56)?(ell(Y,Z,750,350,34)?LW:INK):plate(Y,Z,470),
  rear:(Y,Z)=>box(Y,Z,-1,870,780,930)?(Z<794||Z>916||Y>856?INK:Y>140?(Math.abs(Z-855)<34&&Y>250&&Y<780?RP:RD):INK):plate(Y,Z,560)||(Z<300&&BK)},
 // Mk5 Supra in a wide body, every panel woven carbon (the game lays the weave over the paint: js/liveries.js, WEAVE).
 // Long bonnet with a duct either side of the bulge, pointed nose, six-lens lamps, double-bubble roof, ducktail with a high-kick wing over it.
 a90:{lhd:1,fin:1,arch:88,bulge:[340,34],nose:1,gill:1,skirt:1,diff:1,curvyTail:150,prof:[[0,500],[50,610],[200,700],[700,830],[1500,900],[2600,900],[3300,985],[3900,985],[4200,1010],[4330,985],[4379,860]],
  plan:[[0,420],[40,600],[150,750],[380,865],[700,905],[940,915],[1400,868],[2100,852],[2700,880],[3410,927],[3850,900],[4180,810],[4379,650]],fend:[58,66],roof:[550,760],rim:[SV,5],lip:130,
  hood:[330,560,1460,740],door:[1740,2820],sg:[1740,3180],pil:[],boot:[3920,640,4330],wing:['kick',CF,300],
  top:(X,Y)=>{const p=[240,560,380,480,640,720,690,850,520,860,310,770];return poly(X,Y,p)?(edge(X,Y,p,16)?INK:lamp(X,Y,390,610,58)||lamp(X,Y,480,700,54)||lamp(X,Y,570,790,48)||(X<330?AM:LC)):(poly(X,Y,[820,430,1120,480,1120,610,850,580])?(edge(X,Y,[820,430,1120,480,1120,610,850,580],15)?LN:louvre(X,85)):0)||(ln(X,Y,[340,230,900,300,1450,420])&&PD)||0},
  front:(Y,Z)=>poly(Y,Z,[0,420,0,190,330,190,250,420])?(edge(Y,Z,[0,420,0,190,330,190,250,420],15)?INK:Z<330?IC:MESH):poly(Y,Z,[430,200,780,230,760,410,520,400])?(edge(Y,Z,[430,200,780,230,760,410,520,400],15)?INK:MESH):plate(Y,Z,440),
  rear:(Y,Z)=>poly(Y,Z,[360,840,340,760,640,690,850,720,830,820,620,830])?(edge(Y,Z,[360,840,340,760,640,690,850,720,830,820,620,830],15)?INK:Z>775?RP:RD):plate(Y,Z,520)||(box(Y,Z,-1,640,170,330)&&(Z>300?RDd:BK)),
  side:(X,Z)=>poly(X,Z,[2760,470,3000,600,3010,350,2880,330])?INK:0},
};
// Body kits for the cars that practise at Ebisu: bolt-on arches, deep lips and skirts, bigger wings, bonnet vents, a diffuser.
// arch: how far the wheels and arches stand out, mm. wh: wing height. ww: how much wider than usual the wing is.
export const KITS={
 ae86:{arch:62,lip:120,skirt:1,diff:1,duct:[520,1000,120,330],wing:['gt',CF,260],ww:20,rim:[WHR,4]},
 rps13:{arch:70,lip:125,skirt:1,diff:1,duct:[760,1160,120,360],wing:['gt',CF,330],ww:60,rim:[SV,5]},
 s15:{arch:74,lip:130,skirt:1,diff:1,duct:[640,1120,150,400],wing:['gt',CF,380],ww:80,rim:[GD,6]},
 fd3s:{arch:78,lip:135,skirt:1,diff:1,wing:['gt',CF,430],ww:90,rim:[WHR,5]},
 jza80:{arch:72,lip:130,skirt:1,diff:1,duct:[760,1260,130,420],wing:['gt',CF,440],ww:70,rim:[GD,5]},
 r34:{arch:64,lip:125,skirt:1,diff:1,duct:[560,1080,160,430],wing:['gt',CF,420],ww:60,rim:[GM,6]},
};
export function buildCar(id,kit){
  const c=kit?{...CARS[id],...kit}:CARS[id],arch=c.arch||0,D=DIM[id],len=D.len,W2=D.wid/2,HT=D.hgt,[g0,g1,g2,g3]=D.g,h2=len*U/2,wr=D.tyre/2,ar=wr+34,ax=[D.fo,D.fo+D.wb],v=new Vox(len*U+5,D.wid*U+6,HT*U+10,6);
  const prof=curve(c.prof),plan=curve(c.plan),half=X=>X<0||X>len?-900:plan(X),nr=[],nrr=[];
  for(let Y=0;Y<=W2+60;Y+=5){let X=0;while(X<900&&plan(X)<Y)X+=5;nr.push(X);X=len;while(X>len-900&&plan(X)<Y)X-=5;nrr.push(X)}
  const H0=c.hood[0],at=(t,Y)=>t[Math.min(t.length-1,Y/5|0)];
  const topZ=(X,Y)=>{const h=Math.max(300,half(X)),q=Y/h;let z=prof(X)-30*q*q*q*q-10*q*q;for(let i=0;i<2;i++){const e=(X-ax[i])/380,w=(Y-h*.8)/150;if(e*e<6&&w*w<6)z+=c.fend[i]*Math.exp(-e*e-w*w)}if(c.bulge&&X<g0+80){const[w,h]=c.bulge,t=cl((X-H0)/350)*cl((g0+60-X)/200);z+=h*t/(1+Math.exp((Y-w*lerp(.72,1,cl((X-H0)/(g0-H0))))/22))}return z};
  const sideH=(X,Z)=>half(X)*(1-(Z>560?.055*((Z-560)/340)**2:Z<260?.03*((260-Z)/260):0));
  const fB=(X,Y,Z)=>smin(smin(topZ(X,Y)-Z,sideH(X,Z)-Y,90),Math.min(X,len-X)+14,70);
  // cabin: glass line bows forward in the middle like the real thing
  const[rw,bw]=c.roof,s0=c.lhd?1:-1,Hr=c.open?HT-90:HT,b0=prof(g0),b3=prof(g3),ghp=curve([[g0,b0-12],[lerp(g0,g1,.5),lerp(b0,Hr,.56)],[g1,Hr-26],[lerp(g1,g2,.45),Hr],[g2,Hr-30],[lerp(g2,g3,.5),lerp(Hr,b3,.42)],[g3,b3-14]]);
  const bow=(X,Y)=>{const q=(Y/bw)**2,m=(g1+g2)/2;return X<m?X-150*q*cl((m-X)/(m-g0)):X+90*q*cl((X-m)/(g3-m))},gz=(X,Y)=>{const B=bow(X,Y);return B<g0||B>g3?-99:ghp(B)};
  const gw=(X,Z)=>{const b=prof(X),t=cl((Z-b)/(Hr-b)),e=X>g2?cl((X-g2)/(g3-g2)):0;return Math.min(half(X)-25,lerp(bw,rw,t**1.1))-(c.curvyTail||55)*e};
  const fG=(X,Y,Z)=>smin(gz(X,Y)-Z,gw(X,Z)-Y,55);
  const grad=(f,X,Y,Z,s)=>{const e=16,a=f(X-e,Y,Z)-f(X+e,Y,Z),b=f(X,Math.max(0,Y-e),Z)-f(X,Y+e,Z),d=f(X,Y,Z-e)-f(X,Y,Z+e),l=Math.hypot(a,b,d)||1;return[-a/l,b/l*s,d/l]};
  v.nf=(x,y,z)=>{const X=(h2-x)/U,Y=Math.abs(y)/U,Z=z/U,s=y<0?-1:1;if(!c.open&&Math.abs(fG(X,Y,Z))<24&&fB(X,Y,Z)<6)return grad(fG,X,Y,Z,s);return Math.abs(fB(X,Y,Z))<24?grad(fB,X,Y,Z,s):null};
  const glass=(X,Y,y,X0)=>{const d=y+(X-X0)*.35;return d<-330&&d>-470?G3:d<-190&&d>-540?G2:G1};
  const H=c.hood,hoodLine=(X,Y)=>ln(X,Y,[H[0]-25,0,H[0],H[1]*.7,H[0]+40,H[1],H[2],H[3]],14);
  const body=(X,Y,y,Z)=>{ // colour of a point on the shell
    const df=topZ(X,Y)-Z,ff=X-at(nr,Y),rf=at(nrr,Y)-X;let m=0;if(c.duct&&df<46&&box(X,Y,...c.duct))return edge(X,Y,[c.duct[0],c.duct[2],c.duct[1],c.duct[2],c.duct[1],c.duct[3],c.duct[0],c.duct[3]],18)?BK:louvre(X,96);
    if(ff<150&&df>14&&(m=c.front(Y,Z,y)))return m;
    if(rf<130&&df>14&&(m=c.rear(Y,Z,y)))return m;
    if(Z<215)return c.two?Q:TRIM;
    if(df<46){if(m=c.top(X,Y,y))return m;if(c.stripe&&Y>c.stripe[0]&&Y<c.stripe[1]&&bow(X,Y)<g0-95||c.stripe&&Y>c.stripe[0]&&Y<c.stripe[1]&&X>g3+20)return c.stripe[2];const B0=bow(X,Y);
      if(Y<bw-40&&B0>g0-95&&B0<g0+20)return B0<g0-78?LN:COWL; // cowl vents at the foot of the windscreen
      if(c.nose&&ell(X,Y,Math.max(95,at(nr,0)+110),0,34,58))return CH;
      if(y<0&&edge(X,Y,[D.fo+D.wb-90,bw-10,D.fo+D.wb+90,bw-10,D.fo+D.wb+90,bw+150,D.fo+D.wb-90,bw+150],13)&&!c.open)return LN; // fuel lid
if(X<g0+40&&hoodLine(X,Y))return LN;
      if(c.boot&&(ln(X,Y,[c.boot[0],0,c.boot[0],c.boot[1],c.boot[2],c.boot[1]],14)))return LN;
      if(!c.open&&!c.boot&&X>g3+20&&X<g3+50&&Y<bw)return LN;
      for(const d of c.door)if(Math.abs(X-d)<14&&Y>bw-30)return LN;return P}
    if(c.side&&(m=c.side(X,Z)))return m;
    for(const w of ax){const r=Math.hypot(X-w,Z-wr);if(r<ar+24)return c.two?QL:PD}
    if(c.two&&Z<c.two)return Math.abs(Z-c.two+12)<12?QL:Q;
    if(c.moul&&Math.abs(Z-430)<16)return PD;if(c.moulB&&Math.abs(Z-430)<26)return BK;
    if(box(X,Z,D.fo+ar+70,D.fo+ar+170,560,610))return AM; // side repeater
    if(c.gill&&poly(X,Z,[D.fo+ar+40,330,D.fo+ar+130,330,D.fo+ar+90,520,D.fo+ar+50,520]))return INK;
    if(box(X,Z,c.door[1]-250,c.door[1]-90,prof(X)-150,prof(X)-100))return INK;
    if(Z>240)for(const d of c.door)if(Math.abs(X-d)<14)return LN;
    for(let i=2;i<c.door.length;i++)if(box(X,Z,c.door[i]-230,c.door[i]-70,prof(X)-150,prof(X)-105))return INK;
    if(Z<262)return LN;
    if((ff<520&&Math.abs(X-430)<13)||(rf<400&&Math.abs(X-len+300)<13))return LN;
    return P};
  const cabin=(X,Y,y,Z)=>{const zt=gz(X,Y),B=bow(X,Y),e=gw(X,Z)-Y,dz=zt-Z,b=prof(X);
    if(e<dz*.75&&e<70){ // side glass
      const lo=b+34+(id==='bk'&&X>3100?-30:0),hi=Hr-88,s=c.sg,sl=(Z-b)/(Hr-b);
      if(Z>lo&&Z<hi&&X>s[0]+sl*430&&X<s[1]-sl*(s[1]-g2)*.72){for(const p of c.pil)if(Math.abs(X-p-sl*30)<26)return BK;return Z<lo+22||Z>hi-20?INK:sl>.62?G2:G1}
      if(c.qv&&X>c.qv[0]&&X<c.qv[1]&&Z>b+70&&Z<Hr-190)return louvre(Z,70);return P}
    const pw=B<g1?62:B>g2?92:0;
    if(B<g1+12){if(e<pw)return P;if(e<pw+22||B>g1-14||B<g0+42)return INK;{const g=glass(X,Y,y,g0),t=(B-g0)/(g1-g0),sd=c.lhd?-1:1,q=Math.hypot((B-lerp(g0,g1,.42))/1.1,y-sd*350);if(ln(B,y,[g0+50,-60,g0+170,-520],17)||ln(B,y,[g0+50,470,g0+170,40],17))return WIP;if(q<165&&q>118)return SH;if(t>.6&&Math.abs(Y-350)<(t>.8?105:185))return SH;return g}}
    if(B>g2-12){if(e<pw)return P;if(e<pw+22||B<g2+14||B>g3-30)return INK;const d=y-(X-g2)*.3;if(Y<150&&B>g3-85)return RD;if(c.rwip&&ln(X,y,[g3-70,0,g3-250,-430],18))return WIP;if((B-g2)%130<24&&Y<e+Y-pw-70)return SH;return d<-120&&d>-250?G2:GR1}
    if(c.stripe&&Y>c.stripe[0]&&Y<c.stripe[1])return c.stripe[2];
    if(c.pano&&Y<rw-90)return Math.abs(X-(g1+g2)/2)<22||X<g1+75||X>g2-70?INK:glass(X,Y,y,g1);
    if(Math.abs(Y-rw+(c.rails?38:46))<(c.rails?16:12)&&X>g1+30&&X<g2-30)return c.rails?RAIL:PD;if(c.fin&&box(X,Y,g2-190,g2-60,-1,28))return INK;
    return P};
  v.fill((x,y,z)=>{const X=(h2-x)/U,Y=Math.abs(y)/U,Z=z/U,ym=y/U;if(Z<95)return 0;
    let wd=9e3;for(const w of ax)wd=Math.min(wd,Math.hypot(X-w,Z-wr));if(wd<ar&&Y>half(X)-300)return 0;
    // bolt-on arches
    if(arch&&wd<ar+78&&Z>wr-120&&Y>half(X)-120&&Y<half(X)+arch*Math.min(1,(ar+96-wd)/60))return wd>ar+46&&wd<ar+60?LN:wd<ar+16?PD:P;
    // splitter and skirts
    if(Z<150){const ff=X-at(nr,Math.min(Y,W2-20));if(c.lip&&ff>-c.lip&&X<D.fo-ar&&Y<half(Math.max(X,60))+22)return CF;if(c.skirt&&X>D.fo+ar&&X<ax[1]-ar&&Y<half(X)+26)return CF}
    const f=fB(X,Y,Z);
    if(f>0){if(c.open&&X>g0+330&&X<g3&&Y<610&&Z>430){if(Z<470)return INT;const s=box(X,Y,2230,2560,130,560),bk=X>2480&&X<2620&&Y>130&&Y<560;return(s&&Z<640)||(bk&&Z<900)?(Y<170||Y>520?SEATD:SEAT):X<g0+520&&Z<840?BK:0}return f<70?body(X,Y,ym,Z):P}
    if(!c.open){if(Z>prof(X)-120&&Z<HT+5){const g=fG(X,Y,Z);if(g>0)return g<70?cabin(X,Y,ym,Z):P}}
    else{const B=bow(X,Y);if(B>g0&&B<g1&&Z<ghp(B)&&Z>ghp(B)-60&&Y<gw(X,Z))return gw(X,Z)-Y<50?P:B>g1-50?INK:glass(X,Y,ym,g0);
      if(X>2640&&X<2740&&Z<1130){const d=Math.abs(Y-345);if(d<215&&Z>700&&(d>165||Z>1075))return CH}}
    return 0});
  const mm=(x0,y0,z0,x1,y1,z1,m)=>v.box(h2-x1*U,y0*U,z0*U,h2-x0*U,y1*U,z1*U,m);
  if(c.scoop){const[a,b,w]=c.scoop;v.fill((x,y,z)=>{const X=(h2-x)/U,Y=Math.abs(y)/U,Z=z/U,t=(X-a)/(b-a),h=prof(X)+95*(1-t)**.6;return X>a&&X<b&&Y<w*(1-.12*t)&&Z<h?(X<a+45&&Z<h-22&&Y<w-25?INK:P):0},[h2-b*U,-w*U,0,h2-a*U,w*U,HT*U])}
  v.rim=ax.map(w=>Math.round(plan(w)+14+arch*.8)); // how far out the wheel faces are, for swapping wheels in the game
  for(const s of[-1,1]){ // door mirrors, wheels
    const mx=g0+270,my=s*(half(mx)+75),mz=prof(mx)+45;v.ball(h2-mx*U,my*U,mz*U,75*U,105*U,68*U,(x)=>x<h2-(mx+48)*U?BK:P);mm(mx-10,Math.min(s*(half(mx)-90),my),mz-40,mx+40,Math.max(s*(half(mx)-90),my),mz-5,P);
    for(const w of ax){const yo=plan(w)+14+arch*.8;v.fill((x,y,z)=>{const X=(h2-x)/U-w,Z=z/U-wr,Y=y*s/U,r=Math.hypot(X,Z);if(r>wr||Y<yo-245||Y>yo)return 0;if(r>wr*.76)return TY;if(Y<yo-26&&r<wr*.72)return Y>yo-60?(Math.atan2(Z,X)>.5&&Math.atan2(Z,X)<2?CAL:BK):TY;
      const a=Math.atan2(Z,X)*c.rim[1]/2;return r<wr*.52&&Math.abs(Math.sin(a))>=.42&&Y<=yo-26?DISC:r>wr*.64||r<wr*.2||Math.abs(Math.sin(a))<.42?c.rim[0]:Y>yo-26?0:BK},[h2-(w+wr)*U,-(W2+40+arch)*U,0,h2-(w-wr)*U,(W2+40+arch)*U,(wr*2+4)*U])}}
  // wings
  const[wk,wm,wh=0]=c.wing,bz=prof(len-150),e=len;
  const plane=(x0,x1,z,t,hw,m,ends)=>{v.fill((x,y,z1)=>{const X=(h2-x)/U,Z=z1/U,q=(X-x0)/(x1-x0),lift=z+30*q+(ends==='arc'?-30*(Math.abs(y)/U/hw)**4:0);return Z>lift&&Z<lift+t?(q<.12&&m===P?PD:m):0},[h2-x1*U,-hw*U,(z-50)*U,h2-x0*U,hw*U,(z+130)*U]);if(ends===1)for(const s of[-1,1])mm(x0-35,s*hw-16,z-95,x1+35,s*hw+16,z+t+75,m===P?P:BK)};
  const legs=(y,x0,x1,z,m)=>{for(const s of[-1,1])mm(x0,s*y-22,bz-60,x1,s*y+22,z+30,m)};
  if(wk==='lip')plane(e-190,e-10,bz+8,45,W2-150,wm,'arc');
  if(wk==='mid'){plane(e-330,e-40,bz+wh,48,W2-75,wm,'arc');for(const s of[-1,1])mm(e-280,s*(W2-130)-45,bz-60,e-60,s*(W2-130)+45,bz+wh+40,P)}
  if(wk==='aero'){plane(e-330,e-30,bz+wh,46,W2-90,wm,'arc');legs(560,e-260,e-110,bz+wh,P)}
  if(wk==='gt'){plane(e-290,e+20,bz+wh+60,42,W2-60+(c.ww||0),wm,1);legs(430,e-230,e-110,bz+wh+60,BK)}
  if(wk==='blade'){plane(e-310,e-10,bz+wh-40,46,W2-55,wm,0);for(const s of[-1,1]){mm(e-330,s*(W2-55)-24,bz+wh-110,e,s*(W2-55)+24,bz+wh+45,P)}legs(520,e-260,e-110,bz+wh-40,P)}
  if(wk==='twin'){plane(e-300,e-10,bz+wh-40,44,W2-60,wm,1);plane(e-260,e-60,bz+wh-210,32,W2-90,BK,0);for(const s of[-1,1])mm(e-280,s*(W2-60)-22,bz-60,e-40,s*(W2-60)+22,bz+wh,P);mm(e-240,-25,bz-40,e-90,25,bz+wh-30,P)}
  if(wk==='kick'){ // ducktail, then an arched blade on two swept stands, its trailing edge kicked up hard
    plane(e-190,e+10,bz+30,60,W2-190,P,'arc');const hw=W2+30;v.fill((x,y,z)=>{const X=(h2-x)/U,Z=z/U,q=(X-(e-330))/370,t=Math.abs(y)/U/hw,lift=bz+wh+70*q*q*1.6-85*t**3;return Z>lift&&Z<lift+46?(q>.86?INK:wm):0},[h2-(e+40)*U,-hw*U,(bz+wh-110)*U,h2-(e-330)*U,hw*U,(bz+wh+190)*U]);
    for(const s of[-1,1]){mm(e-330,s*hw-16,bz+wh-150,e+45,s*hw+16,bz+wh+80,BK);for(let i=0;i<8;i++)mm(e-300+i*14,s*470-20,bz-40+i*(wh+20)/8,e-150+i*12,s*470+20,bz-40+(i+1)*(wh+20)/8+8,BK)}}
  if(wk==='stand'){plane(e-310,e-10,bz+wh-60,46,W2-60,wm,1);legs(480,e-270,e-90,bz+wh-60,P)}
  if(wk==='hoop')v.fill((x,y,z)=>{const X=(h2-x)/U,Y=Math.abs(y)/U,Z=z/U,a=Y/(W2-70),t=bz+wh*Math.sqrt(cl(1-a**5));return a<1&&Z>bz-60&&Z<t&&Z>t-58-(a>.88?500:0)?(X<e-330?PD:P):0},[h2-(e-50)*U,-W2*U,(bz-60)*U,h2-(e-350)*U,W2*U,(bz+wh+20)*U]);
  if(c.diff)for(const y of[-330,-165,0,165,330])mm(e-160,y-14,150,e+8,y+14,255,BK);
  if(c.flap)for(const s of[-1,1])for(const w of ax)mm(w+ar-10,s*(plan(w)-120)-110,110,w+ar+22,s*(plan(w)-120)+110,330,BK);
  if(!c.fin&&!c.open)for(let q=0;q<9;q++)mm(g2-60+q*14,s0*(rw-150)-9,Hr-40+q*24,g2-40+q*14,s0*(rw-150)+9,Hr-10+q*24,BK); // whip aerial
  // exhaust
  const ex=(y,r)=>v.fill((x,yy,z)=>{const q=Math.hypot(yy/U-y,z/U-245);return q<r?(q<r*.55?INK:CH):0},[h2-(e+45)*U,(y-r)*U,(245-r)*U,h2-(e-90)*U,(y+r)*U,(245+r)*U]);
  if(id==='a90'){ex(0,86)}else if(id==='c6')for(const y of[-190,-70,70,190])ex(y,56);else if(id==='bk'||id==='ap1'||(c.lhd&&id!=='ant10'&&id!=='viper')){ex(520,58);ex(-520,58)}else ex(430,64);
  return v}
