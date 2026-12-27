// Paints a course into 512px blocks, one pixel at a time, then bakes scenery sprites on top.
import {GRID} from './const.js';
import {G,N64,N32,N16,N8,N4,nz,hash,locate,lateral} from './track.js';
import {ATLAS} from './atlas.js';import {GLYPHS} from './glyphs.js';import {mk} from './canvas.js';
export const CS=512;
const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>v/16-.47);
const LX=-.83,LY=-.56;
export const RAIL=14; // rail/wall distance past the asphalt edge
function glyphs(text){ // road lettering mask, read in the direction of travel
  const n=text.length,m=new Uint8Array(16*16*n);[...text].forEach((ch,i)=>{const rows=GLYPHS[ch][1];for(let y=0;y<16;y++)for(let x=0;x<16;x++)m[(i*16+y)*16+x]=rows[y+1]>>(x+1)&1});return{m,h:16*n}}
export function makeWorld(T,atlas,masks){
  const c=T.c,W={T,c,cols:Math.ceil(c.w/CS),rows:Math.ceil(c.h/CS),chunks:[],lights:[],fans:[],spots:[],sprites:[],props:[]},th=c.theme,hw=c.hw;
  const ramps={g:th.ground.map(hex),a:th.alt.map(hex),r:th.rock.map(hex)},specks=th.specks.map(hex);
  const nor=i=>[-T.ty[i],T.tx[i]];
  // ---- placement ----
  const props=W.props,occ=[];const free=(x,y,r)=>occ.every(o=>(o[0]-x)**2+(o[1]-y)**2>(o[2]+r)**2);
  const clear=(x,y,r)=>T.dist(x,y)>hw+RAIL+4+r&&T.wAt(x,y)>r*.6&&x>r&&y>r&&x<c.w-r&&y<c.h-r;
  const put=(id,x,y,r=10)=>{props.push({id,x:Math.round(x),y:Math.round(y)});occ.push([x,y,r])};
  const light=(x,y,r,col,a=.9)=>W.lights.push({x,y,r,col,a});
  const at=(i,side,off)=>{const j=T.I(i),[nx,ny]=nor(j);return[T.x[j]+nx*side*off,T.y[j]+ny*side*off]};
  W.pads=[];
  for(const[f,side]of c.shops||[]){let best=null;const base=T.loop?f*T.n:T.s0+f*T.raceLen;for(let o=-40;o<=40&&!best;o+=4)for(const s of[side,-side]){const[x,y]=at(base+o|0,s,hw+88);if(!best&&clear(x,y,48)&&clear(x,y-30,20)&&free(x,y,70))best=[x,y,s,base+o|0]}
    if(!best)continue;const[x,y]=best;W.pads.push({x,y,r:92});const kind=(f*100|0)%2;put(c.theme===undefined||kind?'house':'shop',x,y-14,52);light(x,y+10,110,'255,214,140');
    if(clear(x+58,y+4,8))put('vend',x+58,y+4,12),light(x+58,y+12,52,'220,240,255');if(clear(x-62,y+12,10))put('kei'+(props.length%3),x-62,y+14,18);if(clear(x+20,y+40,4))put('nob1',x+24,y+34,5);if(clear(x-20,y+40,4))put('nob2',x-24,y+34,5)}
  // spectators are drawn live, so they can cheer
  const person=(x,y,k)=>{W.fans.push({x:Math.round(x),y:Math.round(y),id:'fan'+(1+(hash(k,7,5)*4|0)),k});occ.push([x,y,5])};
  // corner furniture
  const step=T.d;let lastC=-99;
  for(let i=T.loop?0:12;i<T.n-(T.loop?0:12);i++){const k=T.k[i];const j0=T.I(i-1),j1=T.I(i+1);
    if(Math.abs(k)>1/230&&Math.abs(k)>=Math.abs(T.k[j0])&&Math.abs(k)>=Math.abs(T.k[j1])&&i-lastC>34){lastC=i;const out=k>0?-1:1,tight=Math.abs(k)>1/165;
      for(const o of[-14,-7,0,7,14]){const[x,y]=at(i+o,out,hw+RAIL+14);if(T.dist(x,y)>hw+RAIL+9&&T.wAt(x,y)>4&&free(x,y,8)&&!wallAt(i+o,out))put(c.circuit?'tyres':k>0?'chev':'chevL',x,y,9)}
      if(tight){const[x,y]=at(i,out,hw+RAIL+46);if(!c.circuit&&clear(x,y,6)&&free(x,y,6))put('mirror',x,y,6);
        for(let q=0;q<9;q++){const[a,b]=at(i-22+q*5+(hash(i,q)*3|0),out,hw+RAIL+26+hash(q,i)*34);if(clear(a,b,4)&&free(a,b,5)&&hash(i,q,3)<.75)person(a,b,i*9+q)}
        const[tx,ty]=at(i,-out,hw+RAIL+18);if(clear(tx,ty,-2)&&free(tx,ty,10))put('tyres',tx,ty,10)}
      if(!c.circuit)for(const s of[out,-out]){const[x,y]=at(i-46,s,hw+RAIL+22);if(clear(x,y,2)&&free(x,y,8)){put(hash(i,2)>.45?'warn':'board',x,y,12);break}}}}
  function wallAt(i,s){return(s>0?T.wr:T.wl)[T.I(i)]>0}
  for(let i=20,f=1;i<T.n;i+=c.lamps?46:95){f=-f;for(const s of[f,-f]){const[x,y]=at(i,s,hw+RAIL+12);if(T.dist(x,y)>hw+RAIL+6&&T.wAt(x,y)>8&&free(x,y,6)){const lamp=c.lamps||i%3===0;put(lamp?'lamp':'pole',x,y,6);if(lamp)light(x+16,y+6,c.lamps?105:80,'255,196,110',c.lamps?.95:.6);break}}}
  // little groups all along the road, on whichever side has room
  for(let i=T.s0+20,g=0;i<(T.loop?T.n+T.s0-20:T.s1+20);i+=52,g++){const s0=T.k[T.I(i)]>0?-1:1;for(const s of[s0,-s0]){if(wallAt(i,s))continue;let n=0;for(let q=0;q<6&&n<4;q++){const[x,y]=at(i-6+q*2.4+hash(g,q)*1.5|0,s,hw+RAIL+20+hash(q,g,2)*20);if(clear(x,y,2)&&free(x,y,6)){person(x,y,g*31+q);n++}}if(n){const[x,y]=at(i,s,hw+RAIL+26);if(c.night||c.lamps)light(x,y,48,'255,214,150',.8);break}}}
  // hecklers: one spectator at every real corner, on the inside where there is room, as the car stays close to that side all the way round. (nx,ny) points away from the road.
  for(let i=T.s0+24,last=-99;i<(T.loop?T.n+T.s0-24:T.s1-10);i++){const k=T.k[T.I(i)],a=Math.abs(k);if(a<1/480||a<Math.abs(T.k[T.I(i-1)])||a<Math.abs(T.k[T.I(i+1)])||i-last<44)continue;const out=k>0?-1:1;let f=null;
    for(const s of[-out,out]){for(const o of[0,-4,4,-9,9,-14,14]){for(const r of[24,34,46]){const[x,y]=at(i+o,s,hw+RAIL+r);if(clear(x,y,2)&&free(x,y,5)&&(!wallAt(i+o,s)||r>40)){person(x,y,i*7+r);const[nx,ny]=nor(T.I(i+o));f={i:T.I(i),x:Math.round(x),y:Math.round(y),nx:nx*s,ny:ny*s};break}}if(f)break}if(f)break}
    if(f){W.spots.push(f);last=i;if(c.night||c.lamps)light(f.x,f.y,48,'255,214,150',.8)}}
  let nsh=c.circuit?3:0;for(let q=0;q<900&&nsh<3;q++){const x=hash(q,7)*c.w,y=hash(q,8)*c.h,d=T.dist(x,y);if(d>hw+95&&d<hw+210&&clear(x,y,46)&&clear(x,y+58,30)&&clear(x,y-40,10)&&free(x,y,64)){nsh++;put('shrine',x,y,40);put('torii',x,y+58,30);put('lantern',x-26,y+34,6);put('lantern',x+26,y+34,6);put('jizo',x-40,y+30,6);W.pads.push({x,y:y+26,r:50,stone:1});light(x,y+20,90,'255,190,110');light(x-26,y+34,34,'255,210,130');light(x+26,y+34,34,'255,210,130')}}
  // circuit: more crowd along the wall and round the fast corners, cones at the paddock
  if(c.circuit){for(let i=0,g=0;i<T.n;i+=7,g++)for(const s of[-1,1])if(wallAt(i,s)||Math.abs(T.k[i])>1/900&&s*T.k[i]<0)for(let q=0;q<3;q++){const[x,y]=at(i+q*2,s,hw+RAIL+(wallAt(i,s)?40:24)+hash(g,q,s+3)*26);if(hash(q,g,s+7)<.72&&clear(x,y,2)&&free(x,y,5))person(x,y,g*13+q)}
    for(const p of W.pads.slice())for(let q=0;q<6;q++){const x=p.x-70+q*28,y=p.y+58;if(clear(x,y,4)&&free(x,y,4))put('cone',x,y,4)}}
  // forest
  const pick=(a,h)=>a[Math.min(a.length-1,h*a.length|0)],S=27,big=[];
  for(let gy=1;gy<c.h/S+1;gy++)for(let gx=0;gx<c.w/S;gx++){const h1=hash(gx,gy,11),x=(gx+.1+h1*.8)*S,y=(gy+.1+hash(gx,gy,12)*.8)*S,h=hash(gx,gy,13);const d=T.dist(x,y),dens=nz(N16,x/14|0,y/14|0)*.7+nz(N8,x/9|0,y/9|0)*.4;
    const tree=dens>1-c.density&&d>hw+38&&T.dist(x,y-26)>hw+34&&T.dist(x,Math.max(0,y-46))>hw+18&&T.wAt(x,y)>12&&T.wAt(x,y-20)>-4;
    if(tree&&free(x,y,13)){const m=nz(N32,x/12|0,y/12|0);props.push({id:pick(th===undefined?[]:c.trees,cl(h*.55+m*.45)),x:x|0,y:y|0})}
    else if(d>hw+RAIL+16&&T.wAt(x,y)>6&&h<.3&&free(x,y,8))props.push({id:h<.07?pick(c.rocks,h1):pick(c.bushes,h1),x:x|0,y:y|0})}
  props.sort((a,b)=>a.y-b.y);W.fans.sort((a,b)=>a.y-b.y);
  // ---- per pixel ----
  const texts=[];const kan=['減速','急カーブ','徐行'];let li=-200;for(let i=0;i<T.n-60;i++)if(!c.circuit&&i-li>150&&Math.abs(T.k[i])<1/900&&Math.abs(T.k[T.I(i+30)])<1/500&&Math.abs(T.k[T.I(i+62)])>1/260){texts.push({i,g:masks?masks[texts.length]:glyphs(kan[texts.length%3])});li=i}
  const textAt=new Map();for(const t of texts)for(let j=0;j<Math.ceil(t.g.h*2.4/step)+1;j++)textAt.set(T.I(t.i+j),{t,j});
  const field=(F,x,y)=>{const fx=x/G,fy=y/G,X=fx|0,Y=fy|0,a=fx-X,b=fy-Y,q=Y*T.gw+X;return(F[q]*(1-a)+F[q+1]*a)*(1-b)+(F[q+T.gw]*(1-a)+F[q+T.gw+1]*a)*b};
  const snow=c.snow,wet=c.wet,ct=c.circuit,[r0,g0,b0]=th.road;
  function pixels(cx,cy){
    const D=new Uint8ClampedArray(CS*CS*4),ox=cx*CS,oy=cy*CS;
    for(let py=0;py<CS;py++)for(let px=0;px<CS;px++){const x=ox+px,y=oy+py,o=(py*CS+px)*4;D[o+3]=255;if(x>=c.w-G||y>=c.h-G)continue;
      const q=(y/G|0)*T.gw+(x/G|0),dith=BAY[(y&3)*4+(x&3)],h1=hash(x,y);let d0=T.nd[q],R,Gc,B;
      let i=T.ni[q],s=0,d=d0,a=d0,side=1;const near=d0<hw+110;
      if(near){for(let it=0;it<3;it++){const t=(x-T.x[i])*T.tx[i]+(y-T.y[i])*T.ty[i],m=Math.round(t/step*.9);if(!m)break;i=T.I(i+m)}
        d=lateral(T,x,y,i);const t=(x-T.x[i])*T.tx[i]+(y-T.y[i])*T.ty[i];s=i*step+t;a=Math.abs(d);side=d>0?1:-1}
      const wh=near?(side>0?T.wr:T.wl)[i]:0,nxs=-T.ty[i]*side,nys=T.tx[i]*side; // outward normal
      const fine=nz(N4,x,y),mid=nz(N8,x>>1,y>>1),wide=nz(N32,x>>2,y>>2);
      if(near&&a<hw){ // ---- asphalt
        let v=(nz(N16,x>>1,y>>1)-.5)*10+(fine-.5)*7+(h1>.93?9:h1<.06?-9:0);const lane=Math.abs(a-hw*.46),k=Math.abs(T.k[i]);
        v-=9*Math.max(0,1-Math.abs(lane-15)/9);const cell=hash(Math.floor(s/90),side,3);
        if(ct)v-=13*Math.max(0,1-Math.abs(d-T.line[i]*1.1)/(hw*.5))*(.5+nz(N16,x>>1,y>>1)*.7);else if(cell<.2&&a>8&&a<hw-12){const ps=s%90;if(ps>8&&ps<78){v-=10;if(ps<10||ps>76||a<10||a>hw-14)v-=14}}
        const cr=Math.abs(nz(N32,x,y)-.5)+Math.abs(nz(N16,x+90,y+31)-.5)*.35;if(cr<.012&&mid>.5)v-=26;
        R=r0+v;Gc=g0+v;B=b0+v;
        if(!snow&&!ct&&k>1/150&&a<hw-9){R+=26;Gc+=4;B-=2} // red anti-skid paving in the tightest bends
        const worn=fine*.5+mid*.5+h1*.25;let ln=0;
        if(a>hw-8&&a<hw-4&&worn>.36)ln=1;
        if(ct){if(a>hw-13&&k>1/420&&(k>1/230||side*T.k[i]>0))ln=(s%34)<17?3:1}else if(a<1.8){if(k>1/420){if(worn>.34)ln=2}else if((s%56)<30&&worn>.34)ln=1}
        if(!ct&&k>1/200&&a>hw-22&&a<hw-12&&(s%16)<5&&worn>.45)ln=1;
        const tx=textAt.get(i);if(tx&&d<-6){const u=Math.floor((d+hw*.5+16)/2),vv=tx.t.g.h-1-Math.floor((s-tx.t.i*step)/2.4);if(u>=0&&u<16&&vv>=0&&vv<tx.t.g.h&&tx.t.g.m[vv*16+u]&&worn>.33)ln=1}
        if(T.bridge[i]){R+=12;Gc+=10;B+=8;if((s%40)<1.6){R-=30;Gc-=30;B-=30}}
        if(ln===1){R=214;Gc=212;B=204}else if(ln===2){R=238;Gc=164;B=44}else if(ln===3){R=206+v;Gc=46;B=40}
        const gs=T.s0,ds=(i-gs)*step+((x-T.x[i])*T.tx[i]+(y-T.y[i])*T.ty[i]);if(a<hw-8){const fl=T.loop?ds:(i-T.s1)*step;if(ds>=0&&ds<18||(!T.loop&&fl>=0&&fl<20)){const w=(Math.floor((T.loop||ds<30?ds:fl)/6)+Math.floor((d+300)/6))&1;R=Gc=B=w?232:34}
          if(ds<0&&ds>-GRID*6){const row=Math.floor(-ds/GRID),u=-ds%GRID,lx=row&1?1:-1;if(u>8&&u<11&&d*lx>14&&d*lx<hw-16||(u>8&&u<22&&(Math.abs(d*lx-14)<1.5||Math.abs(d*lx-hw+16)<1.5)))R=Gc=B=216}}
        if(snow){const tr=Math.abs(lane-15),sn=(fine+mid)*.5+(tr<11?-.34:.02)+(a>hw-16?.3:0)+(a<8?.16:0);if(sn>.42){const w=sn>.6?0:-16;R=196+w+v*.8;Gc=210+w+v*.8;B=232+w*.6+v*.5}}
        if(wet){const pd=nz(N16,x+50,y>>1)*.6+mid*.4;if(pd>.62&&ln!==1){const g=pd>.68?1:.5;R=R*.62+14*g;Gc=Gc*.66+22*g;B=B*.75+44*g;if(((y+(x>>3))&7)===0&&h1>.4){R+=16;Gc+=22;B+=30}}}
        const lit=(hash(x>>1,y>>1,9)+fine*.6);if(!snow&&!wet&&a>hw-26&&lit>1.5-(a-hw+26)*.006){const p=specks[(hash(x>>1,y>>1,4)*4)|0];R=p[0]*.9;Gc=p[1]*.9;B=p[2]*.9}
        if(wh){const sh=-(nxs*LX+nys*LY)*-1;const sw=wh*.62*Math.max(0,sh);if(a>hw+RAIL-sw){R*=.66;Gc*=.68;B*=.78}}
      }else{
        const wd=field(T.wd,x,y);
        const wallW=wh?wh*(.36+.5*Math.max(0,-nys))+3:0,wa=a-hw-RAIL;
        if(near&&wa<0&&!T.bridge[i]){ // shoulder + gutter
          const g=wa+RAIL;let v=(fine-.5)*14+(h1>.9?8:0);if(wh){if(g>4&&g<10){v-=44+(g<6?16:0)}else if((s%24)<1.4)v-=22;R=138+v;Gc=138+v;B=134+v}
          else{const p=ramps.a[cl(1.6+(mid-.4)*4+dith,0,5)|0];const e=g<3?1:0;R=e?118+v:p[0];Gc=e?116+v:p[1];B=e?112+v:p[2]}
          if(snow&&(fine+mid)*.5>.32){R=204+v;Gc=216+v;B=236+v}
          const sh=nxs*LX+nys*LY;if(wh&&wh*.62*Math.max(0,sh)>-wa){R*=.66;Gc*=.68;B*=.78}
          else if(!wh&&sh>0){const ds=-wa-6*sh;if(ds>-1.5&&ds<2.5){R*=.62;Gc*=.64;B*=.74}}
        }else if(near&&wh&&wa<wallW){ // retaining wall face
          const f=1-wa/wallW;let v=(.86-.26*(nxs*LX+nys*LY))*(1.06-.24*f);const u=s,w=wa/wallW*wh;
          if(c.wall==='concrete'){const slab=Math.floor(u/64),e=u%64;R=Gc=172+(fine-.5)*22;B=164+(fine-.5)*18;if(e<1.6)v*=.6;else if(w>wh-8&&w<wh-3){const q=slab%3;R=q?q>1?36:226:206;Gc=q?q>1?84:222:44;B=q?q>1?170:214:42}if(w<11&&nz(N16,x,y*2)>.52){R*=.62;Gc*=.62;B*=.64}} // black where the bumpers have been
          else if(c.wall==='lattice'){const fr=(u%20)<3.4||(w%18)<3.4;if(fr){R=172;Gc=170;B=160;if((u%20)<1||(w%18)<1)v*=.82}else{const p=ramps.g[cl(1.4+fine*3+dith,0,5)|0];R=p[0];Gc=p[1];B=p[2];if((w%18)>14.6||(u%20)>18)v*=.6}}
          else{const row=Math.floor(w/7),off=row*7.3%14,bk=Math.floor((u+off)/13),j=(u+off)%13<1.3||w%7<1.3,t=hash(bk,row,7);const p=ramps.r[cl(1.8+t*2.6+(fine-.5)*2,0,5)|0];R=p[0];Gc=p[1];B=p[2];if(j)v*=.55;else if(w%7>5.6)v*=1.14;if(!snow&&mid+t*.3>.86){const m=ramps.g[2];R=m[0];Gc=m[1];B=m[2]}}
          if(wa>wallW-2.4){R=200;Gc=200;B=194;if(snow){R=240;Gc=246;B=255}}R*=v;Gc*=v;B*=v*1.03;
        }else{
          // hillside: slope-lit, terraced, dithered
          const h0=field(T.H,x,y),gx=(field(T.H,Math.min(x+G,c.w-G-1),y)-field(T.H,Math.max(0,x-G),y))/(2*G),gy=(field(T.H,x,Math.min(y+G,c.h-G-1))-field(T.H,x,Math.max(0,y-G)))/(2*G);
          const gr=Math.hypot(gx,gy);let v=2.7+(gx*LX+gy*LY)*-1.7*-1+(wide-.5)*2.4+(mid-.5)*1.7+(fine-.5)*1.4;v-=near&&!wh&&wa>0&&wa<16?1.1-(wa/16):0;
          const hh=h0+(mid-.5)*13+(wide-.5)*20,ST=36,fr=((hh%ST)+ST)%ST,face=fr/Math.max(gr,.12);let ramp=ramps.g;
          const patch=nz(N32,(x>>1)+77,(y>>1)+13)*.62+mid*.38;if(patch>.57)ramp=ramps.a;
          if(gr>.34&&face<(gy<0?13:gy>0&&gr>.5?6:4)+gr*3){ramp=ramps.r;v=1.2+(gy<0?1.7:.3)+(gx<0?0:.9)+(nz(N8,x*2,y>>1)-.5)*4;if(face<1.6)v-=1.8;if(((x+(fine*6|0))%9)===0)v-=1.2}
          else if(gr>.34&&ST-fr<gr*2.2)v+=1.3;
          let pad=null;for(const p of W.pads){const pd=Math.hypot(x-p.x,(y-p.y)*1.25)+(mid-.5)*14;if(pd<p.r){pad=p;break}}
          if(pad){ramp=pad.stone?ramps.r:ramps.a;v=3.3+(fine-.5)*1.6;if(pad.stone){const bx=((x>>4)+(y>>3)*.5|0);if((y&7)===0||((x+((y>>3)&1)*8)&15)===0)v-=1.8;v+=hash(bx,y>>3)*.8}}
          const p=ramp[cl(Math.round(v+dith*1.1),0,5)];R=p[0];Gc=p[1];B=p[2];
          if(!pad&&ramp!==ramps.r){if(h1>.965){const t=hash(x,y-1);R+=22;Gc+=24;B+=12}else if(hash(x,y-1)>.965){R*=.76;Gc*=.8;B*=.84}
            const sp=hash(x>>1,y>>1,21),cl2=nz(N16,x,y);if(sp>(c.flowers?.985:.972)-(cl2>.62?.05:0)&&((x&1)|(y&1))){const k=specks[(hash(x>>1,y>>1,22)*4)|0];R=k[0];Gc=k[1];B=k[2]}}
          if(near&&!wh&&wa>=0&&wa<4)R*=.8,Gc*=.82,B*=.86;
          if(near&&wh&&wa<wallW+5){R*=1.08;Gc*=1.08}
          if(wd<9){const ice=c.lake&&c.lake.ice,w=-wd+(fine-.5)*4;
            if(w<0){const k=ramps.a[w<-5?2:4];R=k[0];Gc=k[1];B=k[2]}
            else if(ice){const b=(w<14?20:0)+(mid-.5)*30+(Math.abs(nz(N32,x,y)-.5)<.012?34:0);R=132+b;Gc=168+b;B=212+b*.7}
            else{const dp=cl(w/70+(wide-.5)*.35+dith*.12),st=Math.floor(dp*5)/5;const nb=c.night?.5:1;R=(66-st*40)*nb;Gc=(148-st*72)*nb;B=(178-st*46)*nb;
              const rp=nz(N16,x+(y>>1),y*3);if(rp>.7){R+=34*nb;Gc+=40*nb;B+=38*nb}else if(rp<.26){R-=10;Gc-=14;B-=10}if(w<3||(w>7&&w<9&&mid>.45)){R=214*nb;Gc=236*nb;B=240*nb}}
            if(near&&T.bridge[i]&&wa>0&&wa<20&&nxs*LX+nys*LY<0){R*=.55;Gc*=.58;B*=.68}}}}
      D[o]=R;D[o+1]=Gc;D[o+2]=B}
    // ---- guardrails, stamped as raised pixels
    const px=(X,Y,r,g,b)=>{X-=ox;Y-=oy;if(X<0||Y<0||X>=CS||Y>=CS)return;const o=(Y*CS+X)*4;D[o]=r;D[o+1]=g;D[o+2]=b};
    for(let i=0;i<T.n-(T.loop?0:1);i++){if(T.x[i]<ox-120||T.x[i]>ox+CS+120||T.y[i]<oy-120||T.y[i]>oy+CS+120)continue;const j=T.I(i+1);
      for(const sd of[-1,1]){if((sd>0?T.wr:T.wl)[i])continue;const br=T.bridge[i],off=sd*(hw+RAIL);
        const X0=T.x[i]-T.ty[i]*off,Y0=T.y[i]+T.tx[i]*off,X1=T.x[j]-T.ty[j]*off,Y1=T.y[j]+T.tx[j]*off,m=Math.ceil(Math.max(Math.abs(X1-X0),Math.abs(Y1-Y0),1));
        if(i%4===0)for(let z=-1;z<7;z++)for(let a=0;a<2;a++)px(Math.round(X0)+a,Math.round(Y0)-z,...(br?[120,24,20]:[96,100,110]));
        for(let u=0;u<m;u++){const X=Math.round(X0+(X1-X0)*u/m),Y=Math.round(Y0+(Y1-Y0)*u/m);
          if(br){px(X,Y-8,250,120,84);px(X,Y-7,216,62,40);px(X,Y-6,160,34,26);px(X,Y-3,216,62,40);px(X,Y-2,120,24,20)}
          else{const rust=hash(X>>2,Y>>2)>.94;px(X,Y-7,250,252,250);px(X,Y-6,rust?176:222,rust?132:226,rust?100:226);px(X,Y-5,150,156,166);px(X,Y-4,206,210,212);px(X,Y-3,112,118,130);if(snow)px(X,Y-8,255,255,255)}}
        if(i%6===2){px(Math.round(X0),Math.round(Y0)-6,255,170,40);px(Math.round(X0)+1,Math.round(Y0)-6,255,120,20)}}}
    return D}
  // The ground is kept as plain numbers, not canvases: a course has about a hundred blocks, and phones (Firefox above all) lost or swapped them.
  function finish(cx,cy,D){const ox=cx*CS,oy=cy*CS,S=atlas.px,sw=atlas.w;
    for(const p of props){const a=ATLAS[p.id];if(!a)continue;const X=p.x-a[4]-ox,Y=p.y-a[5]-oy,x0=Math.max(0,-X),x1=Math.min(a[2],CS-X),y1=Math.min(a[3],CS-Y);
      for(let y=Math.max(0,-Y);y<y1;y++)for(let x=x0,s=((a[1]+y)*sw+a[0]+x0)*4,o=((Y+y)*CS+X+x0)*4;x<x1;x++,s+=4,o+=4){const k=S[s+3];if(!k)continue;if(k===255){D[o]=S[s];D[o+1]=S[s+1];D[o+2]=S[s+2]}else{const q=k/255;D[o]+=(S[s]-D[o])*q;D[o+1]+=(S[s+1]-D[o+1])*q;D[o+2]+=(S[s+2]-D[o+2])*q}}}
    return new Uint32Array(D.buffer)}
  // Course pixels are painted by a few background workers; if the browser won't allow them, this thread does the job.
  W.load=async(prog)=>{const n=W.cols*W.rows;let next=0,done=0;const put=(k,D)=>{W.chunks[k]=finish(k%W.cols,k/W.cols|0,D);prog?.(++done/n)},todo=[];
    const N=Math.min(4,Math.max(1,(navigator.hardwareConcurrency||2)-1)),crew=[];let own=false;
    const job=(id)=>new Promise(res=>{let w,cur=-1,timer;const quit=()=>{clearTimeout(timer);if(cur>=0)todo.push(cur);cur=-1;own=true;w?.terminate();res()};
      try{w=new Worker(new URL('./paint-worker.js',import.meta.url),{type:'module'})}catch{return quit()}
      const give=()=>{clearTimeout(timer);if(next>=n){cur=-1;w.terminate();return res()}cur=next++;w.postMessage(cur);timer=setTimeout(quit,20000)};
      w.onerror=e=>{e.preventDefault?.();quit()};w.onmessage=e=>{if(e.data.k>=0){cur=-1;put(e.data.k,e.data.D)}give()};timer=setTimeout(quit,20000);
      w.postMessage({course:c.id,masks:texts.map(t=>t.g)})});
    for(let q=0;q<N;q++)crew.push(job(q));await Promise.all(crew);
    if(own){while(next<n)todo.push(next++);let t=performance.now();for(const k of todo){put(k,pixels(k%W.cols,k/W.cols|0));if(performance.now()-t>30){await new Promise(r=>setTimeout(r));t=performance.now()}}}
    W.mini=minimap(T)};
  W.pixels=k=>pixels(k%W.cols,k/W.cols|0);
  // copy the part in view into one picture the size of the view
  const BACK=new Uint32Array(new Uint8Array([16,24,42,255]).buffer)[0],shots=new WeakMap();
  W.draw=(g,cx,cy,w,h)=>{let v=shots.get(g);if(!v||v.im.width!==w||v.im.height!==h){const im=new ImageData(w,h);shots.set(g,v={im,d:new Uint32Array(im.data.buffer)})}const d=v.d,X1=Math.min(cx+w,W.cols*CS),Y1=W.rows*CS;
    for(let y=0,o=0;y<h;y++,o+=w){const Y=cy+y;if(Y<0||Y>=Y1||cx<0||cx+w>X1)d.fill(BACK,o,o+w);if(Y<0||Y>=Y1)continue;const row=(Y>>9)*W.cols,q=(Y&511)<<9;
      for(let x=Math.max(0,cx);x<X1;){const n=Math.min(CS-(x&511),X1-x),k=W.chunks[row+(x>>9)];if(k)d.set(k.subarray(q+(x&511),q+(x&511)+n),o+x-cx);x+=n}}
    g.putImageData(v.im,0,0)};
  const RUB=snow?[96,108,140]:[14,14,20];
  W.skid=(x0,y0,x1,y1,a)=>{ // permanent rubber, hard pixels
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))/2)),b=1-a,[r,q,u]=RUB.map(v=>v*a+.5);for(let i=0;i<n;i++){const X=Math.round(x0+(x1-x0)*i/n),Y=Math.round(y0+(y1-y0)*i/n);
      for(let y=Math.max(0,Y-1);y<Y+2;y++)for(let x=Math.max(0,X-1);x<X+2;x++){const k=x<W.cols*CS&&W.chunks[(y>>9)*W.cols+(x>>9)];if(!k)continue;const o=(y&511)<<9|x&511,p=k[o];k[o]=0xff000000|((p>>16&255)*b+u)<<16|((p>>8&255)*b+q)<<8|(p&255)*b+r}}};
  return W}
export function minimap(T,S=72){const m=Math.max(T.w,T.h),k=(S-8)/m,c=mk(Math.ceil(T.w*k)+8,Math.ceil(T.h*k)+8),g=c.getContext('2d');
  const dot=(r,col)=>{g.fillStyle=col;for(let i=0;i<T.n;i++)g.fillRect(Math.round(T.x[i]*k+4-r/2),Math.round(T.y[i]*k+4-r/2),r,r)};const f=T.c.fine?1:0;dot(5-f,'#0c1020');dot(3-f*2,'#eef2ff');g.fillStyle='#ff4a3a';g.fillRect(Math.round(T.x[T.s0]*k+4)-2,Math.round(T.y[T.s0]*k+4)-3,3,6);
  return{cv:c,k,o:4}}
