// Turns a course definition into a sampled centreline plus terrain fields. No DOM: also used by the headless tests.
export const STEP=8,G=8,ROUND=130;
const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,sm=t=>t*t*(3-2*t);
export const hash=(x,y,z=0)=>{let n=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(z|0,1274126177);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296};
export const NS=256; // tileable value-noise, 0..1
export function makeNoise(cell,seed){const n=NS/cell,o=new Float32Array(NS*NS);for(let y=0;y<NS;y++)for(let x=0;x<NS;x++){const fx=x/cell,fy=y/cell,X=fx|0,Y=fy|0,a=sm(fx-X),b=sm(fy-Y),h=(i,j)=>hash((X+i)%n,(Y+j)%n,seed);o[y*NS+x]=(h(0,0)*(1-a)+h(1,0)*a)*(1-b)+(h(0,1)*(1-a)+h(1,1)*a)*b}return o}
export const N64=makeNoise(64,1),N16=makeNoise(16,2),N8=makeNoise(8,3),N4=makeNoise(4,4),N32=makeNoise(32,5);
export const nz=(t,x,y)=>t[((y&255)<<8)|(x&255)];
export function spline(pts,loop,step,round=0){
  const n=pts.length,out=[],P=i=>loop?pts[(i+n)%n]:i<0?[2*pts[0][0]-pts[1][0],2*pts[0][1]-pts[1][1]]:i>=n?[2*pts[n-1][0]-pts[n-2][0],2*pts[n-1][1]-pts[n-2][1]]:pts[i];
  const raw=[];for(let i=0;i<(loop?n:n-1);i++){const p=[P(i-1),P(i),P(i+1),P(i+2)],k=[0];for(let j=1;j<4;j++)k[j]=k[j-1]+Math.sqrt(Math.hypot(p[j][0]-p[j-1][0],p[j][1]-p[j-1][1]));
    for(let u=0;u<48;u++){const t=k[1]+(k[2]-k[1])*u/48,L=(a,b,ta,tb)=>[0,1].map(c=>a[c]*(tb-t)/(tb-ta)+b[c]*(t-ta)/(tb-ta));
      const A=L(p[0],p[1],k[0],k[1]),B=L(p[1],p[2],k[1],k[2]),C=L(p[2],p[3],k[2],k[3]);raw.push(L(L(A,B,k[0],k[2]),L(B,C,k[1],k[3]),k[1],k[2]))}}
  raw.push(loop?raw[0]:pts[n-1]);
  if(round){ // ease every bend toward one steady radius
    const N=raw.length-(loop?1:0),e=[0];for(let i=1;i<raw.length;i++)e.push(e[i-1]+Math.hypot(raw[i][0]-raw[i-1][0],raw[i][1]-raw[i-1][1]));const L=e.at(-1),M=Math.round(L/12),u=[];for(let i=0,j=1;i<M;i++){const s=i*L/M;while(e[j]<s)j++;const t=(s-e[j-1])/(e[j]-e[j-1]||1);u.push([0,1].map(c=>raw[j-1][c]+(raw[j][c]-raw[j-1][c])*t))}
    if(!loop)u.push(raw[N-1].slice());const m=u.length;let a=u;for(let it=0;it<3;it++){const b=a.map(p=>p.slice());for(let i=0;i<m;i++){const R=Math.min(Math.round(round/12),loop?99:Math.min(i,m-1-i));let x=0,y=0;for(let k=-R;k<=R;k++){const p=a[((i+k)%m+m)%m];x+=p[0];y+=p[1]}b[i]=[x/(2*R+1),y/(2*R+1)]}a=b}
    raw.length=0;raw.push(...a);if(loop)raw.push(a[0])}
  let tot=0;for(let i=1;i<raw.length;i++)tot+=Math.hypot(raw[i][0]-raw[i-1][0],raw[i][1]-raw[i-1][1]);
  const m=Math.round(tot/step),d=tot/m;let acc=0,j=1,seg=Math.hypot(raw[1][0]-raw[0][0],raw[1][1]-raw[0][1]);
  for(let i=0;i<(loop?m:m+1);i++){const s=i*d;while(acc+seg<s&&j<raw.length-1){acc+=seg;j++;seg=Math.hypot(raw[j][0]-raw[j-1][0],raw[j][1]-raw[j-1][1])}
    const t=seg?cl((s-acc)/seg):0;out.push([raw[j-1][0]+(raw[j][0]-raw[j-1][0])*t,raw[j-1][1]+(raw[j][1]-raw[j-1][1])*t])}
  return{pts:out,d,len:tot}}
export function buildTrack(c){
  const sp=spline(c.pts,c.loop,STEP,c.round||ROUND),n=sp.pts.length,T={c,n,d:sp.d,len:sp.len,loop:!!c.loop,hw:c.hw,w:c.w,h:c.h};
  const F=()=>new Float32Array(n);Object.assign(T,{x:F(),y:F(),tx:F(),ty:F(),k:F(),e:F(),bl:F(),br:F(),wl:F(),wr:F(),vmax:F(),line:F()});
  const I=T.I=c.loop?i=>((i%n)+n)%n:i=>i<0?0:i>=n?n-1:i;
  sp.pts.forEach(([x,y],i)=>{T.x[i]=x;T.y[i]=y});
  for(let i=0;i<n;i++){const a=I(i-1),b=I(i+1),dx=T.x[b]-T.x[a],dy=T.y[b]-T.y[a],l=Math.hypot(dx,dy)||1;T.tx[i]=dx/l;T.ty[i]=dy/l}
  const blur=(a,r,it=1)=>{for(;it--;){const o=a.slice();for(let i=0;i<n;i++){let s=0;for(let j=-r;j<=r;j++)s+=o[I(i+j)];a[i]=s/(2*r+1)}}};
  for(let i=0;i<n;i++){const a=I(i-1),b=I(i+1);T.k[i]=(T.tx[a]*T.ty[b]-T.ty[a]*T.tx[b])/(b===a?1:(c.loop||(i&&i<n-1)?2:1)*sp.d)}blur(T.k,2,2);
  const A=c.rise;for(let i=0;i<n;i++){const t=i/n;T.e[i]=c.loop?A*(.5-.5*Math.cos(t*6.2832))+A*.12*Math.sin(t*25.13):c.climb?A*t:A*(1-t)}
  // terrain grid: nearest road sample, distance, height
  const gw=T.gw=Math.ceil(c.w/G)+1,gh=T.gh=Math.ceil(c.h/G)+1,ni=T.ni=new Int32Array(gw*gh).fill(-1),nd=T.nd=new Float32Array(gw*gh).fill(1e9);
  const put=(q,i)=>{if(i<0)return;const dx=(q%gw)*G-T.x[i],dy=((q/gw)|0)*G-T.y[i],d=dx*dx+dy*dy;if(d<nd[q]){nd[q]=d;ni[q]=i}};
  for(let i=0;i<n;i++){const X=Math.round(T.x[i]/G),Y=Math.round(T.y[i]/G);for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)if(X+a>=0&&Y+b>=0&&X+a<gw&&Y+b<gh)put((Y+b)*gw+X+a,i)}
  for(let pass=0;pass<2;pass++){for(let y=0;y<gh;y++){for(let x=0;x<gw;x++){const q=y*gw+x;if(x)put(q,ni[q-1]);if(y){put(q,ni[q-gw]);if(x)put(q,ni[q-gw-1]);if(x<gw-1)put(q,ni[q-gw+1])}}for(let x=gw-2;x>=0;x--)put(y*gw+x,ni[y*gw+x+1])}
    for(let y=gh-1;y>=0;y--){for(let x=gw-1;x>=0;x--){const q=y*gw+x;if(x<gw-1)put(q,ni[q+1]);if(y<gh-1){put(q,ni[q+gw]);if(x)put(q,ni[q+gw-1]);if(x<gw-1)put(q,ni[q+gw+1])}}for(let x=1;x<gw;x++)put(y*gw+x,ni[y*gw+x-1])}}
  for(let q=0;q<nd.length;q++)nd[q]=Math.sqrt(nd[q]);
  let H=new Float32Array(gw*gh);for(let q=0;q<H.length;q++)H[q]=T.e[ni[q]];
  const box=(r)=>{const o=new Float32Array(gw*gh);for(let y=0;y<gh;y++){let s=0;for(let x=-r;x<=r;x++)s+=H[y*gw+cl(x,0,gw-1)];for(let x=0;x<gw;x++){o[y*gw+x]=s/(2*r+1);s+=H[y*gw+Math.min(gw-1,x+r+1)]-H[y*gw+Math.max(0,x-r)]}}
    for(let x=0;x<gw;x++){let s=0;for(let y=-r;y<=r;y++)s+=o[cl(y,0,gh-1)*gw+x];for(let y=0;y<gh;y++){H[y*gw+x]=s/(2*r+1);s+=o[Math.min(gh-1,y+r+1)*gw+x]-o[Math.max(0,y-r)*gw+x]}}};box(9);box(7);
  for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const q=y*gw+x;H[q]+=((nz(N64,x,y)-.5)*150+(nz(N32,x+40,y+90)-.5)*80+(nz(N16,x,y+9)-.5)*24)}
  const hAt=(x,y)=>H[cl(Math.round(y/G),0,gh-1)*gw+cl(Math.round(x/G),0,gw-1)];
  for(let i=0;i<n;i++){const X=T.x[i],Y=T.y[i],nx=-T.ty[i],ny=T.tx[i],R=c.hw+60;T.br[i]=hAt(X+nx*R,Y+ny*R)-T.e[i];T.bl[i]=hAt(X-nx*R,Y-ny*R)-T.e[i]}
  blur(T.bl,9,2);blur(T.br,9,2);
  for(let q=0;q<H.length;q++){const t=sm(cl((nd[q]-c.hw-10)/110));H[q]=T.e[ni[q]]*(1-t)+H[q]*t}
  T.H=H;
  // water
  const riv=c.river&&spline(c.river.pts,0,6).pts;T.wd=new Float32Array(gw*gh).fill(999);
  for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const q=y*gw+x,X=x*G,Y=y*G;const L=c.lake;if(L){const r=Math.hypot((X-L.x)/L.rx,(Y-L.y)/L.ry);if(r<1.6){let d=(r-1)*Math.min(L.rx,L.ry)+(nz(N16,x,y)-.5)*70;d=Math.max(d,(c.hw+44)-nd[q]);T.wd[q]=d}}}
  if(riv)for(const[X,Y]of riv){const gx=Math.round(X/G),gy=Math.round(Y/G);for(let b=-10;b<=10;b++)for(let a=-10;a<=10;a++){const x=gx+a,y=gy+b;if(x<0||y<0||x>=gw||y>=gh)continue;const q=y*gw+x,d=Math.hypot(x*G-X,y*G-Y)-c.river.w/2+(nz(N8,x,y)-.5)*16;if(d<T.wd[q])T.wd[q]=d}}
  const wAt=(x,y)=>T.wd[cl(Math.round(y/G),0,gh-1)*gw+cl(Math.round(x/G),0,gw-1)];T.wAt=wAt;
  T.dist=(x,y)=>x<0||y<0||x>=c.w||y>=c.h?999:nd[Math.round(y/G)*gw+Math.round(x/G)];
  // which edges get a retaining wall (value = wall height) and which a guardrail (0)
  T.bridge=new Uint8Array(n);if(riv)for(let i=0;i<n;i++)for(let j=-3;j<=3;j++)if(wAt(T.x[i],T.y[i])<14)T.bridge[I(i+j)]=1;
  for(const[b,w]of[[T.bl,T.wl],[T.br,T.wr]]){const on=new Uint8Array(n);for(let i=0;i<n;i++)on[i]=b[i]>16&&!T.bridge[i]?1:0;
    for(let i=0;i<n;){let j=i;while(j<n&&on[j]===on[i])j++;if(on[i]&&j-i<16)on.fill(0,i,j);i=j}
    for(let i=0;i<n;i++)w[i]=on[i]?cl(b[i]*.75,16,52):0;const o=w.slice();for(let i=0;i<n;i++){let m=0;for(let q=-5;q<=5;q++)m+=o[I(i+q)];w[i]=o[i]?Math.min(o[i],m/11*1.1):0}}
  // start / finish
  T.s0=c.loop?Math.round(260/sp.d):Math.round(420/sp.d);T.s1=c.loop?0:n-1-Math.round(300/sp.d);T.raceLen=c.loop?n:T.s1-T.s0;
  // AI line + speed profile (relative units; scaled per car)
  for(let i=0;i<n;i++)T.line[i]=cl(T.k[I(i+6)]*170,-1,1)*c.hw*.52;blur(T.line,12,3);
  for(let i=0;i<n;i++){const k=Math.max(Math.abs(T.k[i]),1e-4);T.vmax[i]=Math.sqrt(430/k)}
  const g=c.loop?2:1;for(let r=0;r<g;r++)for(let i=n-1;i>=0;i--){const j=I(i+1);T.vmax[i]=Math.min(T.vmax[i],Math.sqrt(T.vmax[j]**2+2*300*sp.d))}
  return T}
// project a point near sample `hint` on to the centreline -> {i, t, d (signed lateral, + = right)}
export function locate(T,x,y,hint){let b=hint,bd=1e9;for(let j=-8;j<=8;j++){const i=T.I(hint+j),d=(x-T.x[i])**2+(y-T.y[i])**2;if(d<bd){bd=d;b=i}}
  return b}
export const lateral=(T,x,y,i)=>(x-T.x[i])*-T.ty[i]+(y-T.y[i])*T.tx[i];
