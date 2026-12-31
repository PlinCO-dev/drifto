// Draws a car made by tools/sheetcar.py. The car is a set of panels made of triangles; each panel carries the drawing of the
// reference view it was traced from. Paint comes out as (level, 0, level), so the game can put any colour on it; on the bright strands of woven carbon as (level, 0, 255).
//   sheetcar IN OUT   (both written and read by tools/sheetcar.py)
#include <cstdio>
#include <cmath>
#include <vector>
#include <cstdint>
#include <algorithm>
using namespace std;typedef float F;
struct Tex{int32_t w,h;vector<F>d;}; // five numbers a dot: solid?, paint?, then shade of the paint or red, green, blue
struct Vert{F x,y,z,u,v,u2,v2,w,s,p,q,ry,rz,fz;}; // x along the car, y out, z up. s: light that falls there, 1 for full. p, q: place on the weave of a carbon panel (p under -9000: none). ry, rz, fz: how far off the rear and the front drawing have it, as the views of a sheet do not quite agree
struct Tri{int32_t a,b,c,t,t2,f;}; // t2: a second view, mixed in by w. f: 16 bare black carbon whatever the paint, 1 seen from both sides, 2 glass, 4 a plain colour (u,v,u2), 8 with 4: paint of one shade (u), 32 part of the wing: a line runs round it where it stands on the body
struct Cam{F p[12],d[4],e[4],s[8];}; // p: to the picture (x,y,w). d: nearness. e: where the eye is, or its direction (w=0). s: to the shadow on the ground
struct Hit{F n;F c[3];uint8_t k,t,g;}; // k: 0 nothing 1 colour 2 paint 3 the dark inside. t: strand of the weave, 0 none 1 dark 2 bright
template<class T>void get(FILE*f,vector<T>&v){if(v.size()&&fread(v.data(),sizeof(T),v.size(),f)!=v.size()){fprintf(stderr,"short file\n");exit(1);}}
int main(int n,char**a){FILE*f=n>2?fopen(a[1],"rb"):0;int32_t h[8];if(!f||fread(h,4,8,f)!=8)return 1;
  const int NV=h[0],NT=h[1],NX=h[2],NC=h[3],W=h[4],H=h[5],ss=h[6],SW=W*ss,SH=H*ss;F o[4];if(fread(o,4,4,f)!=4)return 1;const bool bare=h[7]<0;const F TOW=h[7]?fabsf(h[7]/100.f):2.f,CA[3]={bare?27.f:36.f,bare?28.f:36.f,bare?29.f:41.f},CB[3]={bare?60.f:47.f,bare?61.f:47.f,bare?62.f:53.f},dark=o[0],gap=o[1],inkshare=o[2];const int rim=(int)o[3]; // darker than this is ink, this much nearer than the next dot gets an outline, how much of a dot must be ink, width of the outline
  vector<Tex>T(NX);for(Tex&t:T){if(fread(&t,4,2,f)!=2)return 1;t.d.resize((size_t)t.w*t.h*5);get(f,t.d);}
  vector<Vert>V(NV);vector<Tri>R(NT);vector<Cam>C(NC);get(f,V);get(f,R);get(f,C);fclose(f);
  FILE*q=fopen(a[2],"wb");vector<Hit>B(SW*SH),L(SW*SH);vector<uint8_t>sh(SW*SH),out(W*H*4),key(W*H);vector<Vert>V0=V;vector<F>P(NV*3),N(NV),Q(NV*2),dep(W*H);vector<uint8_t>grp(W*H),gr2(W*H);
  auto at=[&](const Tex&t,F u,F v)->const F*{const int i=min(t.w-1,max(0,(int)floorf(u))),j=min(t.h-1,max(0,(int)floorf(v)));return&t.d[(size_t)(j*t.w+i)*5];};
  auto level=[](F r){return r<=1?r*122:122+(r-1)*74;}; // undone by fineRamp in js/assets.js
  for(const Cam&c:C){fill(out.begin(),out.end(),0);fill(key.begin(),key.end(),0);fill(grp.begin(),grp.end(),0);fill(sh.begin(),sh.end(),0);for(Hit&b:B)b={-1e9f,{0,0,0},0,0};for(Hit&b:L)b={-1e9f,{0,0,0},0,0};
    const F hd=hypotf(c.d[0],c.d[1]),hx=hd>1e-6f?c.d[0]/hd:0,wr=hx>0?hx*hx:0,wf=hx<0?hx*hx:0; // from each side the car has the heights of the drawing made from that side
    for(int i=0;i<NV;i++){V[i].y=V0[i].y+wr*V0[i].ry;V[i].z=V0[i].z+wr*V0[i].rz+wf*V0[i].fz;const Vert&v=V[i];const F w=c.p[8]*v.x+c.p[9]*v.y+c.p[10]*v.z+c.p[11];P[i*3]=(c.p[0]*v.x+c.p[1]*v.y+c.p[2]*v.z+c.p[3])/w*ss;P[i*3+1]=(c.p[4]*v.x+c.p[5]*v.y+c.p[6]*v.z+c.p[7])/w*ss;
      N[i]=c.d[0]*v.x+c.d[1]*v.y+c.d[2]*v.z+c.d[3];Q[i*2]=(c.s[0]*v.x+c.s[1]*v.y+c.s[2]*v.z+c.s[3])*ss;Q[i*2+1]=(c.s[4]*v.x+c.s[5]*v.y+c.s[6]*v.z+c.s[7])*ss;}
    for(const Tri&t:R){const Vert&A=V[t.a],&D=V[t.b],&E=V[t.c];
      if(!(t.f&2)){const F x0=Q[t.a*2],y0=Q[t.a*2+1],x1=Q[t.b*2],y1=Q[t.b*2+1],x2=Q[t.c*2],y2=Q[t.c*2+1],ar=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(fabsf(ar)>1e-6f){const int l=max(0,(int)ceilf(min({x0,x1,x2})-.5f)),r=min(SW-1,(int)floorf(max({x0,x1,x2})-.5f)),u=max(0,(int)ceilf(min({y0,y1,y2})-.5f)),d=min(SH-1,(int)floorf(max({y0,y1,y2})-.5f));
        for(int y=u;y<=d;y++)for(int x=l;x<=r;x++){const F X=x+.5f,Y=y+.5f,g=((x1-X)*(y2-Y)-(x2-X)*(y1-Y))/ar,m=((x2-X)*(y0-Y)-(x0-X)*(y2-Y))/ar;if(g>=-1e-4f&&m>=-1e-4f&&g+m<=1.0001f)sh[y*SW+x]=1;}}}
      const F nx=(D.y-A.y)*(E.z-A.z)-(D.z-A.z)*(E.y-A.y),ny=(D.z-A.z)*(E.x-A.x)-(D.x-A.x)*(E.z-A.z),nz=(D.x-A.x)*(E.y-A.y)-(D.y-A.y)*(E.x-A.x);
      const bool back=!(t.f&1)&&nx*(c.e[0]-c.e[3]*A.x)+ny*(c.e[1]-c.e[3]*A.y)+nz*(c.e[2]-c.e[3]*A.z)<0;
      const F x0=P[t.a*3],y0=P[t.a*3+1],x1=P[t.b*3],y1=P[t.b*3+1],x2=P[t.c*3],y2=P[t.c*3+1],ar=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(fabsf(ar)<1e-6f)continue;
      const int l=max(0,(int)ceilf(min({x0,x1,x2})-.5f)),r=min(SW-1,(int)floorf(max({x0,x1,x2})-.5f)),u=max(0,(int)ceilf(min({y0,y1,y2})-.5f)),d=min(SH-1,(int)floorf(max({y0,y1,y2})-.5f));
      for(int y=u;y<=d;y++)for(int x=l;x<=r;x++){const F X=x+.5f,Y=y+.5f,g=((x1-X)*(y2-Y)-(x2-X)*(y1-Y))/ar,m=((x2-X)*(y0-Y)-(x0-X)*(y2-Y))/ar,k=1-g-m;if(g<-1e-4f||m<-1e-4f||k<-1e-4f)continue;
        const F nn=g*N[t.a]+m*N[t.b]+k*N[t.c];Hit&b=(t.f&2)?L[y*SW+x]:B[y*SW+x];if(nn<=b.n)continue;const F was=b.n;struct Set{Hit&b;F was;uint8_t g;~Set(){if(b.n!=was)b.g=g;}}tag{b,was,(uint8_t)(t.f>>5&1)};
        if(t.f&4){if(back){b={nn,{0,0,0},3,0};continue;}const F i=g*A.s+m*D.s+k*E.s;b={nn,{A.u*i,A.v*i,A.u2*i},(uint8_t)(t.f&8?2:1),0};if(bare){const F g=t.f&8?A.u:A.u+A.v+A.u2<100?0:-1;if(g>=.55f)b={nn,{46*g*i,47*g*i,48*g*i},1,0};else if(g>=0)b={nn,{5,6,7},1,0};}continue;}
        const F*e=at(T[t.t],g*A.u+m*D.u+k*E.u,g*A.v+m*D.v+k*E.v);if(e[0]<.5f)continue;if(back){b={nn,{0,0,0},3,0};continue;}
        const F i=g*A.s+m*D.s+k*E.s,wp=g*A.p+m*D.p+k*E.p,wq=g*A.q+m*D.q+k*E.q;const F zz=(wp*.643f+wq*.766f)/5.9f;const uint8_t strand=wp<-9e3f?0:(bare?zz-floorf(zz)<.46f:((int)floorf(wp/TOW)+(int)floorf(wq/TOW))>>1&1)?2:1;
        const F w=t.t2<0||g*A.w+m*D.w+k*E.w<.5f?0:1;const F*s=w>.01f?at(T[t.t2],g*A.u2+m*D.u2+k*E.u2,g*A.v2+m*D.v2+k*E.v2):0;
        if(t.f&16||bare){const bool pt=e[1]>.5f;const F hi=pt?e[2]*i:i;if(pt){const F*c0=strand==2?CB:CA;b={nn,{c0[0]*hi,c0[1]*hi,c0[2]*hi},1,0};}else b={nn,{e[2]*i,e[3]*i,e[4]*i},1,0};continue;}
        if(s&&s[0]>.5f){if(e[1]>.5f&&s[1]>.5f){b={nn,{(e[2]*(1-w)+s[2]*w)*i,0,0},2,strand};continue;}if(w>.5f)e=s;}
        const bool pt=e[1]>.5f;b={nn,{e[2]*i,e[3]*i,e[4]*i},(uint8_t)(pt?2:1),pt?strand:(uint8_t)0};}}
    for(int Y=0;Y<H;Y++)for(int X=0;X<W;X++){int hits=0,sd=0,ni=0,np=0,nc=0,ns=0;F zs=0,pl=0,cs[3]={0,0,0},is[3]={0,0,0},pd=0;int npd=0,wg=0;
      for(int j=0;j<ss;j++)for(int i=0;i<ss;i++){const int p=(Y*ss+j)*SW+X*ss+i;Hit b=B[p];const Hit&g=L[p];
        if(g.k&&g.n>b.n){if(b.k==2||!b.k||b.k==3){b.c[0]=b.k==2?120:b.k==3?20:70;b.c[1]=b.k==2?124:b.k==3?22:84;b.c[2]=b.k==2?130:b.k==3?28:94;}b.k=1;b.n=g.n;b.c[0]=b.c[0]*.6f+24;b.c[1]=b.c[1]*.6f+30;b.c[2]=b.c[2]*.6f+34;}
        if(!b.k){sd+=sh[p];continue;}hits++;zs+=b.n;wg+=b.g;
        if(b.k==3){ni++;is[0]+=15;is[1]+=13;is[2]+=19;}
        else if(b.k==2){np++;ns+=b.t==2;pl+=b.c[0];if(b.c[0]<.5f){npd++;pd+=b.c[0];}}
        else{const F lu=b.c[0]*.3f+b.c[1]*.59f+b.c[2]*.11f;if(lu<dark){ni++;for(int e=0;e<3;e++)is[e]+=b.c[e];}else{nc++;for(int e=0;e<3;e++)cs[e]+=b.c[e];}}}
      const int p=Y*W+X;uint8_t*O=&out[p*4];
      if(hits*2>=ss*ss){key[p]=1;dep[p]=zs/hits;grp[p]=wg*2>hits;O[3]=255;
        if(ni>=inkshare*hits&&(ni>=np||ni>=.5f*hits)&&ni>0)for(int e=0;e<3;e++)O[e]=max(1.f,min(255.f,is[e]/ni));
        else if(np>=nc){F l=pl/np;if(npd>=inkshare*np)l=pd/npd*.65f+l*.35f;const int v=max(12,min(226,(int)(level(l)/6+.5f)*6));O[0]=O[2]=v;if(ns*2>np)O[2]=255;} // a bright strand says so in the last number
        else for(int e=0;e<3;e++)O[e]=max(1.f,min(255.f,cs[e]/nc));}
      else if(sd*2>=ss*ss)O[3]=107; // the shadow on the ground
      }
    for(int r=0;r<(rim>3?3:1);r++){gr2=grp;for(int Y=1;Y<H-1;Y++)for(int X=1;X<W-1;X++){const int p=Y*W+X;if(!key[p])continue;int a=0,m=0;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){const int e=p+j*W+i;if(key[e]){m++;a+=grp[e];}}if(m==9)gr2[p]=a*2>m;}grp=gr2;} // no crumbs along the edge
    if(rim>=0){ // lines where one part stands in front of another: sure ones, and the fainter places between and beyond them; no crumbs
      vector<uint8_t>st(W*H);vector<int>go;const F weak=gap*.45f;
      for(int Y=0;Y<H;Y++)for(int X=0;X<W;X++){const int p=Y*W+X;if(!key[p])continue;const int nb[4]={X?p-1:-1,X<W-1?p+1:-1,Y?p-W:-1,Y<H-1?p+W:-1};int v=0;
        for(int h=0;h<4;h++){const int e=nb[h];if(e<0||!key[e])v=max(v,3);else if(dep[e]-dep[p]>gap||(grp[p]&&!grp[e]&&fabsf(dep[e]-dep[p])<=gap))v=max(v,2);else{const int o=nb[h^1],f=2*e-p;const F on_=o>=0&&key[o]?dep[p]-dep[o]:0,by=f>=0&&f<W*H&&key[f]?dep[f]-dep[e]:0;if(dep[e]-dep[p]-max(0.f,max(on_,by))>weak)v=max(v,1);}} // a step, not a slope
        for(int r=2;r<=rim&&rim<4&&v<2;r++)for(int e=0;e<4&&v<2;e++){const int x=X+(e==0)*-r+(e==1)*r,y=Y+(e==2)*-r+(e==3)*r;if(x<0||y<0||x>=W||y>=H||!key[y*W+x])v=3;}
        st[p]=v;if(v>1)go.push_back(p);}
      const int far=rim>3?3:1;vector<uint8_t>on(W*H);for(int p:go)on[p]=1;
      while(!go.empty()){const int p=go.back();go.pop_back();const int X=p%W,Y=p/W;for(int j=-far;j<=far;j++)for(int i=-far;i<=far;i++){const int x=X+i,y=Y+j;if(x<0||y<0||x>=W||y>=H)continue;const int e=y*W+x;if(st[e]==1&&!on[e]){on[e]=1;go.push_back(e);}}}
      vector<uint8_t>seen(W*H);const size_t least=rim>3?26:4;
      for(int q0=0;q0<W*H;q0++)if(on[q0]&&!seen[q0]){vector<int>c{q0};seen[q0]=1;bool edge=false;for(size_t k=0;k<c.size();k++){const int p=c[k],X=p%W,Y=p/W;edge|=st[p]==3;for(int j=-far;j<=far;j++)for(int i=-far;i<=far;i++){const int x=X+i,y=Y+j;if(x<0||y<0||x>=W||y>=H)continue;const int e=y*W+x;if(on[e]&&!seen[e]){seen[e]=1;c.push_back(e);}}}if(!edge&&c.size()<least)for(int p:c)on[p]=0;}
      // specks of ink that are drawn on the paint and belong to nothing
      auto dk=[&](int p){return key[p]&&out[p*4+3]==255&&out[p*4+1]&&out[p*4]*.3f+out[p*4+1]*.59f+out[p*4+2]*.11f<42;};fill(seen.begin(),seen.end(),0);const size_t speck=rim>3?30:2;
      for(int q0=0;q0<W*H;q0++)if(!seen[q0]&&dk(q0)){vector<int>c{q0};seen[q0]=1;int pn=0,on_=0,sum=0,all=0;bool str=false;for(size_t k=0;k<c.size();k++){const int p=c[k],X=p%W,Y=p/W;on_+=on[p];for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){const int x=X+i,y=Y+j;if(x<0||y<0||x>=W||y>=H)continue;const int e=y*W+x;if(dk(e)){if(!seen[e]){seen[e]=1;c.push_back(e);}}else{all++;if(key[e]&&!out[e*4+1]){pn++;sum+=out[e*4];str|=out[e*4+2]==255&&out[e*4]!=255;}}}}
        if(c.size()<=speck&&!on_&&!str&&pn>=all*.9f&&pn)for(int p:c){out[p*4]=out[p*4+2]=sum/pn;out[p*4+1]=0;}}
      for(int p=0;p<W*H;p++)if(on[p]){if(rim<4){out[p*4]=15;out[p*4+1]=13;out[p*4+2]=19;}else key[p]|=2;}}
    if(rim>3)for(int Y=0;Y<H;Y++)for(int X=0;X<W;X++)if(key[Y*W+X]&2)for(int j=-rim/2;j<=rim/2;j++)for(int i=-rim/2;i<=rim/2;i++)if(i*i+j*j<=rim*rim/4&&X+i>=0&&Y+j>=0&&X+i<W&&Y+j<H){const int p=(Y+j)*W+X+i;out[p*4]=17;out[p*4+1]=21;out[p*4+2]=23;out[p*4+3]=255;} // large pictures: lines as wide as on the sheet
    fwrite(out.data(),1,out.size(),q);}
  fclose(q);return 0;}
