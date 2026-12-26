// Turns a course's points into an evenly spaced centreline. Used by the game and by the server.
export const STEP=8,ROUND=130;
const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v;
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
