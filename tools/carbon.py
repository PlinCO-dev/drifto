# The Mk5 in bare carbon, from a reference sheet of its own (tools/sheets/a90-carbon.webp). That sheet shows the same six views as the painted
# one, drawn a few dots larger here and smaller there. line_up() finds where every place of the painted sheet lies on it (once: python3 tools/carbon.py),
# and dress() gives the drawings of the painted car what the carbon sheet shows there: weave, tones, light edges, badges, glass and lamps.
import os,sys,numpy as np
from PIL import Image
from scipy import ndimage as nd
import trace
D=os.path.dirname(os.path.abspath(__file__))+'/sheets/';MAP=D+'a90-carbon.npz'
BOX=dict(front=(20,60,420,400),side=(0,500,432,660),rear=(20,836,420,1125),top=(540,770,756,1152),tq=(440,480,864,720))
INK=(5,6,7);PITCH=5.9;SLOPE=np.radians(40);BEAD=3.3 # of the weave, in dots of the painted sheet: how far apart the threads lie, how steep they climb, the beads on them
TONE=(((21,22,23),(43,44,45),(60,61,62)),((27,28,29),(60,61,62),(84,85,86)),((52,53,54),(92,93,94),(118,119,120)),((88,89,90),(130,131,132),(156,157,158))) # ground, thread, bead: in the shade, plain, in a light patch, in a bright one
CUT=(25,57,80) # how bright the sheet is, on the whole, where one tone goes over into the next
GREY=((14,(7,8,9)),(27,(20,21,23)),(48,(37,38,41)),(82,(64,65,69)),(130,(108,110,114)),(190,(166,168,172)),(999,(232,234,237))) # the black parts, wheels and mesh: up to this bright, this colour
EDGE=((116,117,118),(178,179,180));WHITE=(236,238,240)
NAME=dict(front=((203,238,229,258),),rear=((202,933,231,956),),top=((634,775,660,792),),tq=((768,582,798,598),(771,559,792,579),(814,602,833,618))) # emblems and lettering: white on the carbon sheet
SCRIPT=dict(rear=((186,960,244,981),)) # drawn in ink on the painted car, white here
lum=lambda a:a@np.array([.3,.59,.11])
def line_up(k):
    from scipy.optimize import minimize
    C=np.asarray(Image.open(D+'a90-carbon.webp').convert('RGB')).astype(float);G=np.asarray(Image.open(D+'a90.jpg').convert('RGB')).astype(float);Z=C.shape[1]/G.shape[1]
    def feats(a,ink):
        r,g,b=a[...,0],a[...,1],a[...,2];l=lum(a);return np.stack([1.2*nd.binary_opening(l>232),1.5*((r>110)&(r>g*1.9)),1.*((b>r+7)&(l>45)&(l<190)&(b>=g-1)),.55*(l<ink)])
    FG,FC=feats(G,40),feats(C,14);x0,y0,x1,y1=BOX[k];T=FG[:,y0:y1,x0:x1];cx,cy=(x0+x1)/2,(y0+y1)/2;Y,X=np.mgrid[y0:y1,x0:x1].astype(float)
    at=lambda p:(cx+p[0]+(X-cx)*p[2]+(Y-cy)*p[4],cy+p[1]+(Y-cy)*p[3]+(X-cx)*p[5]);p=np.array([0,0,1.03,1.03,0,0.])
    for s in(6,2.5): # moved and stretched
        t=[nd.gaussian_filter(f,s) for f in T];M=[nd.gaussian_filter(f,s*Z) for f in FC];q=slice(None,None,3)
        def f(p):x,y=at(p);return sum(((nd.map_coordinates(m,[y[q,q]*Z,x[q,q]*Z],order=1,mode='nearest')-e[q,q])**2).mean() for m,e in zip(M,t))
        p=minimize(f,p,method='Powell',options=dict(xtol=1e-4,ftol=1e-6,maxiter=12)).x
    x,y=at(p);u=np.zeros((2,*x.shape))
    for s,g,n in((4,14,60),(2.5,10,80),(1.3,8,100)): # then bent a little
        t=np.stack([nd.gaussian_filter(f,s) for f in T]);M=[nd.gaussian_filter(f,s*Z) for f in FC]
        for _ in range(n):
            w=np.stack([nd.map_coordinates(m,[(y+u[1])*Z,(x+u[0])*Z],order=1,mode='nearest') for m in M]);d=t-w;gy,gx=np.gradient(w,axis=(1,2));den=(gx**2+gy**2).sum(0)+(d**2).sum(0)*.6+1e-4
            u=np.stack([nd.gaussian_filter(u[i]+nd.gaussian_filter((d*e).sum(0)/den,g*.35),g*.18) for i,e in enumerate((gx,gy))])
    print(k,'moved %.1f %.1f stretched %.3f %.3f bent at most %.1f'%(p[0],p[1],p[2],p[3],np.abs(u).max()),flush=True);return np.stack([x+u[0],y+u[1]]).astype(np.float32)*Z
seen={}
def sheet(v,K): # what the carbon sheet shows in the places of a drawing, K dots for each, and carried on beyond its outline
    if v in seen:return seen[v]
    C=np.asarray(Image.open(D+'a90-carbon.webp').convert('RGB')).astype(float);m=np.load(MAP)[v].astype(np.float32)/16;h,w=(BOX[v][3]-BOX[v][1])*K,(BOX[v][2]-BOX[v][0])*K;gy,gx=np.mgrid[0:h,0:w];q=[((gy+.5)/K-.5)/2,((gx+.5)/K-.5)/2];x,y=(nd.map_coordinates(np.pad(e,((0,1),(0,1)),mode='reflect',reflect_type='odd'),q,order=1,mode='nearest') for e in m);a=np.stack([nd.map_coordinates(C[...,e],[y,x],order=1,mode='nearest') for e in range(3)],-1).astype(np.float32);l=lum(a)
    lab,n=nd.label(l>205);e=set(np.unique(np.r_[lab[0],lab[-1],lab[:,0],lab[:,-1]]))-{0};sil=nd.binary_opening(~np.isin(lab,list(e)),iterations=K)
    ix=nd.distance_transform_edt(~nd.binary_erosion(sil,iterations=int(1.6*K)),return_distances=False,return_indices=True);f=a[ix[0],ix[1]];seen[v]=o=dict(a=f,l=lum(f),raw=l,sil=sil);l=o['l'];H,W=l.shape;x0,y0=BOX[v][:2];Y,X=np.mgrid[0:H,0:W];X=X/K+x0;Y=Y/K+y0
    # how bright on the whole, without ink and light edges
    c=nd.zoom(l,2/K,order=1);w=((c>9)&(c<125)).astype(np.float32);t=nd.gaussian_filter(np.where(w>0,c,0),8)/np.maximum(nd.gaussian_filter(w,8),.05);o['tone']=trace.up(t,K//2)[:H,:W]
    # where there is weave: its beat across the threads
    n_=(np.sin(SLOPE),np.cos(SLOPE));y_,x_=np.mgrid[0:c.shape[0],0:c.shape[1]]/2.;ph=2*np.pi*(x_*n_[0]+y_*n_[1])/PITCH;h=np.minimum(c,125)-t;z=np.hypot(*(nd.gaussian_filter(h*f(ph),9) for f in(np.cos,np.sin)));s=np.sqrt(nd.gaussian_filter(h*h,9))+3;o['weave']=trace.up((z/s),K//2)[:H,:W]
    # light edges: ridges that are not threads
    best=np.zeros(c.shape,np.float32);some=best.copy();b=nd.gaussian_filter(c,.6)
    for i in range(16):
        w=np.pi*i/16;d=np.array([np.sin(w),np.cos(w)]);side=np.array([d[1],-d[0]]);mean=lambda off,b=b:sum(nd.shift(b,-(d*q+side*off),order=1,mode='nearest') for q in range(-13,14,2))/14;r=mean(0);q=r-np.maximum(mean(4.4),mean(-4.4));slope=(-w)%np.pi;near=min(abs(slope-SLOPE),np.pi-abs(slope-SLOPE))<np.radians(17)
        some=np.maximum(some,np.where(r>(122 if near else 74),q,0));q=np.where((r>(128 if near else 88)),q,0);best=np.maximum(best,q)
    col=c>0;a2=np.stack([nd.zoom(f[...,e],2/K,order=1) for e in range(3)],-1);col=(a2.max(-1)-a2.min(-1)<16);m=(some>15)&col;lab,_=nd.label(m,np.ones((3,3)));sure=np.bincount(lab.ravel(),weights=((best>27)&col).ravel());m=(sure>9)[lab]&(lab>0);m=nd.binary_closing(m,np.ones((3,3)));o['edges']=[q*(K/2) for q in trace.strokes(m,2,short=12.,soft=3.2,spur=7.)] # sure ones, and where they grow fainter
    # the weave itself, drawn anew
    u=(X*n_[0]+Y*n_[1])/PITCH;k=np.floor(u);p=(X*np.cos(SLOPE)-Y*np.sin(SLOPE))/BEAD+.37*k;th=np.abs(u-k-.5)<.23+.04*np.cos(2*np.pi*p);o['thread']=np.where(th&(np.hypot((u-k-.5)*PITCH,(p-np.floor(p)-.5)*BEAD)<.95),2,np.where(th,1,0));return o
def dress(T,name,K,at=None):
    if T.shape[0]<9:return T
    v=name[1:] if name[1:] in BOX and name[0] in'wgcm' else 'side' if name=='wstand' else name;o=sheet(v,K)
    if at:y0,y1,x0,x1=at;o={k:(q[y0:y1,x0:x1] if k!='edges' else [e-np.array([x0,y0]) for e in q]) for k,q in o.items()}
    H,W=T.shape[:2];P=T[...,1]>.5;ink=(np.abs(T[...,2:]-np.array(trace.INK)).max(-1)<1.5)&~P;A=o['a'];l=o['l'];bx,by=BOX[v][:2]
    if at:bx+=at[2]/K;by+=at[0]/K
    ix=nd.distance_transform_edt(ink,return_distances=False,return_indices=True);body=P[ix[0],ix[1]];C=T[...,2:][ix[0],ix[1]].copy();C[body]=-1
    # one colour of the painted sheet after the other, patch by patch: what the carbon sheet has there
    key=np.round(C).astype(int);key=(key[...,0]+1)*65536*2+(key[...,1]+1)*512+key[...,2]+1;out=np.zeros((H,W,3),np.float32);weave=body.copy();plain=np.zeros((H,W),bool)
    for q in np.unique(key[~body]):
        lab,n=nd.label(key==q);i=np.arange(n+1)
        if not n:continue
        core=nd.binary_erosion(lab>0,iterations=int(.8*K));lb=np.where(core&~ink,lab,0);got=np.bincount(lb.ravel(),minlength=n+1);size=np.bincount(lab.ravel(),minlength=n+1);use=np.where((got<20)[lab],lab,lb);med=np.stack([np.r_[0,nd.median(A[...,e],use,i[1:])] for e in range(3)],1);wv=np.r_[0,nd.mean(o['weave'],lab,i[1:])]
        was=np.median(T[...,2:][key==q],0);strong=was.max()-was.min()>70 or was[0]>2*was[1]+8 # lamps keep their own reds
        grey=(np.ptp(med,axis=1)<9)&(med.mean(1)<78)&~strong&(wv>.28)&(size>90*K*K);grey[0]=False;weave|=grey[lab]&(lab>0)
        c=med.copy();c[got<20]=np.where((np.ptp(c[got<20],axis=1)>0)[:,None],c[got<20],was)
        if strong:c[:]=was
        elif was.min()>200:c[:]=was
        m=lab>0;out[m]=c[lab[m]];dull=(np.ptp(c,axis=1)<9)&~grey&(c.mean(1)<120)&(not strong)&(was.min()<190);dull[0]=False;plain|=dull[lab]
    # black parts, as fine as the sheet has them
    if v!='rear':
        g=nd.gaussian_filter(l,.3*K);j=np.digitize(g,[e for e,_ in GREY[:-1]]);plain&=o['sil']&(np.ptp(A,axis=-1)<16);out[plain]=np.array([e for _,e in GREY],np.float32)[j[plain]]
    else:plain[:]=False
    # flat tones with smooth edges
    t=np.digitize(o['tone'],CUT);best=np.full((H,W),-1.);cls=np.zeros((H,W),int)
    for e in range(4):
        m=nd.gaussian_filter((t==e).astype(np.float32),.9*K);w=m>best;best[w]=m[w];cls[w]=e
    for e in range(4): # no crumbs
        lab,n=nd.label(cls==e);size=np.bincount(lab.ravel());bad=(size<(60 if e<1 else 260)*K*K);bad[0]=False;bad=bad[lab]
        if bad.any() and not bad.all():ix=nd.distance_transform_edt(bad,return_distances=False,return_indices=True);cls=cls[ix[0],ix[1]]
    TT=np.array(TONE,np.float32);w=TT[cls,o['thread']];out[weave]=w[weave]
    # light edges
    from PIL import ImageDraw
    im=Image.new('L',(W,H));Dr=ImageDraw.Draw(im);glassy=~weave&((out.max(-1)-out.min(-1)>9)|plain)
    for q in o['edges']:
        i=np.clip(q[:,1],0,H-1).astype(int),np.clip(q[:,0],0,W-1).astype(int)
        if (((q[:,0]>=0)&(q[:,0]<W)&(q[:,1]>=0)&(q[:,1]<H)).mean()<.5):continue
        b=nd.gaussian_filter1d(nd.maximum_filter1d(l[i],2*K),2*K);n=max(2,int(len(q)/(4*K)))
        for a_,b_ in zip(np.linspace(0,len(q)-1,n+1)[:-1].astype(int),np.linspace(0,len(q)-1,n+1)[1:].astype(int)):trace.stroke(Dr,q[a_:b_+1],1.25*K,2 if b[a_:b_+1].mean()>138 else 1)
    m=np.asarray(im);m=np.where(glassy|ink&nd.binary_erosion(ink,iterations=1),0,m);out[m==1]=EDGE[0];out[m==2]=EDGE[1]
    keep=ink&(m==0)&(~plain|body|nd.binary_dilation(body,iterations=int(1.2*K)));out[keep]=INK
    # emblems and lettering
    Y,X=np.mgrid[0:H,0:W];X=X/K+bx;Y=Y/K+by;inb=lambda z:(X>=z[0])&(X<z[2])&(Y>=z[1])&(Y<z[3])
    for z in NAME.get(v,()):b=inb(z);out[b]=w[b];ls=nd.gaussian_filter(l,.35*K);out[b&(ls>dict(top=98,rear=112).get(v,128))]=WHITE;r=(A[...,0]>1.8*A[...,1])&(A[...,0]>90);out[b&r]=(214,40,44)
    if v=='rear': # the GR plate: black and red halves with the sheet's own white letters
        gy,gx=np.mgrid[0:out.shape[0],0:out.shape[1]];gx=(gx+.5)/K+BOX[v][0];gy=(gy+.5)/K+BOX[v][1];q=gx+(gy-1002.5)*.24;b=(gy>1002.2)&(gy<1009.8)&(q>285.4)&(q<298.9);ls=nd.gaussian_filter(l,.3*K)
        out[b]=INK;out[b&(q>292.2)]=(214,40,44);out[b&(ls>140)]=WHITE
    for z in SCRIPT.get(v,()):b=inb(z);out[b&~ink]=w[b&~ink];out[b&nd.binary_dilation(ink)]=WHITE
    R=T.copy();R[...,1]=0;R[...,2:]=out;return R.astype(np.float32)
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor as E
    with E() as e:np.savez_compressed(MAP,**{k:np.round(m[:,::2,::2]*16).astype(np.int16) for k,m in zip(BOX,e.map(line_up,BOX))})
    print(os.path.getsize(MAP)//1024,'KB')
