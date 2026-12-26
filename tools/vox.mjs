// Tiny voxel sculptor + raymarcher. Models are functions (x,y,z)->material; renders use an
// oblique top-down projection (screen = x, y - K*z) with one fixed world light, so every sprite agrees.
export const K=0.62;
const LN=(v)=>{const l=Math.hypot(...v);return v.map(a=>a/l)};
export const L=LN([-0.62,-0.42,0.78]);
const HV=LN([L[0],L[1]+K/Math.hypot(1,K),L[2]+1/Math.hypot(1,K)]);
export const mats=[null];
export const M=(rgb,o={})=>{mats.push({c:typeof rgb==='string'?[1,3,5].map(i=>parseInt(rgb.slice(i,i+2),16)):rgb,spec:0,shin:20,emit:0,paint:0,mul:1,...o});return mats.length-1};
// deterministic noise
export const hash=(x,y,z=0)=>{let n=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(z|0,2147483647-1e6|0);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296};
const sm=t=>t*t*(3-2*t);
export const noise=(x,y,z=0)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),a=sm(x-X),b=sm(y-Y),c=sm(z-Z);let r=0;
  for(let i=0;i<8;i++){const p=i&1,q=i>>1&1,s=i>>2;r+=hash(X+p,Y+q,Z+s)*(p?a:1-a)*(q?b:1-b)*(s?c:1-c)}return r};
export class Vox{
  constructor(w,d,h,res=2){this.w=w;this.d=d;this.h=h;this.r=res;this.nx=Math.ceil(w*res);this.ny=Math.ceil(d*res);this.nz=Math.ceil(h*res);
    this.g=new Uint8Array(this.nx*this.ny*this.nz);this.nc=null}
  fill(f,bb){const{r,nx,ny,nz,w,d}=this;const[x0,y0,z0,x1,y1,z1]=bb||[-w/2,-d/2,0,w/2,d/2,this.h];
    const c=(v,m)=>Math.max(0,Math.min(m,v));
    for(let k=c(Math.floor(z0*r),nz);k<c(Math.ceil(z1*r),nz);k++)for(let j=c(Math.floor((y0+d/2)*r),ny);j<c(Math.ceil((y1+d/2)*r),ny);j++)for(let i=c(Math.floor((x0+w/2)*r),nx);i<c(Math.ceil((x1+w/2)*r),nx);i++){
      const m=f((i+.5)/r-w/2,(j+.5)/r-d/2,(k+.5)/r);if(m>0)this.g[(k*ny+j)*nx+i]=m;else if(m<0)this.g[(k*ny+j)*nx+i]=0}return this}
  box(x0,y0,z0,x1,y1,z1,m){return this.fill(typeof m==='function'?m:()=>m,[x0,y0,z0,x1,y1,z1])}
  cyl(x,y,z0,z1,r0,m,r1=r0){return this.fill((a,b,c)=>{const r=r0+(r1-r0)*(c-z0)/(z1-z0);return(a-x)**2+(b-y)**2<=r*r?(typeof m==='function'?m(a,b,c):m):0},[x-Math.max(r0,r1)-1,y-Math.max(r0,r1)-1,z0,x+Math.max(r0,r1)+1,y+Math.max(r0,r1)+1,z1])}
  ball(x,y,z,rx,ry,rz,m){return this.fill((a,b,c)=>((a-x)/rx)**2+((b-y)/ry)**2+((c-z)/rz)**2<=1?(typeof m==='function'?m(a,b,c):m):0,[x-rx,y-ry,z-rz,x+rx,y+ry,z+rz])}
  // lay a crust on every upward-facing surface
  crust(m,t=1.4,p=.92,skip=0){const{nx,ny,nz,g,r}=this;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let open=99;for(let k=nz-1;k>=0;k--){const q=(k*ny+j)*nx+i;
      if(g[q]){if(open>5*r&&noise(i/r/3,j/r/3,k/r/3)*.55+hash(i,j,k)*.45<p&&g[q]!==skip){for(let a=0;a<t*r&&k-a>=0;a++){const u=((k-a)*ny+j)*nx+i;if(g[u])g[u]=m}}open=0}else open++}}return this}
  at(i,j,k){return i<0||j<0||k<0||i>=this.nx||j>=this.ny||k>=this.nz?0:this.g[(k*this.ny+j)*this.nx+i]}
  normal(i,j,k,R){const q=((k*this.ny+j)*this.nx+i)*4;this.nc??=new Float32Array(this.g.length*4);const c=this.nc;
    if(c[q+3])return q;if(this.nf){const n=this.nf((i+.5)/this.r-this.w/2,(j+.5)/this.r-this.d/2,(k+.5)/this.r);if(n){c[q]=n[0];c[q+1]=n[1];c[q+2]=n[2];c[q+3]=.5;return q}}let x=0,y=0,z=0,n=0;
    for(let c1=-R;c1<=R;c1++)for(let b=-R;b<=R;b++)for(let a=-R;a<=R;a++)if(this.at(i+a,j+b,k+c1)||k+c1<0){x-=a;y-=b;z-=c1;n++}
    let l=Math.hypot(x,y,z)||1;
    // gently sloping panels: fit the slope over a wider patch so voxel steps don't show as ribs
    if(this.smooth&&z/l>.8&&!this.at(i,j,k+1)){const S=this.smooth,sl=(dx,dy)=>{let s=0,w=0;for(const t of[-1,1])for(let a=2;a<=S;a+=2){let u=null;const lim=1+(a>>2);for(let e=lim;e>=-lim;e--)if(this.at(i+dx*a*t,j+dy*a*t,k+e)){u=e===lim&&this.at(i+dx*a*t,j+dy*a*t,k+e+1)?null:e;break}if(u===null)break;s+=a*t*u;w+=a*a}return w?s/w:0};
      x=-sl(1,0);y=-sl(0,1);z=1;l=Math.hypot(x,y,1)}
    c[q]=x/l;c[q+1]=y/l;c[q+2]=z/l;c[q+3]=1-n/(2*R+1)**3+.01;return q}
  render(ang,W,H,ax,ay,{ss=3,shadow=.42,outline=.5,R=2,post=10,scale=1,sharp=0}={}){
    const out=new Uint8Array(W*H*4),{r,w,d}=this,ca=Math.cos(ang),sa=Math.sin(ang),dz=1/r;
    const mx=(wx,wy)=>ca*wx+sa*wy,my=(wx,wy)=>-sa*wx+ca*wy;
    const lx=mx(L[0],L[1]),ly=my(L[0],L[1]);
    const lit=(px,py,pz)=>{let s=1/r,t=s*2.2;for(let n=0;n<160;n++,t+=s){const z=pz+L[2]*t;if(z>=this.h)return 1;
      if(this.at(Math.floor((px+lx*t+w/2)*r),Math.floor((py+ly*t+d/2)*r),Math.floor(z*r)))return 0}return 1};
    const cls=new Uint8Array(W*H);
    for(let Y=0;Y<H;Y++)for(let X=0;X<W;X++){let cr=0,cg=0,cb=0,cn=0,pn=[0,0,0],pl=[0,0,0],sh=0;
      for(let v=0;v<ss;v++)for(let u=0;u<ss;u++){const sx=(X+(u+.5)/ss-ax)/scale,sy=(Y+(v+.5)/ss-ay)/scale;let hit=0;
        for(let k=this.nz-1;k>=0;k--){const z=(k+.5)*dz,wy=sy+K*z,px=mx(sx,wy),py=my(sx,wy);
          const i=Math.floor((px+w/2)*r),j=Math.floor((py+d/2)*r);const m=this.at(i,j,k);if(!m)continue;
          hit=1;const mt=mats[m],q=this.normal(i,j,k,R),N=this.nc;
          const nx=ca*N[q]-sa*N[q+1],ny=sa*N[q]+ca*N[q+1],nz=N[q+2],ao=Math.min(1,.62+N[q+3]*.75);
          const nl=Math.max(0,nx*L[0]+ny*L[1]+nz*L[2]);const s=nl>0?lit(px,py,z):0;
          let sha=(.40+.16*Math.max(0,nz)+.72*nl*(.18+.82*s))*ao*mt.mul;if(mt.emit)sha=mt.emit;
          const sp=mt.spec*Math.pow(Math.max(0,nx*HV[0]+ny*HV[1]+nz*HV[2]),mt.shin)*(.25+.75*s);
          if(mt.paint){pn[mt.paint]++;pl[mt.paint]+=Math.min(255,sha*122+sp*130)}
          else{cn++;const wm=sha>0.75?1:0;cr+=Math.min(255,mt.c[0]*sha*(wm?1.03:.94)+sp*255);cg+=Math.min(255,mt.c[1]*sha*(wm?1:.96)+sp*255);cb+=Math.min(255,mt.c[2]*sha*(wm?.96:1.1)+sp*255)}
          break}
        if(!hit&&shadow&&!lit(mx(sx,sy),my(sx,sy),0))sh++}
      const o=(Y*W+X)*4,tot=cn+pn[1]+pn[2],S=ss*ss;
      if(tot*2>=S){cls[Y*W+X]=1;out[o+3]=255;const p=pn[1]>=pn[2]?1:2,Q=(v)=>Math.max(0,Math.min(255,Math.round(v/post)*post));
        if(pn[p]>cn){const l=Math.max(1,Q(pl[p]/pn[p]));if(p===1){out[o]=l;out[o+2]=l}else{out[o+1]=l;out[o+2]=l}cls[Y*W+X]=1+p}
        else{out[o]=Q(cr/cn);out[o+1]=Math.max(1,Q(cg/cn));out[o+2]=Math.max(1,Q(cb/cn));if(!out[o])out[o]=1}}
      else if(sh*2>=S){out[o+3]=Math.round(255*shadow)}}
    if(sharp){const src=out.slice();for(let Y=1;Y<H-1;Y++)for(let X=1;X<W-1;X++){const q=Y*W+X,k=cls[q];if(!k)continue;for(let c=0;c<3;c++){let s=0,n=0;for(const d of[-1,1,-W,W])if(cls[q+d]===k){s+=src[(q+d)*4+c];n++}
      if(n&&src[q*4+c])out[q*4+c]=Math.max(1,Math.min(255,src[q*4+c]+(src[q*4+c]-s/n)*sharp))}}}
    if(outline)for(let Y=0;Y<H;Y++)for(let X=0;X<W;X++){if(!cls[Y*W+X])continue;const e=(a,b)=>a<0||b<0||a>=W||b>=H||!cls[b*W+a];
      if(e(X-1,Y)||e(X+1,Y)||e(X,Y-1)||e(X,Y+1)){const o=(Y*W+X)*4;for(let c=0;c<3;c++)if(out[o+c])out[o+c]=Math.max(1,out[o+c]*outline)}}
    return out}
  // Hand-drawn look: flat colour bands, one winning colour per pixel (no blending), black ink outline.
  // Paint is stored as a brightness step and tinted at runtime (js/assets.js).
  cel(ang,W,H,ax,ay,{ss=4,shadow=.42,scale=1,step=3.2,tilt=K,wide=1,squash=1,light=L,fine=1}={}){ // squash < 1: a lower camera, the ground seen flatter; fine: smaller steps along the line of sight
    const VL=Math.hypot(tilt,squash),HV=LN([light[0],light[1]+tilt/VL,light[2]+squash/VL]);
    const out=new Uint8Array(W*H*4),{r,w,d,nx:NX,ny:NY}=this,ca=Math.cos(ang),sa=Math.sin(ang),dz=1/r;
    if(!this.cm){this.cm=new Int16Array(NX*NY).fill(-1);for(let k=0;k<this.nz;k++)for(let q=0,o=k*NX*NY;q<NX*NY;q++)if(this.g[o+q])this.cm[q]=k}
    const cm=this.cm,lx=ca*light[0]+sa*light[1],ly=-sa*light[0]+ca*light[1],S=ss*ss;
    const lit=(px,py,pz)=>{const s=1.6/r;for(let n=0,t=.9;n<150;n++,t+=s){const z=pz+light[2]*t;if(z>=this.h)return 1;if(this.at(Math.floor((px+lx*t+w/2)*r),Math.floor(((py+ly*t)/wide+d/2)*r),Math.floor(z*r)))return 0}return 1};
    const PV=[34,62,92,122,166,222],BM=[.42,.62,.82,1,1.22,1.6],key=new Int32Array(W*H),dep=new Float32Array(W*H),cnt=new Map();
    for(let Y=0;Y<H;Y++)for(let X=0;X<W;X++){cnt.clear();let hits=0,sh=0,zs=0;
      for(let v=0;v<ss;v++)for(let u=0;u<ss;u++){const sx=(X+(u+.5)/ss-ax)/scale,sy=(Y+(v+.5)/ss-ay)/scale;let hit=0;
        for(let e=this.nz*fine-1;e>=0;e--){const k=e/fine|0,z=(e+.5)*dz/fine,wy=(sy+tilt*z)/squash,px=ca*sx+sa*wy,py=-sa*sx+ca*wy,i=Math.floor((px+w/2)*r),j=Math.floor((py/wide+d/2)*r);
          if(i<0||j<0||i>=NX||j>=NY||k>cm[j*NX+i])continue;const m=this.at(i,j,k);if(!m)continue;hit=1;hits++;zs+=z;const mt=mats[m];let b=3;
          if(!mt.flat){const q=this.normal(i,j,k,3),N=this.nc,Ny=N[q+1]/wide,nn=1/Math.hypot(N[q],Ny,N[q+2]),nx=(ca*N[q]-sa*Ny)*nn,ny=(sa*N[q]+ca*Ny)*nn,nz=N[q+2]*nn,nl=nx*light[0]+ny*light[1]+nz*light[2];
            let a=.52+.48*nl+.17*Math.max(0,ny);const on=nl>.16?lit(px,py,z):1;if(!on)a-=.24;b=on&&mt.paint&&nx*HV[0]+ny*HV[1]+nz*HV[2]>.9965?5:a>.952&&on?4:a>.79?3:a>.6?2:a>.4?1:0}
          const c=m*8+b;cnt.set(c,(cnt.get(c)||0)+(mt.w||1));break}
        if(!hit&&shadow&&!lit(ca*sx+sa*sy,-sa*sx+ca*sy,0))sh++}
      const q=Y*W+X;if(hits*2>=S){let best=0,bc=0;for(const[c,n]of cnt)if(n>bc){bc=n;best=c}key[q]=best;dep[q]=zs/hits}else if(sh*2>=S)out[q*4+3]=Math.round(255*shadow)}
    // tidy lone pixels the way a pixel artist would
    const src=key.slice();for(let Y=1;Y<H-1;Y++)for(let X=1;X<W-1;X++){const q=Y*W+X,a=src[q];if(!a||mats[a>>3].keep)continue;const n=[src[q-1],src[q+1],src[q-W],src[q+W]];if(n.includes(a))continue;for(const c of n)if(c&&n.filter(e=>e===c).length>=3){key[q]=c;break}}
    for(let Y=0;Y<H;Y++)for(let X=0;X<W;X++){const q=Y*W+X,c=key[q],o=q*4;if(!c)continue;out[o+3]=255;const nb=[X?q-1:-1,X<W-1?q+1:-1,Y?q-W:-1,Y<H-1?q+W:-1];let ink=0;
      for(const e of nb)if(e<0||!key[e]||dep[e]-dep[q]>step)ink=1;
      if(ink){out[o]=16;out[o+1]=13;out[o+2]=20;continue}
      const mt=mats[c>>3],b=c&7;if(mt.paint){const l=mt.line?mt.line:PV[Math.max(0,Math.min(5,b+(mt.up||0)))];if(mt.paint===1){out[o]=l;out[o+2]=l}else{out[o+1]=l;out[o+2]=l}}
      else{const f=mt.flat?1:BM[b];for(let e=0;e<3;e++)out[o+e]=Math.max(1,Math.min(255,mt.c[e]*f*(f<1&&e===2?1.08:1)))}}
    return out}
}
export function blit(dst,DW,src,W,H,x,y){for(let j=0;j<H;j++)dst.set(src.subarray(j*W*4,(j+1)*W*4),((y+j)*DW+x)*4)}
