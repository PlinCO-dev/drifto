# Redraws a view of a reference sheet as flat shapes with smooth, hard edges and ink lines of one width: two tones of paint, no gradients.
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
INK=(17,21,23);TONES=(1.,.69);LINE=1.35 # width of a line, in dots of the sheet
lum=lambda a:a@np.array([.3,.59,.11])
up=lambda v,k:np.asarray(Image.fromarray(v.astype(np.float32),'F').resize((v.shape[1]*k,v.shape[0]*k),Image.BICUBIC))
up3=lambda a,k:np.stack([up(a[...,e],k) for e in range(3)],-1)
def thin(m): # to lines one dot wide (Zhang and Suen)
    m=np.pad(m,1).astype(np.uint8)
    while True:
        n=0
        for odd in(0,1):
            on=np.flatnonzero(m);W=m.shape[1];f=m.ravel();p=[f[on+d] for d in(-W,-W+1,1,W+1,W,W-1,-1,-W-1)];b=sum(x.astype(int) for x in p);a=sum(((p[i]==0)&(p[(i+1)%8]==1)).astype(int) for i in range(8))
            q=((p[0]*p[2]*p[6]==0)&(p[0]*p[4]*p[6]==0)) if odd else ((p[0]*p[2]*p[4]==0)&(p[2]*p[4]*p[6]==0));k=on[(b>=2)&(b<=6)&(a==1)&q];f[k]=0;n+=len(k)
        if not n:return m[1:-1,1:-1]>0
def walks(m): # the lines of a thinned drawing, from fork to fork or end to end
    pts=set(zip(*(q.tolist() for q in np.nonzero(m))));nb=lambda p:[(p[0]+i,p[1]+j) for i,j in((-1,0),(0,1),(1,0),(0,-1),(-1,1),(1,1),(1,-1),(-1,-1)) if (p[0]+i,p[1]+j) in pts]
    def near(p): # leave out the diagonal where a straight step does
        N=nb(p);S=[q for q in N if abs(q[0]-p[0])+abs(q[1]-p[1])==1];return S+[q for q in N if abs(q[0]-p[0])+abs(q[1]-p[1])==2 and not any(abs(q[0]-r[0])+abs(q[1]-r[1])==1 for r in S)]
    deg={p:len(near(p)) for p in pts};seen=set();out=[]
    for a in [p for p in pts if deg[p]!=2]+list(pts):
        for b in near(a):
            if (a,b) in seen or (deg[a]==2 and (a in {q for w in out[-1:] for q in w})):continue
            w=[a,b];seen|={(a,b),(b,a)}
            while deg[w[-1]]==2 and w[-1]!=a:
                n=[q for q in near(w[-1]) if q!=w[-2]]
                if not n or (w[-1],n[0]) in seen:break
                seen|={(w[-1],n[0]),(n[0],w[-1])};w.append(n[0])
            out.append(w)
    return out,deg
def strokes(m,k,short=5.,soft=2.2,spur=3.2):
    sk=thin(m)
    for _ in range(2): # twigs
        W,deg=walks(sk)
        for w in W:
            if len(w)<spur*k and (deg[w[0]]==1)!=(deg[w[-1]]==1):
                for p in w[(deg[w[0]]!=1):len(w)-(deg[w[-1]]!=1)]:sk[p]=False
        sk=thin(sk)
    W,deg=walks(sk);L=[np.array(w,float)[:,::-1]+.5 for w in W];E=[(deg[w[0]],deg[w[-1]]) for w in W]
    # lines that go on after a gap or through a fork become one
    def ends(l):n=min(len(l)-1,int(3*k));e=np.stack([l[0],l[-1]]);d=e-np.stack([l[n],l[-1-n]]);return e,d/(np.hypot(*d.T)[:,None]+1e-6)
    while len(L)>1:
        e,d=(np.concatenate(q) for q in zip(*map(ends,L)));own=np.arange(len(e))//2;g=e[None]-e[:,None];r=np.hypot(g[...,0],g[...,1]);c=-(d@d.T);on=(g*d[:,None]).sum(-1)/(r+1e-6);ok=(r<4.5*k)&(c>.86)&((r<1.5*k)|((on>.85)&(on.T>.85)))&(own[:,None]!=own[None]);cost=np.where(ok,r-c*k,1e9);used=set();gone=set();new=[]
        for f in np.argsort(cost,axis=None)[:len(e)*4]:
            a,b=divmod(int(f),len(e))
            if cost[a,b]>1e8:break
            i,j=a//2,b//2
            if i in used or j in used:continue
            used|={i,j};x=L[i] if a%2 else L[i][::-1];y=L[j][::-1] if b%2 else L[j];n=max(1,int(np.hypot(*(y[0]-x[-1]))));new.append(np.concatenate([x,x[-1]+(y[0]-x[-1])*np.linspace(0,1,n+1)[1:-1,None],y]))
        if not new:break
        L=[l for n,l in enumerate(L) if n not in used]+new
    out=[]
    for l in L:
        n=np.r_[0,np.cumsum(np.hypot(*np.diff(l,axis=0).T))]
        if n[-1]<short*k:continue
        q=np.stack([np.interp(np.arange(0,n[-1],1.),n,l[:,e]) for e in(0,1)],1);ring=np.hypot(*(l[0]-l[-1]))<2 and n[-1]>12*k;s=soft*k
        if ring:q=nd.gaussian_filter1d(q,s*.6,axis=0,mode='wrap');q=np.r_[q,q[:1]]
        else:t=np.linspace(0,1,len(q))[:,None];b=q[:1]*(1-t)+q[-1:]*t;q=b+nd.gaussian_filter1d(np.concatenate([-(q-b)[::-1],q-b,-(q-b)[::-1]]),s,axis=0)[len(q):2*len(q)] # the ends stay where they are
        out.append(q)
    return out
def stroke(D,q,w,c,at=(0,0)):
    q=[(x-at[0],y-at[1]) for x,y in q[::2]]+[(q[-1][0]-at[0],q[-1][1]-at[1])];D.line(q,fill=c,width=max(1,round(w)),joint='curve');r=w/2
    for x,y in(q[0],q[-1]):D.ellipse((x-r,y-r,x+r,y+r),fill=c)
def few(px,n): # the colours of everything that is not paint: strong ones and greys apart, so that a small red lamp stays red
    px=px[np.random.default_rng(2).choice(len(px),min(len(px),80000))];m=px.max(1).astype(float);sat=(m-px.min(1))/np.maximum(m,1);v=(sat>.42)&(m>70);amber=v&(px[:,0]>=px[:,1])&(px[:,1]>.5*px[:,0])&(px[:,2]<.62*px[:,1]);tag=[];warm=(m>42)&~v&(px[:,0]>px[:,2]+4.);out=[]
    for q,c in((px[~v&~warm],n),(px[warm],4),(px[v&~amber],5),(px[amber],3)):
        if len(q)>60:im=Image.fromarray(q.reshape(-1,1,3)).quantize(c,Image.Quantize.MEDIANCUT,kmeans=4);g=np.array(im.getpalette()[:c*3],float).reshape(-1,3);u=np.bincount(np.asarray(im).ravel(),minlength=len(g));out.append(np.c_[g,u[:len(g)]][u[:len(g)]>0]);tag+=[c]*len(out[-1])
    c=np.concatenate(out)
    while len(c)>3: # tones that are nearly the same become one
        d=np.hypot(*(c[:,None,:2]-c[None,:,:2]).transpose(2,0,1));d=np.hypot(d,c[:,None,2]-c[None,:,2])+np.eye(len(c))*1e3;d=np.where(np.array(tag)[:,None]==np.array(tag)[None],d,1e3);i,j=divmod(int(d.argmin()),len(c))
        if d[i,j]>24:break
        w=c[i,3]+c[j,3];c[i]=[*(c[i,:3]*c[i,3]+c[j,:3]*c[j,3])/w,w];c=np.delete(c,j,0);del tag[j]
    return c[:,:3]
def redraw(a,paint,shade,k,base,cut=.8,n=9,ink=.2,tones=TONES,crease=(),slats=()):
    """a: the view, crease: places that look like lettering and are a line, slats: places that are not lines but openings, paint: where it is paint, shade: how bright it is there, base: the paint on the roof. gives solid?, paint?, shade or colour, k dots for each"""
    H,W=paint.shape;flat=np.repeat(shade[...,None],3,-1);m=paint&(np.abs(shade-lum(a))>1);a=np.where(m[...,None],flat,a);A=up3(a,k);l=lum(A);P=nd.gaussian_filter(up(np.where(paint,1.,0.),k),.35*k)>.5
    c=nd.zoom(nd.grey_closing(nd.zoom(l,1/k*2,order=1),footprint=(np.hypot(*np.mgrid[-5:6,-5:6])<=5.2)),(l.shape[0]/round(l.shape[0]/k*2),l.shape[1]/round(l.shape[1]/k*2)),order=1)[:l.shape[0],:l.shape[1]] # as bright as it is beside the line
    near=nd.maximum_filter(P[::k,::k],5);near=np.repeat(np.repeat(near,k,0),k,1)
    q=(c-l)/np.maximum(c,.45*base);on=(q>ink)&(l<.66*c)&near;weak=(q>.5*ink)&(l<.86*c)&near&(nd.distance_transform_edt(~on)<9*k);weak=nd.binary_opening(weak,np.ones((2,2)))|on;wl,_=nd.label(weak,np.ones((3,3)));hit=np.zeros(wl.max()+1,bool);hit[np.unique(wl[on])]=True;hit[0]=False;dark=hit[wl] # a line goes on where it gets a little fainter
    # lettering and emblems keep their shape: many forks on a small piece
    firm=on|(q>.7*ink)&(l<.78*c)&near&(nd.distance_transform_edt(~on)<3*k);lab,m=nd.label(firm,np.ones((3,3)));sk=thin(firm);fork=sk&(nd.convolve(sk.astype(np.int8),np.ones((3,3),np.int8),mode='constant')>3);text=np.zeros_like(dark)
    if m:
        f=np.bincount(lab[fork],minlength=m+1);deep=nd.mean(np.minimum(q,1),lab,np.arange(m+1));
        for e,b in enumerate(nd.find_objects(lab),1):
            h,w=((q.stop-q.start)/k for q in b)
            has=lambda P:any(b[1].start<=x*k<b[1].stop and b[0].start<=y*k<b[0].stop for x,y in P)
            if has(slats) or f[e]>=5 and deep[e]>.36 and not has(crease) and max(h,w)<62 and min(h,w)<26 and min(h,w)>3:text|=lab==e
    if text.any():dark=dark&(nd.distance_transform_edt(~text)>1.4*k) # nothing faint hangs on to them
    S=strokes(dark&~text,k);dark=dark|text
    im=Image.new('L',(W*k,H*k));D=ImageDraw.Draw(im)
    for q in S:stroke(D,q,LINE*k*1.9,1)
    lab,m=nd.label(~P) if P.any() else (None,0) # a patch in the middle of the paint that has the paint's own colour is paint
    if m:
        hue=np.median(A[P]/(l[P][:,None]+1),0);far=np.abs(A-hue*l[...,None]).max(-1);e=np.arange(m+1);size=np.bincount(lab.ravel(),minlength=m+1);own=(size<260*k*k)&(np.asarray(nd.mean(far,lab,e))<15)&(np.asarray(nd.mean(l,lab,e))>.36*base);own[0]=False;P=P|own[lab]
    line=(np.asarray(im)>0)&dark|dark # what the lines cover is filled from beside them
    walls=np.asarray(im)>0;Pn=P.copy()
    for m,to in((~P,True),(P,False)): # slivers the line cuts off belong to the other side of it
        m=m&~walls;lab,e=nd.label(m)
        if not e:continue
        deep=nd.maximum(nd.distance_transform_edt(m),lab,np.arange(e+1));by=np.zeros(e+1,bool);by[np.unique(lab[nd.maximum_filter((m==0)&~walls,3)&m])]=True;ok=(np.asarray(deep)<1.5*k)&by&(np.bincount(lab.ravel(),minlength=e+1)<40*k*k);ok[0]=False;Pn[ok[lab]]=to
    line|=Pn!=P;P=Pn
    ix=nd.distance_transform_edt(line,return_distances=False,return_indices=True);A=A[ix[0],ix[1]];P=P[ix[0],ix[1]];l=lum(A)
    cls=np.zeros(l.shape,int);w=P.astype(np.float32);g=nd.gaussian_filter(np.where(P,l/base,0.).astype(np.float32),1.5*k)/np.maximum(nd.gaussian_filter(w,1.5*k),1e-3) # a shadow has a smooth edge
    cls[P]=np.where(g<cut,1,0)[P];pal=[None,None];rest=~P
    if rest.any():
        c=few(np.clip(A[rest],0,255).astype(np.uint8),n);V=np.clip(A,0,255);h=lum(V);h3=nd.gaussian_filter(V-h[...,None],(1.1*k,1.1*k,0)) # bronze is told from grey by its tint, which is steadier than its light
        d=np.stack([(h-lum(q))**2+(np.maximum(((V-h[...,None]-(q-lum(q)))**2).sum(-1)*.5,0)+((h3-(q-lum(q)))**2).sum(-1)*2.5) for q in c]).argmin(0);cls[rest]=d[rest]+2;pal+=[tuple(q) for q in c]
    best=np.full(l.shape,-1.);out=np.zeros(l.shape,int)
    for e in range(len(pal)): # every edge smooth
        m=cls==e
        if not m.any():continue
        v=nd.gaussian_filter(m.astype(np.float32),(.75 if e<2 else .55)*k);w=v>best;best[w]=v[w];out[w]=e
    for e in range(len(pal)): # crumbs take the colour round them
        lab,m=nd.label(out==e);size=np.bincount(lab.ravel());small=size<((30 if e<2 else 2.2)*k*k);small[0]=False;bad=small[lab]
        if bad.any():ix=nd.distance_transform_edt(bad,return_distances=False,return_indices=True);out=out[ix[0],ix[1]]
    t=np.ones((*l.shape,5),np.float32);t[...,1]=out<2;t[...,2]=np.where(out==1,tones[1],tones[0]);co=np.array([(0,0,0),(0,0,0),*pal[2:]],np.float32);m=out>1;t[m,2:]=co[out[m]]
    im=Image.new('L',(W*k,H*k));D=ImageDraw.Draw(im)
    for q in S:stroke(D,q,LINE*k,1)
    m=(np.asarray(im)>0)|(nd.gaussian_filter(text.astype(np.float32),.22*k)>.45);t[m,1]=0;t[m,2:]=INK;return t
def look(t,b=(155,174,165)): # as a picture
    o=t[...,2:].copy();q=t[...,1]>.5;o[q]=np.where(t[q][:,2:3]>.8,1,t[q][:,2:3])*np.array(b);return np.clip(o,0,255).astype(np.uint8)
