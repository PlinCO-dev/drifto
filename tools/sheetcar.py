# High def art for one car, made from its reference sheet (tools/sheets/ID.jpg: front, side, rear and top views drawn to one scale).
#   python3 tools/sheetcar.py ID [cars|garage|podium]   writes assets/hd/{cars,garage,podium}/ID.bin
# The car is built out of panels stretched between its own lines (tools/sheetlines.py), and every panel wears the drawing of the view that
# shows it best: bonnet, roof and boot the top view, nose the front view, sides the side view, tail the rear view. The panels meet on lines
# that both views draw. tools/sheetcar.cpp then draws it at every heading. js/hd.js and js/assets.js put the paint on in the game.
# ID_k is the same car with the wide arches and GT wing of the Ebisu cars. An open car (open=1) has a cockpit in place of roof, rear glass and windows.
import sys,os,json,struct,subprocess,tempfile,zlib,atexit,shutil
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
from scipy.interpolate import PchipInterpolator,LinearNDInterpolator,RBFInterpolator
from scipy.optimize import least_squares
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,ROOT+'/tools')
from sheetlines import LINES
import trace
G=651.;TC=647.;TS=.8925;FM,FZ,FS=215.5,336.,2.19;RM,RZ,RS=215.,1083.,2.165 # one unit is one pixel of the side view. G: the ground there. Middles, ground rows and scales of the others
BOX=dict(front=(20,60,420,400),side=(0,500,432,660),rear=(20,836,420,1125),top=(540,770,756,1152),tq=(440,480,864,720));VIEWS=('top','side','front','rear')
K=4 # how much finer than the sheet the panels are drawn
lum=lambda a:a@np.array([.3,.59,.11])
def finer(a):return np.stack([np.asarray(Image.fromarray(a[...,e].astype(np.float32),'F').resize((a.shape[1]*K,a.shape[0]*K),Image.BICUBIC)) for e in range(a.shape[2])],-1) if a.ndim>2 else np.repeat(np.repeat(a,K,0),K,1)
A=lambda p:np.array(p,float)
def flow(l,step=1.3,n=5): # the places along the line each dot is part of, so that the stairs of a slanted line can be evened out without losing a thin one
    H,W=l.shape;g=nd.gaussian_filter(l,K*.55);gx,gy=nd.sobel(g,1),nd.sobel(g,0);f=lambda v:nd.gaussian_filter(v,K*1.5);a,b,c=f(gx*gx),f(gy*gy),f(gx*gy);w=.5*np.arctan2(2*c,a-b)+np.pi/2;tx,ty=np.cos(w),np.sin(w);r=np.sqrt((a-b)**2+4*c*c)
    on=np.flatnonzero((r>.35*(a+b))&(a+b>60));Y,X=np.divmod(on,W);out=[on]
    for d in(1,-1):
        x,y=X+.0,Y+.0;px,py=tx.ravel()[on]*d,ty.ravel()[on]*d;i=on
        for _ in range(n):
            u,v=tx.ravel()[i],ty.ravel()[i];q=np.where(u*px+v*py<0,-1.,1.);px,py=u*q,v*q;x=np.clip(x+px*step,0,W-1);y=np.clip(y+py*step,0,H-1);i=np.rint(y).astype(int)*W+np.rint(x).astype(int);out.append(i)
    return on,out
def even(v,fl):
    on,out=fl;q=v.reshape(-1,*v.shape[2:]);o=q.copy();o[on]=sum(q[i] for i in out)/len(out);return o.reshape(v.shape)
def poly(pts,w,h,ox=0,oy=0,k=1):
    m=Image.new('L',(w,h));ImageDraw.Draw(m).polygon([((x-ox)*k,(y-oy)*k) for x,y in pts],fill=1);return np.asarray(m)>0
def along(P,n): # n points evenly spread along a line
    P=A(P);d=np.r_[0,np.cumsum(np.hypot(*np.diff(P[:,:2],axis=0).T))];t=np.linspace(0,d[-1],n) if np.isscalar(n) else np.asarray(n)*d[-1];return np.stack([np.interp(t,d,P[:,k]) for k in range(P.shape[1])],1)
def curve(P,n): # the same, rounded through its points
    P=A(P);d=np.r_[0,np.cumsum(np.hypot(*np.diff(P[:,:2],axis=0).T))];t=np.linspace(0,d[-1],n);return np.stack([PchipInterpolator(d,P[:,k])(t) for k in range(P.shape[1])],1)
def snap(dark,box,P,r=3.,stiff=.9,fix=(1,1)): # pull a line onto the ink next to it
    P=curve(P,max(8,int(np.hypot(*np.diff(A(P),axis=0).T).sum()/2)));T=np.gradient(P,axis=0);N=np.stack([-T[:,1],T[:,0]],1)/np.maximum(np.hypot(*T.T),1e-6)[:,None];o=np.arange(-r,r+.1,.5);K=len(o)
    c=np.stack([nd.map_coordinates(dark,[P[:,1]+N[:,1]*q-box[1],P[:,0]+N[:,0]*q-box[0]],order=1,mode='nearest') for q in o],1)+6*np.abs(o)/r
    E=c.copy();B=np.zeros(c.shape,int);J=stiff*30*(o[:,None]-o[None])**2
    for i in range(1,len(P)):
        z=E[i-1][None]+J;B[i]=z.argmin(1);E[i]+=z.min(1)
    k=int(E[-1].argmin());q=np.zeros(len(P))
    for i in range(len(P)-1,-1,-1):q[i]=o[k];k=B[i][k]
    q=nd.gaussian_filter1d(q,1.5,mode='nearest');return P+N*q[:,None]
def cam(q): # yaw, pitch, distance, zoom, where the middle of the car lands
    yaw,pit,dist,f,cx,cy=q;d=A([-np.cos(yaw)*np.cos(pit),np.sin(yaw)*np.cos(pit),np.sin(pit)]);e=A([214.,0,55])+d*dist;w=-d;r=np.cross(w,[0,0,1.]);r/=np.linalg.norm(r);u=np.cross(r,w);M=np.stack([np.r_[r,-r@e]*f,np.r_[-u,u@e]*f,np.r_[w,-w@e]]);M[0]+=cx*M[2];M[1]+=cy*M[2];return M
def shoot(M,P):h=P@M[:,:3].T+M[:,3];return h[...,:2]/h[...,2:]
# ---- the four views: colours with the outline ink taken off the edge, and what is paint
def view(img,box,cut=3):
    x0,y0,x1,y1=box;a=img[y0:y1,x0:x1];bg=lum(a)>200;lab,_=nd.label(bg);edge=set(lab[0])|set(lab[-1])|set(lab[:,0])|set(lab[:,-1]);edge.discard(0);sil=nd.binary_opening(~np.isin(lab,list(edge)),iterations=1)
    m=np.stack([nd.median_filter(a[...,e],3) for e in range(3)],-1);d=np.abs(lum(a)-lum(m));a=np.where((d<9)[...,None],m,a)
    for _ in range(2): # flat areas flatter
        g=np.stack([nd.uniform_filter(a[...,e],3) for e in range(3)],-1);v=nd.maximum_filter(lum(a),3)-nd.minimum_filter(lum(a),3);a=np.where((v<14)[...,None],g,a)
    core=nd.binary_erosion(sil,iterations=cut);ix=nd.distance_transform_edt(~core,return_distances=False,return_indices=True);return a[ix[0],ix[1]],sil,a
def paintmask(a,c,k,b):
    m=a.max(2);n=a.min(2);s=(m-n)/np.maximum(m,1);L=lum(a);r,g,bl=a[...,0],a[...,1],a[...,2];d=np.maximum(m-n,1e-3);h=np.where(m==r,(g-bl)/d%6,np.where(m==g,(bl-r)/d+2,(r-g)/d+4))*60;p=c['paint'];H,W=L.shape;mid=dict(front=FM,rear=RM,top=TC).get(k)
    if p[0]=='hue':q=((h>=p[1])&(h<=p[2])|(h+360>=p[1])&(h+360<=p[2]))&((s>=p[3])|(s>=min(p[3],.26))&(m>140))&(L>14)
    elif p[0]=='grey':q=(s<.31)&(L>=p[1]-10)&(L<=p[2])
    else:q=(s<(p[1] if len(p)>1 else .13))&(L>=128)
    both=lambda z:poly(z,W,H,b[0],b[1])|(poly([(2*mid-x,y) for x,y in z],W,H,b[0],b[1]) if mid else False)
    no=np.zeros((H,W),bool)
    for z in c.get('solid',{}).get(k,()):no|=both(z)
    if c.get('solid_'+k):no|=both(c['solid_'+k])
    for z in c.get('body',{}).get(k,()):no&=~both(z)
    q&=~no
    if k=='side':
        Y,X=np.mgrid[0:H,0:W]
        for x in c['wheel'][:2]:q&=np.hypot(X+b[0]-x,Y+b[1]-c['wheel'][2])>c['wheel'][3]
    q=nd.binary_opening(q,iterations=1)|(q&(L>60))
    if p[0]!='hue': # specks inside a painted panel are paint
        if p[0]=='white':q|=nd.binary_dilation(q,iterations=1)&(s<.24)&(L>48)&~no
        lab,n=nd.label(~q);sz=np.bincount(lab.ravel());small=sz<14;small[0]=False;q=q|(small[lab]&(L>.5*np.median(L[q])))
    return q,L
WHITES=np.round([[min(255,e*f*(1.08 if f<1 and n==2 else 1)) for n,e in enumerate((238,240,244))] for f in(.42,.62,.82,1)]).astype(np.float32)
BROAD=1.22 # how much wider than life: what the first cars measure on their sheets
KIT=dict(ae86=5,rps13=5.5,s15=6,fd3s=6,jza80=5.5,r34=5) # how far the arches stand out
RIMS=dict(ae86=(238,240,242),rps13=(198,204,212),s15=(222,176,82),fd3s=(238,240,242),jza80=(222,176,82),r34=(104,108,120))
GT=dict(ae86=(-1,5),jza80=(0,1),r34=(0,1)) # the RX-7's wing, moved along and up by this much
class Car:
    def __init__(s,id):
        s.bare=id.endswith('_c');s.id=id;id=id.replace('_c','');s.kit=KIT[id[:-2]] if id.endswith('_k') else 0;s.c=c=LINES[id.replace('_k','')];s.img=np.asarray(Image.open(f"{ROOT}/tools/sheets/{id.replace('_k','')}.jpg").convert('RGB')).astype(np.float32);s.broaden();c=s.c;BOX.update(c.get('box',{}));s.V={k:view(s.img,BOX[k]) for k in (*VIEWS,*(('tq',) if c.get('tq') else ()))}
        s.cut={};s.worn={};s.dark={k:nd.gaussian_filter(lum(s.V[k][2]),.8) for k in VIEWS};s.lines();s.textures()
        if s.kit:s.fit(id[:-2])
    # The game draws every car wider than life (WIDE in js/dims.js), because its slanting view makes them look thin. The first sheets were drawn that
    # way; a car with 'real', half its width on the sheet, comes from a sheet that is true to life and gets its width here. Its wheels and pipes keep their shape. Most lamps come out round: the sheets draw them a little tall. For the others see 'rigid'
    def broaden(s):
        global TS
        c=s.c;s.broad=1
        if not c.get('real'):return
        d=dims(s.id);w=s.broad=BROAD*d['wid']/2/(d['len']/400)/c['real'];s.c=c=dict(c);TS=.8925/w;c['fs']/=w;c['rs']/=w
        if c.get('band'):c['band']*=w
        if c.get('wing'):g=c['wing']=dict(c['wing']);g['path']=tuple((q[0]*w,*q[1:]) for q in g['path'])
        if c.get('bump'):b=c['bump'];c['bump']=(b[0],b[1],b[2]*w,b[3])
        if c.get('falcon'):b=c['falcon'];c['falcon']=(b[0],b[1],b[2]*w**.5)
    def round(s,u,y,k): # where the drawing is looked up, so that what is listed in 'rigid' does not widen with the car: the bare panel next to it does. Each is (inner end of the give, first and last column, outer end of the give, rows), columns from the middle out
        for x0,x1,x2,x3,y0,y1 in s.c.get('rigid',{}).get(k,()):
            m,h=(x1+x2)/2,(x2-x1)/2;h1=h*s.c['rigid'].get('to',1/s.broad);t=np.clip(np.minimum(y-y0,y1-y)/10+1,0,1);u=u+t*np.interp(u,(x0,m-h1,m+h1,x3),(0,h1-h,h-h1,0))
        return u
    def fit(s,b): # what a kitted car gets from elsewhere
        W=s.c['wheel'];t=s.T['wside'];H,w=t.shape[:2];Y,X=np.mgrid[0:H,0:w];X=X/K;Y=Y/K+BOX['side'][1]
        for x in W[:2]:m=np.hypot(X-x,Y-W[2])<W[4]+.6;l=lum(t[...,2:])[m];t[m,1]=0;t[m,2:]=np.clip((l/np.percentile(l,96))[:,None]**.8*A(RIMS[b]),0,255)
        u=np.linspace(0,1,240)[None,:];v=np.linspace(0,1,48)[:,None];f=np.ones((48,240,5),np.float32);f[...,2]=np.interp(v,(0,.08,.2,.6,.8,.9,1),(.5,.74,.88,.92,1.05,1.14,1.02))*np.interp(u,(0,.18,.5,.82,1),(.84,.97,1.12,.95,.8));ink=(v>.94)|(v<.035)
        for q in np.linspace(.1,.9,6):ink=ink|(np.hypot((u-q)*150,(v-.74)*11)<.8)
        f[...,1]=~np.broadcast_to(ink,f.shape[:2]);f[np.broadcast_to(ink,f.shape[:2]),2:]=(24,22,30);s.T['flare']=f
        if b in GT:
            o=Car('fd3s')
            for k in VIEWS:s.T['x'+k]=o.T['w'+k]
            dx,dz=GT[b];g=dict(LINES['fd3s']['wing']);mv=lambda P:tuple((x+dx,y-dz) for x,y in P);g.update(x=tuple(q+dx for q in g['x']),z=tuple(q+dz for q in g['z']),ends=mv(g['ends']),stay=tuple(mv(P) for P in g['stay']),shift=(dx,dz));s.gt=g
    # The traced lines, on their ink, in space. A point on a line: x along the car (as in the side view), b out from the middle, z up, and where
    # that same point is drawn in the top, side, front and rear views (across from the middle, then row). Panels stretch all of it together.
    def pt(s,x,b,z,**v):
        c=s.c;x,b,z=np.broadcast_arrays(x,b,z);o=np.stack([x,b,z,b*TS,s.Orow(x),x,G-z,b*c['fs'],s.Frow(z),b*c['rs'],s.Rrow(z)],-1).astype(float)
        for k,(u,w) in v.items():i=3+2*VIEWS.index(k);o[...,i]=u;o[...,i+1]=w
        return o
    def lines(s):
        c=s.c;t,d,f,r=c['top'],c['side'],c['front'],c['rear'];H=[]
        for q,z0 in zip(c.get('rise',((),())),(11,15)):q=[(0,0),*(() if q and q[0][0]<z0 else ((z0,z0),)),*q];q=A([*q,(q[-1][0]+90,q[-1][1]+90)]);H.append(q)
        s.lift=[lambda z,q=q:np.interp(z,q[:,0],q[:,1]) for q in H];back=[lambda z,q=q:np.interp(z,q[:,1],q[:,0]) for q in H];s.Frow=lambda z:FZ-(s.lift[0](z)-11)*FS;s.Rrow=lambda z:RZ-(s.lift[1](z)-15)*RS;zF=lambda row:back[0](11+(FZ-row)/FS);zR=lambda row:back[1](15+(RZ-row)/RS);s.lift1=zR
        ok=A(c['okeys']);s.OX=lambda row:np.interp(row,ok[:,0],ok[:,1]);s.Orow=lambda x:np.interp(x,ok[:,1],ok[:,0]);at=c['at']
        sn=lambda v,P,**q:snap(s.dark[v],BOX[v],P,**q) # not for the shoulder over the wheels in the side view: the outline's own ink is next to it, and stronger
        free=c.get('free',());s.t={n:[curve(p,80) if f'{n}{i}' in free else sn('top',p) for i,p in enumerate(t[n])] if n in('nose','rail','crest') else curve(t[n],80) if n in free else sn('top',t[n]) for n in t};pull=c.get('pull',());s.d={n:[curve(p,80) if f'{n}{i}' in free or n=='crest' and i!=1 and f'crest{i}' not in pull else sn('side',p,r=2.) for i,p in enumerate(d[n])] if n in('crest','rail') else curve(d[n],160) for n in d};s.f=[sn('front',p) for p in f['nose']];s.r=curve(r['tail'],160) if 'tail' in free else sn('rear',r['tail'],r=2.)
        m=s.d['mid'][np.argsort(s.d['mid'][:,0])];s.zmid=lambda x,m=m:G-np.interp(x,m[:,0],m[:,1])
        def pace(P,k,n):u=(P[:,k]-P[0,k])/(P[-1,k]-P[0,k]);u=np.maximum.accumulate(u);q=np.linspace(0,1,n);return np.stack([np.interp(q,u,P[:,e]) for e in(0,1)],1) # evenly spread by how far back they are
        def both(a,b,n):a=pace(a,1,n);b=pace(b,0,n);return s.pt(b[:,0],(a[:,0]-TC)/TS,G-b[:,1],top=(a[:,0]-TC,a[:,1]),side=(b[:,0],b[:,1]))
        s.crest=[both(a,b,n) for a,b,n in zip(s.t['crest'],s.d['crest'],(90,110,50))];op=c.get('open');s.rail=[both(s.t['post'],s.d['post'],50)] if op else [both(a,b,50) for a,b in zip(s.t['rail'],s.d['rail'])]
        for a,b in((s.rail[0],s.crest[0][-1]),*(() if op else ((s.rail[2][::-1],s.crest[1][-1]),))): # the pillars stand on the shoulder
            w=np.linspace(1,0,len(a))[:,None]**2;a+=(b-a[0])*w
        for a,b in((0,1),(1,2)):s.crest[b]+=(s.crest[a][-1]-s.crest[b][0])*np.linspace(1,0,len(s.crest[b]))[:,None]**2
        for a,b in(() if op else ((0,1),(1,2))):s.rail[b]+=(s.rail[a][-1]-s.rail[b][0])*np.linspace(1,0,50)[:,None]**2
        def cross(P,x0,end,n=2): # a line across the car, from the middle to a point that is known, in a bow
            P=along(P,60);v=P[:,1];u=(P[:,0]-TC)/(P[-1,0]-TC);w=(v-v[0])/(v[-1]-v[0]) if abs(v[-1]-v[0])>1 else u**2;z=s.zmid(x0);o=s.pt(x0+(end[0]-x0)*w,(P[:,0]-TC)/TS,z+(end[2]-z)*u**n,top=(P[:,0]-TC,v));return o+(end-o[-1])*u[:,None]**6
        s.ws0=cross(s.t['ws0'],at['ws0'],s.crest[0][-1]);s.ws1=cross(s.t['ws1'],at['ws1'],s.rail[0][-1]);s.rg1=None if op else cross(s.t['rg1'],at['rg1'],s.rail[1][-1]);s.rg0=cross(s.t['rg0'],at['rg0'],s.crest[1][-1],2*c.get('fall',1))
        N=40;q=[along(p,N) for p in s.t['nose']];g=[along(p,N) for p in s.f];q=np.concatenate([q[0],q[1][1:]]);g=np.concatenate([g[0],g[1][1:]]);J=s.crest[0][0];w=(q[:,1]-q[0,1])/(q[-1,1]-q[0,1])
        s.nose=s.pt(at['nose']+(J[0]-at['nose'])*w,(q[:,0]-TC)/TS,zF(g[:,1]),top=(q[:,0]-TC,q[:,1]),front=(g[:,0]-FM,g[:,1]));e=s.nose[-1].copy();e[5:7]=J[5:7];e[:3]=J[:3];s.nose+=(e-s.nose[-1])*np.linspace(0,1,len(q))[:,None]**8;s.crest[0][:,7]=s.crest[0][:,1]*e[7]/e[1];s.crest[0][0]=e
        q=along(s.t['tail'],60);g=along(s.r,60);J=s.crest[2][-1];o=np.argsort(s.r[:,0]);u=RM+(q[:,0]-TC)/(q[0,0]-TC)*(s.r[0,0]-RM);g=np.stack([u,np.interp(u,s.r[o,0],s.r[o,1])],1) if c.get('duck') else g;w=(q[:,1]-q[0,1])/(q[-1,1]-q[0,1]);s.tail=s.pt(J[0]+(at['tail']-J[0])*w,(q[:,0]-TC)/TS,zR(g[:,1]),top=(q[:,0]-TC,q[:,1]),rear=(g[:,0]-RM,g[:,1]))
        n=A(c.get('notch',((0,0),(99,0))));s.tail[:,0]-=np.interp(s.tail[:,1],n[:,0],n[:,1]);e=s.tail[0].copy();e[5:7]=J[5:7];e[:3]=J[:3];s.tail+=(e-s.tail[0])*np.linspace(1,0,60)[:,None]**8;s.crest[2][:,9]=s.crest[2][:,1]*e[9]/e[1];s.crest[2][-1]=e
        # the outline from above, without mirrors
        _,sil,_=s.V['top'];b0=BOX['top'];rows=np.arange(b0[1],b0[3]);W=np.array([min(np.flatnonzero(q)[-1]+b0[0]-TC,TC-np.flatnonzero(q)[0]-b0[0]) if q.any() else -1 for q in sil],float)
        a,b=t['ws0'][0][1]+12,t['ws1'][0][1]+12;bad=(rows>a)&(rows<b);W[bad]=np.interp(rows[bad],rows[~bad],W[~bad]);g=c.get('wing')
        if g and g.get('rows'):bad=(rows>=g['rows'][0]-8)&(rows<=g['rows'][1]+4);W[bad]=np.minimum(W[bad],np.interp(rows[bad],rows[~bad],W[~bad])+1)
        if c.get('ends'):e=A(c['ends']);m=rows>=e[0,0];W[m]=np.where(rows[m]<e[-1,0],np.interp(rows[m],e[:,0],e[:,1]),-1) # the corners of the tail, where the wing covers them: (row, half width)
        if c.get('calm'):r0,r1,e=c['calm'];m=(rows>=r0)&(rows<=r1);k=np.polyfit(rows[m],W[m],4,w=np.where((rows[m]<r0+4)|(rows[m]>r1-4),6,1));W[m]=np.polyval(k,rows[m]) # a flank whose outline has steps from handles and mouldings: one smooth bow
        m=W>0;rows=rows[m];W=nd.gaussian_filter1d(W[m],1.2)-.3;P=np.r_[[[TC,rows[0]+.5]],np.stack([TC+W,rows+.0],1),[[TC,rows[-1]-.5]]];s.out=along(P,700)
        if c.get('even'): # the outline spread evenly over the length of the car, not by okeys, which can squeeze the round corners flat where the top view and the side view disagree. The number: how deep the tail's corners are, of what the sheet has
            x0,x1=ok[0,1],ok[-1,1];r=s.out[:,1];x=x0+(r-r[0])/(r.max()-r[0])*(x1-x0);d=(x1-x)/(x1-x0);t=np.clip((d-.12)/.25,0,1);x=x1-(x1-x)*(c['even']+(1-c['even'])*t*t*(3-2*t));s.out=along(np.stack([s.out[:,0],s.Orow(x)],1),700)
        # where the sheet has ink on the line, in the views that show it: panel gaps are drawn as lines of their own
        def inked(P,views): # how much darker the line is than what lies on both sides of it
            o=np.zeros(len(P));low=np.zeros(len(P));q=np.arange(-5,5.1,.5)
            for v in views:
                i=3+2*VIEWS.index(v);x=P[:,i]+dict(top=TC,front=FM,rear=RM)[v]-BOX[v][0];y=P[:,i+1]-BOX[v][1];t=np.stack([np.gradient(x),np.gradient(y)],1);t/=np.maximum(np.hypot(*t.T),1e-6)[:,None];l=nd.gaussian_filter(lum(s.V[v][2]),.45)
                l=nd.gaussian_filter1d(np.stack([nd.map_coordinates(l,[y+t[:,0]*e,x-t[:,1]*e],order=1,mode='nearest') for e in q],1),1.5,axis=0);m=l[:,np.abs(q)<=2].min(1);k=1-m/np.maximum(np.minimum(l[:,q>=2].max(1),l[:,q<=-2].max(1)),1);low=np.where(k>o,m,low);o=np.maximum(o,k)
            return o,low
        N=c.get('noink',());s.ink={}
        for n,P,v in(('nose',s.nose,('front','top')),('crest0',s.crest[0],('top',)),('crest2',s.crest[2],('top',)),('tail',s.tail,('rear','top'))):
            if n in N:continue
            thin=c.get('thin',{}).get(n)
            L=P[:,:3];d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(L,axis=0),axis=1))];n1=int(d[-1]/1.5);q=np.linspace(0,d[-1],n1);k,low=(np.interp(q,d,nd.gaussian_filter1d(e,1.)) for e in inked(P,v))
            m=nd.binary_closing(np.pad(k>.27,12),iterations=6)[12:-12];lab,c_=nd.label(m)
            for e in range(1,c_+1):
                if (lab==e).sum()<8:m[lab==e]=False
            if thin:m=np.interp(q,d,P[:,1])<thin[0];k=0*k+.3;low=0*low
            s.ink[n]=np.stack([np.interp(q,d,L[:,e]) for e in range(3)],1),m,k,low
    def textures(s):
        c=s.c;s.T={};base=None
        for k in VIEWS:
            a,sil,raw=s.V[k];b=BOX[k];q,L=paintmask(a,c,k,b);mid=dict(front=FM,rear=RM,top=TC).get(k)
            for z in c.get('wipe',{}).get(k,()):
                a,q,L=s.wipe(a,q,L,z,b,mid)
            if k=='top':
                a,q,L=s.gaps(a,q,L);s.seen=q,L
                r0,r1=(840,870) if c.get('open') else (int(c['top']['ws1'][0][1]+12),int(c['top']['rg1'][0][1]-8));base=float(np.median(L[r0-b[1]:r1-b[1],int(TC-b[0])-34:int(TC-b[0])+34])) if not c.get('base') else c['base'];w=c.get('wing')
                q2,L2=paintmask(raw,c,k,b);s.T['wtop']=s.tex(raw,q2,L2,base)
                if w and w.get('rows'): # the wing hides some of the boot lid: carry the paint in front of it on underneath
                    r0,r1=w['rows'][0]-(12 if w['stays'] else 5)-b[1],b[3]-b[1];x0,x1=int(TC-w['hw']-4-b[0]),int(TC+w['hw']+4-b[0]);a=a.copy();q=q.copy();L=L.copy();a[r0:r1,x0:x1]=np.median(raw[q],0);L[r0:r1,x0:x1]=base*.93;q[r0:r1,x0:x1]=True
                    if w.get('deck'):u0,u1,n=w['deck'];u0,u1=int(u0-b[1]),int(u1-b[1]);n0,n1=int(TC-n-b[0]),int(TC+n-b[0])+1;a[r0:r1,n0:n1]=np.resize(s.V[k][0][u0:u1,n0:n1],(r1-r0,n1-n0,3));q[r0:r1,n0:n1]=False
            if k=='side':s.T['cside']=s.tex(*(s.rim(a,q,L) if not c.get('open') else (a,q,L)),base) # the cabin's own copy, with the line under the windows
            if k=='rear': # the tailpipes are solid: behind them it is dark
                Y,X=np.mgrid[0:L.shape[0],0:L.shape[1]];a,q=a.copy(),q.copy()
                for x,y,r,_ in c.get('pipe',()):
                    d=np.sign(mid-x)*r*.9;m=(np.hypot((X+b[0]-x)/c.get('oval',1),Y+b[1]-y)<r+3)|(np.hypot((X+b[0]-x-d*c.get('oval',1))/c.get('oval',1),Y+b[1]-y-r*.25)<r+1.5);a[m]=(20,21,27);q[m]=False
            if k in('side','rear'):a,q,L=s.nogap(a,q,L,k)
            s.T[k]=s.tex(*(s.unink(a,q,L,k,dict(side=s.crest,front=(np.concatenate(s.f),),rear=(s.r,))[k]) if k!='top' and k not in c.get('asdrawn',()) else (a,q,L)),base);g=a.copy()
            if k!='top':
                if k=='side': # what shows through under the wing is not the wing
                    Y,X=np.mgrid[0:L.shape[0],0:L.shape[1]];m=s.d['mid'][np.argsort(s.d['mid'][:,0])];sil=sil&~((X>360)&(Y+b[1]<np.interp(X,m[:,0],m[:,1])-1)&(lum(raw)>185))
                ix=nd.distance_transform_edt(~nd.binary_erosion(sil,iterations=2),return_distances=False,return_indices=True);r=raw[ix[0],ix[1]];q,L=paintmask(r,c,k,b);s.T['w'+k]=s.tex(r,q,L,base)
            for x0,y0,x1,y1,way in c.get(k,{}).get('fill',()): # glass without the wing in front of it
                x0-=b[0];x1-=b[0];y0-=b[1];y1-=b[1]
                if way=='h':t=np.linspace(0,1,x1-x0)[None,:,None];g[y0:y1,x0:x1]=g[y0:y1,x0-2:x0-1]*(1-t)+g[y0:y1,x1+1:x1+2]*t
                else:t=np.linspace(0,1,y1-y0)[:,None,None];u=g[y0-2:y0-1,x0:x1];d=g[y1+1:y1+2,x0:x1];g[y0:y1,x0:x1]=dict(v=u*(1-t)+d*t,b=0*t+d,t=0*t+u)[way]
            if k!='side':s.T['g'+k]=s.tex(g,q if c.get('posts') and k!='front' else np.zeros(L.shape,bool),L,base) # posts: the panels of the glass hold a bit of the painted pillars too
        if c.get('tq'):
            if c.get('stands'):
                a=s.V['side'][2];b=BOX['side'];L=lum(a);H,W=L.shape;m=poly(c['stands']['face'],W,H,b[0],b[1]);m=nd.binary_erosion(m,iterations=1);ix=nd.distance_transform_edt(~m,return_distances=False,return_indices=True);L=L[ix[0],ix[1]];s.T['wstand']=s.tex(a,np.ones((H,W),bool),L,base)
            a=s.V['tq'][2];q,L=paintmask(a,c,'tq',BOX['tq'])
            for z in c.get('wipe',{}).get('tq',()):a,q,L=s.wipe(a,q,L,z,BOX['tq'],n=3)
            s.T['tq']=s.tex(a,q,L,base);s.T['plainp']=np.ones((2,2,5),np.float32)
        if c.get('cel'):s.byhand()
        import drawn
        for k in('rear','grear','wrear'):drawn.names(s.T[k],s.id.split('_')[0],'rear',BOX['rear'],K)
        if 'wstand' in s.T:drawn.names(s.T['wstand'],s.id.split('_')[0],'side',BOX['side'],K)
        if c.get('neutral'): # flecks of the sheet's own paint in the trim and round the glass: they would stay that colour on a car of another one
            for t in s.T.values():
                v=t[...,2:].max(-1);on=(t[...,1]<.5)&(t[...,4]>t[...,2]+12)&(v-t[...,2:].min(-1)>.3*v);t[on,2:]=lum(t[on,2:])[:,None]
        if c.get('band'): # white stripes that a livery over the whole car has to cover: exactly the whites js/assets.js looks for
            for k,mid,u in(('top',TC,TS),('front',FM,c['fs']),('rear',RM,c['rs']),*((('wtop',TC,TS),('wrear',RM,c['rs'])) if c.get('wing') else ())):
                t=s.T[k];x=(np.arange(t.shape[1])+.5)/K+BOX[k[1:] if k[0]=='w' else k][0];v=t[...,2:].max(-1);on=(t[...,1]<.5)&(v>112)&(v-t[...,2:].min(-1)<30)&(np.abs(x-mid)[None]<c['band']*u);i=np.searchsorted((125,172,212),v[on]);t[on,2:]=WHITES[i]
        if c.get('falcon'):s.falcon(*c['falcon'])
        s.base=base;H,W=s.T['side'].shape[:2];Y,X=np.mgrid[0:H,0:W];X=(X+.5)/K;Y=(Y+.5)/K+BOX['side'][1]
        for (x0,x1,y0),ax in zip(c['arch'],c['wheel']): # the openings for the wheels
            m=(x0+x1)/2;h=(x1-x0)/2;cy=c['wheel'][2];u=np.abs(X-m)/h;v=np.clip((cy-Y)/(cy-y0),0,None);s.T['side'][...,0]*=~((u<1)&(u**2.2+v**2.2<1))
        if c.get('letters'):
            s.T['farside']=s.T['side'].copy()
            for x0,y0,x1,y1 in c['letters']:x0,x1=int((x0-BOX['side'][0])*K),int((x1-BOX['side'][0])*K);y0,y1=int((y0-BOX['side'][1])*K),int((y1-BOX['side'][1])*K);s.T['farside'][y0:y1,x0:x1]=s.T['side'][y0:y1,x0:x1][:,::-1]
    def falcon(s,x0,x1,half): # the brushed character on the bonnet, as on the ordinary art (tools/decals.mjs): read from in front of the car
        n=300;m=np.array(json.loads(subprocess.check_output(['node','-e',f"import('{ROOT}/tools/decals.mjs').then(m=>{{const o=[];for(let y=0;y<{n};y++)for(let x=0;x<{n};x++)o.push(m.hayabusa((x+.5)/{n},(y+.5)/{n})?1:0);console.log(JSON.stringify(o))}})"])),np.float32).reshape(n,n);m=nd.gaussian_filter(m,1.6)
        t=s.T['top'];H,W=t.shape[:2];y,x=np.mgrid[0:H,0:W];b=((x+.5)/K+BOX['top'][0]-TC)/TS;X=np.interp((y+.5)/K+BOX['top'][1],(s.nose[0,4],s.ws0[0,4]),(s.nose[0,0],s.ws0[0,0]));on=nd.map_coordinates(m,[(x1-X)/(x1-x0)*n-.5,(half-b)/(2*half)*n-.5],order=1)>.5;t[on,1]=0;t[on,2:]=(26,25,31)
    def byhand(s): # what is traced by hand takes the place of what trace.py makes of it
        import drawn
        a,b=(drawn.tex(BOX['rear'],K,w,RM) for w in(False,True));s.T['rear']=a;s.T['grear']=a.copy();s.T['wrear']=b;s.T['wstand']=drawn.side(BOX['side'],K);s.T['plains']=np.ones((2,2,5),np.float32);s.T['plains'][...,2]=trace.TONES[1]
    def wipe(s,a,q,L,z,b,mid=None,n=30):
        H,W=L.shape;m=poly(z,W,H,b[0],b[1])
        if mid:m|=poly([(2*mid-x,y) for x,y in z],W,H,b[0],b[1])
        ok=q&~nd.binary_dilation(m,iterations=2)&(L>.62*np.median(L[q]));ix=nd.distance_transform_edt(~ok,return_distances=False,return_indices=True);u=L[ix[0],ix[1]]
        for _ in range(n):u=np.where(m,nd.uniform_filter(u,5),u)
        a,q,L=a.copy(),q.copy(),L.copy();q[m]=True;L[m]=u[m];return a,q,L
    def gaps(s,a,q,L):
        H,W=L.shape;b=BOX['top'];i=Image.new('L',(W,H));D=ImageDraw.Draw(i)
        for n,P in(('nose',s.nose),('crest0',s.crest[0]),('crest2',s.crest[2]),('tail',s.tail)):
            if n not in s.ink:continue
            w,m=s.ink[n][:2];P=P[np.interp(P[:,0]+P[:,1],*(e[np.argsort((w[:,0]+w[:,1]))] for e in(w[:,0]+w[:,1],m.astype(float))))>.5] if n[0]=='c' else P[np.interp(P[:,1],*(e[np.argsort(w[:,1])] for e in(w[:,1],m.astype(float))))>.5]
            for sg in(1,-1):
                z=[(TC+sg*x-b[0],y-b[1]) for x,y in P[:,3:5]]
                for p0,p1 in zip(z,z[1:]):
                    if abs(p0[0]-p1[0])+abs(p0[1]-p1[1])<6:D.line((*p0,*p1),fill=1)
        if not np.asarray(i).any():return a,q,L
        m=nd.distance_transform_edt(np.asarray(i)==0)<2.3;ix=nd.distance_transform_edt(m,return_distances=False,return_indices=True);return a[ix[0],ix[1]],q[ix[0],ix[1]],L[ix[0],ix[1]]
    def nogap(s,a,q,L,k): # the gap in front of the rear bumper is in the side and in the rear view: paint it out of both, wall() draws it once
        J=s.c.get('joint')
        if not J:return a,q,L
        H,W=L.shape;b=BOX[k];y=np.arange(H)+b[1]+.5;z=G-y if k=='side' else s.lift1(y);p=A(J[k=='rear']);on=(z>p[0,0]-1)&(z<p[-1,0]+1);x=np.interp(z,p[:,0],p[:,1]);X=np.arange(W)+b[0]+.5;m=np.zeros((H,W),bool)
        for e in((x,) if k=='side' else (x,2*RM-x)):m|=on[:,None]&(np.abs(X[None]-e[:,None])<2.7)
        for z in s.c.get('solid',{}).get(k,()):m&=~poly(z,W,H,b[0],b[1])
        ix=nd.distance_transform_edt(m|~q,sampling=(3,1),return_distances=False,return_indices=True);a,q,L=a.copy(),q.copy(),L.copy();j=(ix[0][m],ix[1][m]);a[m],q[m],L[m]=a[j],True,L[j];e=nd.gaussian_filter(L,(2.2,1));L[m]=e[m];return a,q,L
    def rim(s,a,q,L):
        a,q,L=a.copy(),q.copy(),L.copy();H,W=L.shape;b=BOX['side'];R=np.concatenate([p[:,5:7] for p in s.rail]);z=[(x-b[0],y-b[1]) for x,y in R];i=Image.new('L',(W,H));ImageDraw.Draw(i).line(z,fill=1);d=nd.distance_transform_edt(np.asarray(i)==0)
        src=q&(d>2.6)&(L>.72*np.median(L[q]));e,ix=nd.distance_transform_edt(~src,return_indices=True);m=(d<3.2)&(e<5.5);m[:,int(s.c.get('rimto',W)):]=False;j=(ix[0][m],ix[1][m]);a[m],q[m],L[m]=a[j],True,L[j];return a,q,L
    def unink(s,a,q,L,k,lines): # the ink of a seam gives way to what is drawn just below it, but for lamps that reach up to it
        H,W=L.shape;b=BOX[k];keep=np.zeros((H,W),bool)
        for z in s.c.get('solid',{}).get(k,()) if k=='side' else ():
            if max(x for x,_ in z)<112 or min(x for x,_ in z)>362:keep|=poly(z,W,H,b[0],b[1])
        a0,q0,L0=a,q,L;a,q,L=a.copy(),q.copy(),L.copy();mid=dict(front=FM,rear=RM).get(k);qt,Lt=s.seen;bt=BOX['top']
        for P in lines:
            C=P;P=P[:,5:7] if k=='side' else P;P=P[np.argsort(P[:,0])];z=[(x-b[0],y-b[1]) for x,y in P]
            if mid: # where there is a line of ink of its own, the seam keeps what the sheet has
                w,m=s.ink.get('nose' if k=='front' else 'tail',(np.zeros((1,3)),np.zeros(1,bool)))[:2];u=np.abs(P[:,0]-mid);j=np.interp(u/dict(front=s.c['fs'],rear=s.c['rs'])[k],*(e[np.argsort(w[:,1])] for e in(w[:,1],m.astype(float))))<.5;z=[e for e,i in zip(z,j) if i]
                if len(z)<4:continue
            for f in((lambda z:z),(lambda z:[(2*(mid-b[0])-x,y) for x,y in z])) if mid else ((lambda z:z),):
                i=Image.new('L',(W,H));ImageDraw.Draw(i).line(f(z),fill=1);d=nd.distance_transform_edt(np.asarray(i)==0);below=poly(f(z+[(z[-1][0],H+9),(z[0][0],H+9)]),W,H);src=below&(d>(3 if k=='side' else 1.6))
                m=(d<(7 if k=='side' else 2.7))&~src
                if k=='side':m[:,:int(z[0][0])]=False
                ix=nd.distance_transform_edt(~src,return_distances=False,return_indices=True);j=(ix[0][m],ix[1][m]);a[m],q[m],L[m]=a[j],q[j],L[j]
            if k=='side': # the shoulder shows only a few rows of it, stretched wide: the even tone it has from above, going over into the side's
                X=np.arange(int(z[0][0])+1,int(z[-1][0]));y=np.interp(X,[p[0] for p in z],[p[1] for p in z])
                def even(V,Q,n):
                    c=np.where(Q,V,np.nan);ok=(~np.isnan(c)).sum(1)>n
                    if ok.sum()<9:return None,ok
                    v=np.interp(X,X[ok],np.nanpercentile(c[ok],60,axis=1));return nd.gaussian_filter1d(nd.median_filter(v,17,mode='nearest'),4,mode='nearest'),ok
                r=np.clip(y[:,None]+np.arange(2,9),0,H-1).astype(int);v,ok=even(L[r,X[:,None]],q[r,X[:,None]],3);o=np.argsort(C[:,5]);u,w=(np.interp(X,C[o,5]-b[0],C[o,e]) for e in(3,4));r=np.clip(w-bt[1],0,Lt.shape[0]-1).astype(int)[:,None];c=np.clip(TC+u[:,None]+np.arange(2,7)-bt[0],0,Lt.shape[1]-1).astype(int);t,_=even(Lt[r,c],qt[r,c],1)
                if v is None:continue
                t=v if t is None or s.c.get('shoulder')=='side' else np.clip(t,v*.85,v*1.25)
                for e in range(-7,9):
                    Y=np.clip(np.round(y)+e,0,H-1).astype(int)[ok];x=X[ok];w=np.clip((8-e)/6,0,1);n=np.maximum(L[Y,x],v[ok]*.88);L[Y,x]=np.where(q[Y,x],n*(1-w)+t[ok]*w,t[ok] if e<4 else L[Y,x]);q[Y,x]|=e<4
        a[keep],q[keep],L[keep]=a0[keep],q0[keep],L0[keep];return a,q,L
    def tex(s,a,q,L,base):return trace.redraw(a,q,L,K,base,s.c.get('cut',.8),crease=s.c.get('crease',()) if a.shape[:2]==(160,432) else (),slats=s.c.get('slats',()) if a.shape[:2]==(382,216) else ()) # flat shapes and even lines
    # ---- panels
    def coons(s,F,B,C,S,n,m,crown=1): # a panel between four lines: front and back (middle to outside), middle and side (front to back). crown: how long it stays level before it falls away
        q=np.linspace(0,1,m);p=np.linspace(0,1,n)[:,None,None];F,B=(along(x,q) for x in(F,B));C,S=(along(x,np.linspace(0,1,n)) for x in(C,S));q=np.repeat(q[None,:,None],11,2);q[...,2]=q[...,2]**crown
        return (1-p)*F[None]+p*B[None]+(1-q)*C[:,None]+q*S[:,None]-((1-p)*(1-q)*F[0]+(1-p)*q*F[-1]+p*(1-q)*B[0]+p*q*B[-1])
    def centre(s,a,b,n=80): # along the middle of the car
        x=np.linspace(a[0],b[0],n);w=np.linspace(0,1,n)[:,None];o=a*(1-w)+b*w;z=s.zmid(x);z=z+(a[2]-z[0])*(1-w[:,0])**6+(b[2]-z[-1])*w[:,0]**6;q=s.pt(x,0*x,z,top=(0*x,o[:,4]));q[0]=a;q[-1]=b;return q
    def build(s,eye=False): # eye: seen from eye level, so the glass wears the front and rear views
        c=s.c;s.M=[];s.names=[*VIEWS,*('w'+k for k in VIEWS),*(('x'+k for k in VIEWS) if s.kit and hasattr(s,'gt') else ()),*(('flare',) if s.kit else ()),'gtop','gfront','grear','cside',*(('farside',) if c.get('letters') else ()),*(('tq','plainp') if c.get('tq') else ()),*(('plains',) if c.get('cel') else ()),*(('wstand',) if c.get('stands') else ())];ti=s.names.index;mid=dict(top=TC,side=0,front=FM,rear=RM)
        weave=c.get('weave')
        def add(P,t,t2=None,w=None,flags=0,out=None,both=True,pq=None): # pq: place on the weave, for a body of bare carbon
            n,m=P.shape[:2]
            for sg in((1,-1) if both else (1,)):
                def f(k):
                    if k=='tq':return (P[...,11:13]-A(BOX['tq'][:2]))*K # it shows one side only: the other wears the same
                    k=k if k in VIEWS else k[1:];i=3+2*VIEWS.index(k);u=s.round(P[...,i],P[...,i+1],k);return np.stack([(u if k=='side' else mid[k]+u*sg*(-1 if k=='front' else 1))-BOX[k][0],P[...,i+1]-BOX[k][1]],-1)*K
                Q=P[...,:3].copy();Q[...,1]*=sg;v=np.concatenate([Q,f(t),f(t2) if t2 else 0*Q[...,:2],(w if t2 else 0*Q[...,0])[...,None],*(() if not weave or t[0] in 'gwx' else (1+0*Q[...,:1],*((pq[0][...,None],pq[1][...,None]) if pq else (P[...,:1],P[...,1:2]*sg)))) ],-1);v=v.reshape(-1,v.shape[-1]).astype(np.float32);i=np.arange(n*m).reshape(n,m);a,b,d,e=(x.ravel() for x in(i[:-1,:-1],i[:-1,1:],i[1:,:-1],i[1:,1:]));I=np.r_[np.stack([a,b,d],1),np.stack([b,e,d],1)]
                p=v[:,:3];N=np.cross(p[I[:,1]]-p[I[:,0]],p[I[:,2]]-p[I[:,0]]);o=(p[I].mean(1)-A([214,0,45])) if out is None else A(out)*A([1,sg,1]);I=I[:,[0,2,1]] if (N*o).sum()<0 else I;far=lambda n:ti('far'+n if sg>0 and 'far'+n in s.T else n);s.M.append((v,I,far(t),far(t2) if t2 else -1,flags))
        s.add=add;cr=s.crest
        def lid(F,B,S,n,m,e,crown=1,bump=None): # e: how far over its own edge line it reaches: outward and forward
            P=s.coons(F,B,s.centre(F[0],B[0]),S,n,m,crown);p,q=np.mgrid[0:1:n*1j,0:1:m*1j];P[...,3]+=e*q**12;P[...,4]-=e*(1-p)**20
            if bump:x0,x1,w,h=bump;f=lambda t:np.clip(t,0,1);P[...,2]+=h*f((P[...,0]-x0)/1.5)*f((x1-P[...,0])/(x1-x0)*1.6)*f((w-P[...,1])/2)
            add(P,'top')
        lid(s.nose,s.ws0,cr[0],90,60,c.get('lap',.7),c.get('crown',1),c.get('bump'));
        if not c.get('open'):lid(s.ws1,s.rg1,s.rail[1],60,50,0)
        lid(s.rg0,s.tail[::-1],cr[2],50,60,.7,c.get('fall',1))
        for F,B,S,v,(r0,k0,r1,k1) in((s.ws0,s.ws1,s.rail[0],'front',c['front']['ws']),*(() if c.get('open') else ((s.rg1,s.rg0,s.rail[2],'rear',c['rear']['rg']),))):
            P=s.coons(F,B,s.centre(F[0],B[0]),S,50,50)
            if eye:p,q=np.mgrid[0:1:50j,0:1:50j];i=3+2*VIEWS.index(v);P[...,i]=q*((k0[0]-mid[v])*(1-p)+(k1[0]-mid[v])*p);P[...,i+1]=(1-p)*(r0+(k0[1]-r0)*q**2)+p*(r1+(k1[1]-r1)*q**2) # the same four corners in that view
            add(P,'g'+v if eye else 'gtop')
        if c.get('open'):s.cockpit(add,eye);s.wall(add);s.wheels(add);s.solid=len(s.M);s.lines_of_ink();s.box(70,352,-60*s.broad,60*s.broad,G-float(np.interp(210,s.d['bot'][:,0],s.d['bot'][:,1]))+1,56);s.pipes();s.mirrors(add,eye);return s
        # the side of the cabin, from the edge of the roof down to the foot of the windows
        R=np.concatenate([s.rail[0],s.rail[1][1:],s.rail[2][1:]]);x=np.linspace(R[0,0],R[-1,0],160);hi,lo=(np.stack([np.interp(x,q[:,0],q[:,e]) for e in range(11)],1) for q in(R,cr[1]));t=np.linspace(0,1,26)[None,:,None];P=hi[:,None]*(1-t)+lo[:,None]*t;P[...,1]+=12*(t*(1-t))[...,0]*np.clip((hi[:,2]-lo[:,2])/20,0,1)[:,None];P[...,6]+=1.2*t[...,0]**8+1.1*(1-t[...,0])**6;add(P,'cside',pq=(P[...,0],P[...,2]))
        s.wall(add);s.wheels(add)
        if s.kit:s.flares()
        s.solid=len(s.M);s.lines_of_ink();s.box(70,352,-60*s.broad,60*s.broad,G-float(np.interp(210,s.d['bot'][:,0],s.d['bot'][:,1]))+1,56);s.pipes();s.mirrors(add,eye);n0=len(s.M);s.wing(add);s.M[n0:]=[(*m[:-1],m[-1]|32) for m in s.M[n0:]];return s # the box: something dark behind the wheels
    def tube(s,P,r1,r2,col,both=True): # a bar along a line: r1 flat, r2 upright
        P=A(P)[:,:3];T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1)[:,None];a=np.cross(T,[0,0,1.]);a/=np.maximum(np.linalg.norm(a,axis=1),1e-6)[:,None];b=np.cross(a,T);n=len(P);m=12;w=np.arange(m)*2*np.pi/m;k=np.clip(np.minimum(np.arange(n),np.arange(n)[::-1])/2.+.5,0,1)[:,None,None]
        v=P[:,None]+(a[:,None]*np.cos(w)[None,:,None]*r1+b[:,None]*np.sin(w)[None,:,None]*r2)*k;I=[]
        for i in range(n-1):
            for j in range(m):x,y,u,z=m*i+j,m*i+(j+1)%m,m*i+m+j,m*i+m+(j+1)%m;I+=[(x,y,u),(y,z,u)]
        for sg in((1,-1) if both else (1,)):s.plain(v.reshape(-1,3)*A([1,sg,1]),I,col)
    def cockpit(s,add,eye): # the inside of an open car: a relief that wears the view from the top, the hoops behind the seats, and the frame of the windscreen
        c=s.c['cabin'];dark=(27,28,34);E=s.crest[1];row=E[:,4];o=np.argsort(row);be=lambda r:np.interp(r,row[o],E[o,1]);ze=lambda r:np.interp(r,row[o],E[o,2])
        f=np.concatenate([s.ws1,s.rail[0][::-1][1:]]);g=s.rg0;k=np.r_[np.linspace(0,.9,64),np.linspace(.915,1,8)][:,None];v=np.linspace(0,1,130)[None]
        r0=np.interp(k*77,f[:,1],f[:,4]);r1=np.interp(k*g[-1,1],g[:,1],g[:,4]);r=r0+(r1-r0)*v;b=k*be(r);R0=A(c['rows']);B0=A(c['cols']);H=A(c['high']);from scipy.interpolate import RegularGridInterpolator as RG
        z=RG((R0,B0),H,bounds_error=False,fill_value=None)(np.stack([np.clip(r,R0[0],R0[-1]),np.clip(b,0,B0[-1])],-1));top=ze(r)+c.get('rim',3.5);e=b-be(r);z=np.where(e>-5.5,top,np.where(e>-11,z+(top-z)*(e+11)/5.5,z));z=np.where(k>=1,ze(r),z);z=z+(np.interp(k*g[-1,1],g[:,1],g[:,2])-z)*np.clip((v-.95)/.05,0,1)
        add(s.pt(s.OX(r),b,z,top=(b*TS,r)),'top',flags=1)
        for q in c['hoops']: # seen from behind they wear the rear view, from above the top view
            x0,x1,b0,b1,z0,z1,k0,k1,(t0,t1,w0,w1)=q;n=40;a=np.linspace(0,np.pi,n);m=(b0+b1)/2;h=(b1-b0)/2;by=m-h*np.sign(np.cos(a))*np.abs(np.cos(a))**.7;zy=z0+(z1-z0)*np.sin(a)**.62;u=np.linspace(0,1,8)[None];round_=1-.16*np.abs(2*u-1)**4
            B=m+(by[:,None]-m)*round_;Z=z0+(zy[:,None]-z0)*round_;X=x0+(x1-x0)*u;add(s.pt(X,B,Z,top=(((B-b0)/(b1-b0)*(t1-t0)+t0-TC),w0+(w1-w0)*u)),'top',flags=1)
            j=np.linspace(0,1,14)[:,None];B=m+(by[None]-m)*j*.84;Z=z0+(zy[None]-z0)*j*.84
            for x_,t in((x1,'rear'),(x0,None)):
                if t:add(s.pt(x_+0*B,B,Z,rear=((B-b0)/(b1-b0)*(k1-k0)+k0-RM,np.minimum(s.Rrow(Z),922))),t,flags=1)
                else:
                    for sg in(1,-1):M=np.stack([x_+0*B,B*sg,Z],-1).reshape(-1,3);i=np.arange(14*n).reshape(14,n);s.plain(M,np.r_[np.stack([i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,:-1].ravel()],1),np.stack([i[:-1,1:].ravel(),i[1:,1:].ravel(),i[1:,:-1].ravel()],1)],dark)
        s.tube(np.concatenate([s.ws1[::-1]*A([1,-1,*[1]*9]),s.ws1[1:]])+A([c['bar'][2],0,c['bar'][3],*[0]*8]),c['bar'][0],c['bar'][1],dark,False);s.tube(s.rail[0]+A([c['bar'][2],0,c['bar'][3],*[0]*8]),c['bar'][0],c['bar'][1],dark)
        for x_,b_,z_,x2,b2,z2 in c.get('mast',()):s.tube([(x_+(x2-x_)*t,b_+(b2-b_)*t,z_+(z2-z_)*t) for t in np.linspace(0,1,6)],.7,.7,dark,False)
        if eye: # from behind the windscreen shows its other side
            r0,k0,r1,k1=s.c['rear']['ws'];P=s.coons(s.ws0,s.ws1,s.centre(s.ws0[0],s.ws1[0]),s.rail[0],50,50);p,q=np.mgrid[0:1:50j,0:1:50j];P[...,0]+=1.2;P[...,2]-=.8;P[...,9]=q*((k0[0]-RM)*(1-p)+(k1[0]-RM)*p);P[...,10]=(1-p)*(r0+(k0[1]-r0)*q**2)+p*(r1+(k1[1]-r1)*q**2);add(P,'grear',out=(1,0,-.75))
            D=P[...,:3].copy();D[...,2]=D[:1,:,2]*(1-p)+c['high'][0][0]*p-1.5;i=np.arange(2500).reshape(50,50);a,b,d,e=(x.ravel() for x in(i[:-1,:-1],i[:-1,1:],i[1:,:-1],i[1:,1:])) # the top of the dashboard, seen under the screen
            for sg in(1,-1):s.plain(D.reshape(-1,3)*A([1,sg,1]),np.r_[np.stack([a,b,d],1),np.stack([b,e,d],1)],(47,49,57))
    def lines_of_ink(s,r=.5): # thin rods along the panel gaps, so that they are as even as on the sheet from every side
        for name,(P,m,much,low) in s.ink.items():
            f=s.c.get('thin',{}).get(name,(0,1))[1];m=m&(P[:,0]<s.c.get('cutink',{}).get(name,999));up=A([0,0,.25*f]);lab,n=nd.label(m)
            for e in range(1,n+1):
                shade=np.clip((nd.gaussian_filter1d(nd.percentile_filter(low[lab==e],40,9,mode='nearest'),3,mode='nearest')-18)/(s.base-18),0,.8) # as dark as it is drawn: brown on yellow paint, grey on white
                p=P[lab==e];p=nd.gaussian_filter1d(p,1,axis=0,mode='nearest');T=np.gradient(p,axis=0);T/=np.linalg.norm(T,axis=1)[:,None];a=np.cross(T,[0,0,1.]);a/=np.maximum(np.linalg.norm(a,axis=1),1e-6)[:,None];b=np.cross(a,T);w=(r*f*np.clip(nd.gaussian_filter1d(much[lab==e],3)*1.8,.55,1.1)*np.clip(np.minimum(np.arange(len(p)),np.arange(len(p))[::-1])/3.,.3,1))[:,None]
                for sg in(1,-1):
                    v=np.stack([p+a*w,p+b*w+up,p-a*w,p-b*w],1).reshape(-1,3)*A([1,sg,1]);I=[[],[]]
                    for i in range(len(p)-1):
                        for k in range(4):x,y,u,z=4*i+k,4*i+(k+1)%4,4*i+4+k,4*i+4+(k+1)%4;I[int(shade[i]>.2)]+=[(x,y,u),(y,z,u)]
                    for i in(0,1):
                        if I[i]:s.plain(v,I[i],np.stack([shade.repeat(4),0*shade.repeat(4),0*shade.repeat(4)],1) if i else (24,22,30),13 if i else 5)
        if hasattr(s,'gap') and not s.c.get('tq'):
            p,h,n,shade=s.gap;w=(.34*np.clip(np.minimum(np.arange(60),np.arange(60)[::-1])/4.,.3,1))[:,None];I=[(4*i+k,4*i+(k+1)%4,4*i+4+k) for i in range(59) for k in range(4)]+[(4*i+(k+1)%4,4*i+4+(k+1)%4,4*i+4+k) for i in range(59) for k in range(4)]
            for sg in(1,-1):s.plain(np.stack([p+h*w+n*.3,p-h*w+n*.3,p-h*w-n*.3,p+h*w-n*.3],1).reshape(-1,3)*A([1,sg,1]),I,(shade,0,0) if shade>.2 else (24,22,30),13 if shade>.2 else 5)
    def wall(s,add): # one band from the middle of the nose round the corner, along the side and round to the middle of the tail
        c=s.c;d=s.d;ring=np.concatenate([s.nose,s.crest[0][1:],s.crest[1][1:],s.crest[2][1:],s.tail[1:]]);n1=len(s.nose);n2=len(ring)-len(s.tail)+1
        O=np.stack([s.OX(s.out[:,1]),(s.out[:,0]-TC)/TS],1);D=np.r_[0,np.cumsum(np.hypot(*np.diff(O,axis=0).T))];i0=int(np.argmax(O[:,1]*(O[:,0]<150)));i1=len(O)-1-int(np.argmax((O[:,1]*(O[:,0]>300))[::-1]));atx=lambda x:np.interp(x,O[:,0],D);inner=39
        yb=lambda y,f:np.interp(y,O[:i0,1],D[:i0]) if f else D[-1]-np.interp(y,O[i1:,1][::-1],(D[-1]-D[i1:])[::-1]);u=np.arange(len(ring));L=np.where(u<=inner,yb(ring[:,1],True),np.where(u>=n2-1,yb(ring[:,1],False),atx(ring[:,0]))) # each place on the ring over its place on the outline
        t=(u[inner:n1]-inner)/(n1-1-inner);L[inner:n1]=L[inner]*(1-t)+atx(ring[n1-1,0])*t;k=np.arange(n2-1,min(n2+24,len(ring)));t=(k-n2+1)/(len(k)-1);L[k]=atx(ring[n2-1,0])*(1-t)+L[k[-1]]*t;L=np.maximum.accumulate(nd.gaussian_filter1d(L,2,mode='nearest'));L[0]=0;L[-1]=D[-1]
        ox=np.interp(L,D,O[:,0]);ob=np.interp(L,D,O[:,1]);T=np.stack([np.gradient(nd.gaussian_filter1d(ox,3)),np.gradient(nd.gaussian_filter1d(ob,3))],1);T/=np.maximum(np.hypot(*T.T),1e-6)[:,None];nx,nb=-T[:,1],T[:,0] # outward: forward is -x
        zs=ring[:,2];zb=G-np.interp(ox,d['bot'][:,0],d['bot'][:,1]);
        if c.get('under'): # the lower edge of the tail as the rear view has it, from the middle out: (column, row). The black panel hangs lower between the wheels than the corners do
            q=A(c['under']);h=np.interp(ob[n2-1:],(q[:,0]-RM)/c['rs'],s.lift1(q[:,1]));zb[n2-1:]=h;k=np.arange(max(n2-1-14,0),n2-1);t=(k-k[0]+1)/(len(k)+1);zb[k]=zb[k]*(1-t)+h[0]*t
        zf=np.minimum(G-np.interp(ox,d['full'][:,0],d['full'][:,1]),zs-3)
        a=np.linspace(0,np.pi/2,24);t=np.linspace(0,1,34)[1:];z=np.c_[zf[:,None]+(zs-zf)[:,None]*np.cos(a)[None],zf[:,None]+(zb-zf)[:,None]*t[None]];rd=c.get('round',.7);g=np.r_[rd*(1-np.sin(a))+(1-rd)*np.cos(a)**1.3,0*t][None]
        le,tr=d['lead'],d['trail'];wf=np.clip(-nx*1.5,0,1);wr=np.clip(nx*1.5,0,1);o1=np.argsort(-le[:,1]);o2=np.argsort(-tr[:,1]);lead=np.interp(z,G-le[o1,1],le[o1,0])-O[0,0];trail=O[-1,0]-np.interp(z,G-tr[o2,1],tr[o2,0]);df=np.maximum(0,lead)*wf[:,None]+np.maximum(0,trail)*wr[:,None]
        o=s.pt(ox,ob,zf,top=(ob*TS,np.interp(L,D,s.out[:,1])));P=o[:,None]*(1-g[...,None])+ring[:,None]*g[...,None];P[...,2]=z;P[...,0]-=nx[:,None]*df*(1-g);P[...,1]=np.maximum(0,P[...,1]-nb[:,None]*df*(1-g)*.6);P[0,:,1]=0;P[-1,:,1]=0;e=1-g # rows by height, columns as they were matched
        P[...,5]=P[...,0]*e+ring[:,None,5]*g;P[...,6]=G-z+np.clip(ring[:,6]-(G-zs),-8,8)[:,None]*g;P[...,8]=s.Frow(z);P[...,10]=s.Rrow(z)
        for e_,k,j in((8,s.Frow(zs),n1-1),(10,s.Rrow(zs),n2-1)):f=np.clip((j-u if e_==8 else u-j)/26+1,0,1);P[...,e_]+=(np.where(f<1,ring[j,e_]-k[j],ring[:,e_]-k)*f*f*(3-2*f))[:,None]*g # dies away along the shoulder
        P[:,0,:]=ring;s.P=P;s.L=L
        # tie: where the front or rear view hands over to the side view, as two lines that both views draw: (height, place in the side view) and
        # (height, column in the front or rear view), each in its own drawing. Where there is a second one the body is bent to run through it
        W=[]
        for n,e_,m_,k_,d_ in((0,7,FM,c['fs'],1),(1,9,RM,c['rs'],-1)):
            q,v=(A(w) for w in c['tie'][n]);far=(P[...,0]-np.interp(z,q[:,0],q[:,1]))*d_>0;far=far if d_>0 else far[::-1];i=far.argmax(0);i=i if d_>0 else len(L)-1-i;j=np.arange(z.shape[1]);l1=nd.gaussian_filter1d(L[i],1.,mode='nearest')
            zi=s.lift[n](z[i,j]);on=np.clip(1-np.maximum(v[0,0]-zi,zi-v[-1,0])/5,0,1);r=(np.interp(zi,v[:,0],v[:,1])-m_)/k_/np.maximum(P[i,j,1],1);r=1+(np.clip(r,.82,1.24)-1)*on*np.minimum(1,(1-g[0])*6);r=nd.gaussian_filter1d(r,1.2,mode='nearest');t=np.clip((L[:,None]-l1)*d_/34,0,1);P[...,1]*=1+(r-1)*(1-t*t*(3-2*t))
            own=c.get('own',(-1,-1))[n];W.append(np.clip(.5-d_*(L[:,None]-l1+d_*own)/3,0,1));P[...,e_]=P[...,1]*k_+(ring[:,e_]-ring[:,1]*k_)[:,None]*g
        P[:,0,:]=ring
        if c.get('joint'):
            q=A(c['joint'][0]);f=P[...,0]-np.interp(z,q[:,0],q[:,1]);i=len(L)-1-(f<0)[::-1].argmax(0);j=np.arange(z.shape[1]);i=np.clip(i,1,len(L)-2);t=np.clip(f[i,j]/np.minimum(f[i,j]-f[i+1,j],-1e-6),0,1)[:,None];p=P[i,j,:3]*(1-t)+P[i+1,j,:3]*t;h=P[i+1,j,:3]-P[i-1,j,:3];o=np.argsort(p[:,2]);o=o[(p[o,2]>q[0,0])&(p[o,2]<q[-1,0])]
            Z=np.linspace(p[o[0],2],p[o[-1],2],60);p,h=(np.stack([nd.gaussian_filter1d(np.interp(Z,p[o,2],e[o,k]),2,mode='nearest') for k in range(3)],1) for e in(p,h));h/=np.linalg.norm(h,axis=1)[:,None];nv=np.cross(h,np.gradient(p,axis=0));nv/=np.linalg.norm(nv,axis=1)[:,None];nv*=np.sign((nv*(p-A([250,0,45]))).sum(1))[:,None]
            l=lum(s.V['side'][2]);x=np.interp(Z,q[:,0],q[:,1])-BOX['side'][0];low=np.min([nd.map_coordinates(l,[G-Z-BOX['side'][1]-.5,x+e],order=1,mode='nearest') for e in np.linspace(-2.2,2.2,7)],0);s.gap=p,h,nv,float(np.clip((np.percentile(low,40)-18)/(s.base-18),0,.8))
        wF,wR=W;tq=c.get('tq');s.weft=None
        if c.get('weave'):h=np.concatenate([0*z[:,:1],np.linalg.norm(np.diff(P[...,:3],axis=1),axis=2)],1).cumsum(1);s.weft=h
        if tq:
            if not hasattr(s,'shot'):s.shot=s.aim(P,L,tq)
            u=shoot(s.shot[0],s.half(P[...,:3])*A([1,-1,1]));P=np.concatenate([P,(u.reshape(-1,2)+s.shot[1](u.reshape(-1,2))).reshape(u.shape)],-1);s.P=P
            if not s.T['tq'][0,0,0]<0:s.hollow()
            q,v=(A(w) for w in tq['seam']);j=np.arange(z.shape[1]);i=(P[...,0]>np.interp(z,q[:,0],q[:,1])).argmax(0);l1=nd.gaussian_filter1d(L[i],1.2,mode='nearest');zr=s.lift[1](z);n=np.arange(len(L))[:,None]>=i[None];i=(n&(P[...,9]<RM-np.interp(z,v[:,0],v[:,1]))).argmax(0);l2=nd.gaussian_filter1d(L[i],1.2,mode='nearest');wA=np.clip(.5+(L[:,None]-l1)/4,0,1);wB=np.clip(.5+(L[:,None]-l2)/3,0,1)
        half=int(np.searchsorted(L,D[-1]/2));u=A(c.get('up',((0,9),(1,9))));over=np.interp(ox,u[:,0],u[:,1])[:,None] # above that the view from the top draws it
        for sl,v,W in((slice(0,half+1),'front',wF),(slice(half,None),'rear',wR)):
            W=W[sl];hard=W>.5;Pq=P[sl];gs=np.broadcast_to(g,z.shape)[sl];wT=np.clip(.5+(gs-over[sl])/.12,0,1);up=~hard&(wT>.5)&(W<.02)
            if tq and v=='rear': # the corner wears the picture that looks straight at it
                a,b=wA[sl],wB[sl];hA,hB=a>.5,b>.5;up=~hA&(wT>.5);R=(('rear','tq',1-b,hB),('tq','rear',b,hA&~hB&(b>0)),('tq','side',1-a,hA&~hB&(b<=0)),('side','tq',a,~hA&~up&(a>0)),('top','tq',a,up&(a>0)),('side','top',wT,~hA&~up&(a<=0)),('top','side',1-wT,up&(a<=0)))
            else:R=((v,'side',1-W,hard),('side',v,W,~hard&~up&(W>0)),('side','top',wT,~hard&~up&(W<=0)),('top','side',1-wT,up))
            for a,b,w,keep in R: # two sheets, each seen only where its own view leads
                q=keep.copy();q[:-1]|=keep[1:];q[1:]|=keep[:-1];k=np.flatnonzero(q.any(1))
                if len(k)>1:k=slice(k[0],k[-1]+1);s.addmask(add,Pq[k],a,b,w[k],keep[k],(0*w[k]+L[sl][k,None],s.weft[sl][k]) if c.get('weave') else None)
    def half(s,P):o=s.differ(P.reshape(-1,3)).reshape(P.shape);return P+np.stack([0*o[...,0],o[...,0],o[...,1]],-1)*.6
    def aim(s,P,L,tq): # where the three-quarter picture shows each place of the corner: its camera, then what is left between points that two pictures share
        tail=len(L)-len(s.tail)+1;cols=np.arange(len(L));at=[];to=[]
        for v,k,on in(('side',5,(cols>np.searchsorted(ox:=P[...,0].max(1),300))&(cols<tail+8)),('rear',9,cols>tail-14)):
            Q=P[on][:,::1];m=np.r_[True,np.ptp(Q[...,k],0)[1:]>0];f=LinearNDInterpolator(Q[...,k:k+2].reshape(-1,2),Q[...,:3].reshape(-1,3))
            for x,y,px,py in tq[v]:
                p=f((RM-x) if v=='rear' else x,y)
                if np.isnan(p).any():print(s.id,'no such place',v,x,y);continue
                at.append(p.ravel()*A([1,-1,1]));to.append((px,py))
        W=s.c['wheel'];m=s.c['marks'][1];mir=lambda p:p[:3]*A([1,-1,1]);wb=lambda x:float(np.interp(x,s.OX(s.out[:,1]),(s.out[:,0]-TC)/TS))-4
        far=[((W[0],-wb(W[0]),G-W[2]),m[0]),((W[1],-wb(W[1]),G-W[2]),m[1]),(mir(s.rg1[-1]),m[2]),(s.rg1[-1][:3],m[3]),(mir(s.rg0[-1]),m[4]),(s.rg0[-1][:3],m[5])];at=[p*A([1,-1,1]) for p in s.half(A(at)*A([1,-1,1]))];X=A([*at,*(p*A([1,-1,1]) for p in s.half(A([p for p,_ in far])*A([1,-1,1])))]);Y=A([*to,*(q for _,q in far)]);best=None
        for yaw in(-2.3,-2.6):
            for dist in(700,1200,2000):
                r=least_squares(lambda q:(shoot(cam(q),X)-Y).ravel(),[yaw,.2,dist,1.*dist,*Y.mean(0)],x_scale=[.1,.1,300,300,50,50],loss='soft_l1',f_scale=3)
                if best is None or r.cost<best.cost:best=r
        M=cam(best.x);u=shoot(M,A(at));e=A(to)-u;f=RBFInterpolator(u,e,smoothing=2.,kernel='thin_plate_spline')
        for v,line,seen in tq.get('run',()): # a whole line that both show: each place on it goes to the nearest on the other
            k,on=dict(side=(5,(cols>np.searchsorted(P[...,0].max(1),300))&(cols<tail+8)),rear=(9,cols>tail-14))[v];Q=P[on];g=LinearNDInterpolator(Q[...,k:k+2].reshape(-1,2),Q[...,:3].reshape(-1,3));q=along(line,7);p=g(np.c_[RM-q[:,0] if v=='rear' else q[:,0],q[:,1]]);p=p[~np.isnan(p).any(1)];w=shoot(M,s.half(p)*A([1,-1,1]));z=along(seen,400);n=(w+f(w))[:,None]-z[None];j=np.hypot(n[...,0],n[...,1]).argmin(1);u=np.r_[u,w];e=np.r_[e,z[j]-w]
        s.miss=np.c_[u,u+e,e];f=RBFInterpolator(u,e,smoothing=tq.get('soft',.5),kernel='thin_plate_spline');s.miss=np.c_[s.miss,f(u)-e];return M,f
    def addmask(s,add,P,t,t2,w,keep,pq=None): # only the quads on this side of the handover
        n0=len(s.M);add(P,t,t2,w,pq=pq);q=(keep[:-1,:-1].astype(int)+keep[1:,:-1]+keep[:-1,1:]+keep[1:,1:]);q=q>0 if t in('side','tq') else q>2;z=np.r_[q.ravel(),q.ravel()]
        for i in range(n0,len(s.M)):v,I,a,b,f=s.M[i];s.M[i]=(v,I[z],a,b,f)
    def plain(s,v,I,col=(24,24,30),flags=5):v=A(v);s.M.append((np.concatenate([v,np.broadcast_to(A(col),(len(v),3)),np.zeros((len(v),2))],1).astype(np.float32),A(I).astype(int),0,-1,flags))
    def box(s,x0,x1,b0,b1,z0,z1,col=(24,24,30)):F=A([(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]).astype(int);s.plain([(X,Y,Z) for X in(x0,x1) for Y in(b0,b1) for Z in(z0,z1)],np.r_[F[:,[0,1,2]],F[:,[0,2,3]]],col)
    def pipes(s): # open tubes with a bright lip. oval: wider than high, with flat sides
        for x,y,r,tip in s.c.get('pipe',()):
            z=float(s.lift1(y));b=(x-RM)/s.c['rs'];r=(r+1)/RS;n=20;o=s.out[len(s.out)//2:];tip=min(tip,float(np.interp((abs(b)+r*.6)*TS,o[::-1,0]-TC,s.OX(o[::-1,1]))))+s.c.get('proud',0) # no further out than the bumper above it, unless its sheet has it proud
            a=np.linspace(0,2*np.pi,n+1);ov=s.c.get('oval');e=lambda v:np.sign(v)*np.abs(v)**.55 if ov else v;ring=lambda x,r:np.stack([0*a+x,b+r*(ov or 1)*e(np.cos(a)),z+r*e(np.sin(a))],1);h=np.sin((a[1:]+a[:-1])/2)
            for (x0,r0),(x1,r1),col in(((tip-22,r*.9),(tip-9,r*.94),lambda h:38+14*h),((tip-9,r*.94),(tip-3,r),lambda h:58+26*h),((tip-3,r),(tip,r),lambda h:84+40*h),((tip,r),(tip+.25,r*.79),lambda h:178+34*h),((tip+.25,r*.79),(tip-6,r*.74),lambda h:26-8*h),((tip-6,r*.74),(tip-6,0),lambda h:14)):
                P,Q=ring(x0,r0),ring(x1,r1)
                for i in range(n):g=col(h[i]);s.plain([P[i],P[i+1],Q[i+1],Q[i]],[(0,1,2),(0,2,3)],(g*1.01,g,g*.99+3))
    def plate(s,add,P,b0,b1,t='wside',rim=(20,20,26),shift=(0,0)): # a flat piece cut to its outline in the side view, b0 to b1 thick
        P=A(P);P=np.r_[P,P[:1]];c=P[:-1].mean(0);q=np.linspace(0,1,14)[:,None,None];Q=c+(P[None]-c)*q
        for b,o in((b0,-1),(b1,1)):add(s.pt(Q[...,0],b,G-Q[...,1],side=(Q[...,0]-shift[0],Q[...,1]+shift[1])),t,flags=1)
        n=len(P)
        for sg in(1,-1):v=[(x,sg*b,G-y) for x,y in P for b in(b0,b1)];s.plain(v,[(2*i,2*i+1,2*i+2) for i in range(n-1)]+[(2*i+1,2*i+3,2*i+2) for i in range(n-1)],rim)
    def mirrors(s,add,eye): # a shell cut to its own outline in the front view and rounded off towards it, flat behind, where it wears the rear view
        m=s.c.get('mirror')
        if not m:return
        a,f,d,r=(m[k] for k in('top','front','side','rear'));b0,b1=((e-FM)/s.c['fs']+3 for e in(f[0],f[2])) if eye else ((a[0]-TC)/TS-3,(a[2]-TC)/TS);z0,z1=G-d[3],G-d[1];deep=(d[2]-d[0])*.48;sil=s.V['front'][1];D=nd.distance_transform_edt(sil)
        v,u=np.meshgrid(np.linspace(0,1,int(f[3]-f[1])+3),np.linspace(0,1,int(f[2]-f[0])+3),indexing='ij');t=nd.map_coordinates(D,[f[1]+(f[3]-f[1])*v-BOX['front'][1],f[0]+(f[2]-f[0])*u-BOX['front'][0]],order=1,mode='nearest');t=np.sqrt(1-(1-np.clip((t-.5)/7,0,1))**2)
        for k,e,x,h in(('front',f,-deep*t,1),('rear',r,.4+0*t,min(1,(r[3]-r[1])/RS/((f[3]-f[1])/FS)))):
            n='m'+k;q=[int(np.floor(e[0]))-2,int(np.floor(e[1]))-2,int(np.ceil(e[2]))+2,int(np.ceil(e[3]))+2];o=BOX[k];y0,y1,x0,x1=(w*K for w in(q[1]-o[1],q[3]-o[1],q[0]-o[0],q[2]-o[0]));T=s.T[k][y0:y1,x0:x1].copy();i=s.V[k][1].astype(np.float32);T[...,0]=np.asarray(Image.fromarray(nd.gaussian_filter(i,.5),'F').resize((i.shape[1]*K,i.shape[0]*K),Image.BICUBIC))[y0:y1,x0:x1]>.5
            if n not in s.names:s.names.append(n)
            s.T[n]=T;s.cut[n]=(y0,y1,x0,x1)
            n0=len(s.M)
            for sg in(1,-1):s.patch(np.stack([d[0]+deep+(d[2]-d[0]-deep)*u+x,b0+(b1-b0)*u,z1+(z0-z1)*v*h],-1),(e[0]+(e[2]-e[0])*u-q[0])*K,(e[1]+(e[3]-e[1])*v-q[1])*K,sg,s.names.index(n))
            if s.c.get('tq'):s.sink(n0,lambda y:0*y+z1-(15+(RZ-r[1])/RS),z1-(11+(FZ-f[1])/FS))
    def wing(s,add,g=None,w='w'): # w: which set of textures
        if s.kit and hasattr(s,'gt') and not g:
            s.wing(add,s.gt,'x')
            if s.id!='ae86_k':return
        g=g or s.c.get('wing')
        if s.c.get('stands') and not s.kit:s.stand(s.c['stands']);None
        if s.c.get('hunter'):s.hunter(add)
        if not g:return
        n0=len(s.M)
        if g.get('path'):
            p=A(g['path']);d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,:2],axis=0).T))];t=np.linspace(0,d[-1],70);b,z,xa,xb=(np.maximum(0,PchipInterpolator(d,p[:,k])(t)) for k in range(4));th=PchipInterpolator(d,p[:,4])(t)[:,None] if p.shape[1]>4 else g.get('thick',4.5);T=np.stack([np.gradient(b),np.gradient(z)],1);T=nd.gaussian_filter1d(T,2,axis=0);T/=np.hypot(*T.T)[:,None];nb,nz=-T[:,1],T[:,0] # outward: up on the blade, out on the ends
            u=np.linspace(0,1,12)[None];X=xa[:,None]+(xb-xa)[:,None]*u;sh=th*np.minimum(1,.4+u*3)*np.minimum(1,.55+(1-u)*3);r0,r1=g['rows'];hw=b.max()*TS;r=g['rear'];f=g['front'];B0=b[:,None]+0*u;Z0=z[:,None]+0*u;B1=B0-nb[:,None]*sh;Z1=Z0-nz[:,None]*sh
            E=[A(q) for q in g.get('edge',())];rows=[np.interp(B0*TS,q[:,0]-TC,q[:,1]) for q in E];tp=dict(top=(B0*TS,rows[0]+(rows[1]-rows[0])*u if E else r0+(r1-r0)*np.clip((X-p[0,2])/(p[0,3]-p[0,2]),-1.2,1)),side=(X,G-Z0));up=nz>.75;k=int(np.argmin(up)) if not up.all() and not g.get('flat') else len(b)
            if k:add(s.pt(X[:k+1],B0[:k+1],Z0[:k+1],**{q:tuple(np.broadcast_to(w,X.shape)[:k+1] for w in v) for q,v in tp.items()}),'wtop',flags=1)
            if k<len(b):add(s.pt(X[k:],B0[k:],Z0[k:],**{q:tuple(np.broadcast_to(w,X.shape)[k:] for w in v) for q,v in tp.items()}),'wside',flags=1)
            i=len(s.M);add(s.pt(X,B1,Z1,top=(B0*TS,(rows[0] if E else r0)+2+0*X),side=(X,G-Z0)),g.get('inside','wside'),flags=1)
            if g.get('under'):s.M[i:]=[(np.c_[v,0*v[:,:1]+g['under'],0*v[:,:1]-1e4,0*v[:,:1]].astype(np.float32),*r_) for v,*r_ in s.M[i:]]
            for i,e,k in((-1,r,'rear'),(0,f or r,'front' if f else 'rear')):
                t2=np.linspace(0,1,5)[None];Bq=B0[:,[i]]*(1-t2)+B1[:,[i]]*t2;Zq=Z0[:,[i]]*(1-t2)+Z1[:,[i]]*t2;add(s.pt(0*Bq+X[:,[i]],Bq,Zq,**{k:(Bq*s.c['fs' if k=='front' else 'rs'],np.minimum(e[0]+(z.max()-z)[:,None]*(RS if k=='rear' else FS)+(e[1]-e[0])*t2,g.get('low',9e3)))}),'w'+k,flags=1)
            if g.get('sink'):s.sink(n0,lambda y:0*y+g['sink'])
            s.stands(add,g)
            return
        x0,x1=g['x'];z0,z1=g['z'];h=g['hw']/TS;y=np.linspace(0,1,40)[None];u=np.linspace(0,1,12)[:,None];r0,r1=g['rows'];lift=g.get('lift',5);bow=g.get('bow',0);zc=lambda u,y:lift*(u-.5)+bow*(1-y*y);B=y*h;th=lambda u:(z1-z0)*np.minimum(1,.35+u*3)*np.minimum(1,.5+(1-u)*4)
        sw=g.get('sweep',0);X=x0+(x1-x0)*u+sw*y*y;top=z1+zc(u,y);low=top-th(u)
        tl=dict(top=(y*g['hw'],r0+(r1-r0)*u+sw*.9*y*y));add(s.pt(X,B,top,**tl),w+'top',flags=1)
        for k in('rear','front'): # the edges a wing shows from behind and from in front
            a,b,e=g[k];i=-1 if k=='rear' else 0;t=np.linspace(0,1,5)[:,None];Z=top[i][None]*(1-t)+low[i][None]*t;add(s.pt(0*Z+X[i][None],0*Z+B,Z,**{k:(y*e+0*t,a+(b-a)*t+0*y)}),w+k,flags=1)
        add(s.pt(X,B,low,top=(y*g['hw'],r0+3+(r1-r0-7)*u+sw*.9*y*y)),w+'top',flags=1)
        if g.get('ends'):t=g.get('plate',2.4);s.plate(add,g['ends'],h-t/2,h+t/2,w+'side',shift=g.get('shift',(0,0)))
        s.stands(add,g,w)
    def stands(s,add,g,w='w'):
        for q in g['stays']:
            for P in g['stay']:s.plate(add,P,q/TS-1.4,q/TS+1.4,w+'side',shift=g.get('shift',(0,0)))
    def carbon(s): # woven carbon under lacquer, and the satin black of the stands: the sheet of the Street Hunter wing. Three dots to a unit
        W,H=480,330;Y,X=np.mgrid[0:H,0:W];n=6;w=((X//n+Y//n)%4<2);g=np.where(w,47.,33.)+np.where((X//n-Y//n)%2>0,3,0);o=np.zeros((H,W,5),np.float32);o[...,0]=1;v=Y/90.
        shine=np.interp(v,(0,.1,.22,.34,.5,.8,1),(.75,1.1,2.15,1.7,1.05,.8,.6))*np.interp(np.abs(X-240)/216,(0,.5,.62,.8,1),(1,1.05,1.2,.85,.75));c=np.where((Y<90)[...,None],g[...,None]*shine[...,None]*A([.96,1,1.1]),0)
        lo=(Y>=90)&(Y<150);c[lo]=(g[lo]*.62)[:,None]*A([.96,1,1.1]);st=Y>=150;t=(Y-150)/180.;c[st]=(np.interp(t[st],(0,.12,.3,.55,.8,1),(30,34,42,50,58,66)))[:,None]*A([1,1.02,1.08])
        plate=(X%240>70)&(X%240<200)&(t>.84)&(t<.965);c[plate]=c[plate]*.62+6;edge=plate&~nd.binary_erosion(plate,iterations=3);c[edge]=(92,95,104);o[...,2:]=c;return o
    def patch(s,P,u,v,sg,ti): # a piece with a texture of its own
        n,m=P.shape[:2];Q=P.copy();Q[...,1]*=sg;V=np.concatenate([Q,np.stack([u+0*P[...,0],v+0*P[...,0]],-1),0*Q],-1).reshape(-1,8).astype(np.float32);i=np.arange(n*m).reshape(n,m);a,b,d,e=(x.ravel() for x in(i[:-1,:-1],i[:-1,1:],i[1:,:-1],i[1:,1:]));s.M.append((V,np.r_[np.stack([a,b,d],1),np.stack([b,e,d],1)],ti,-1,1))
    def flares(s): # the wide arches: a band round each opening that stands off the body
        for x in s.c['wheel'][:2]:
            m0,m1,my=s.c['arch'][x>200];wy=s.c['wheel'][2];mm=(m0+m1)/2;h=(m1-m0)/2;t=np.linspace(0,np.pi,60);lo=G-np.interp([m0,m1],s.d['bot'][:,0],s.d['bot'][:,1])+1;v=np.linspace(0,1,14);wide=9.5
            X=mm-(h+v[None]*wide)*(np.sign(np.cos(t))*np.abs(np.cos(t))**(2/2.2))[:,None];Z=G-wy+(wy-my+v[None]*wide)*(np.sin(t)**(2/2.2))[:,None];f=np.linspace(0,1,8)[:-1,None];X=np.concatenate([0*f+X[:1],X,0*f+X[-1:]]);Z=np.concatenate([lo[0]+(Z[:1]-lo[0])*f,Z,Z[-1:]+(lo[1]-Z[-1:])*(f+1/7)])
            B=np.array([[s.skin(a,b) for a,b in zip(p,q)] for p,q in zip(X,Z)]);B=nd.gaussian_filter(B,(1.5,0),mode='nearest')+s.kit*np.interp(v,(0,.12,.8,.93,1),(.9,1,.94,.72,-.1))[None]
            for sg in(1,-1):s.patch(np.stack([X,B,Z],-1),np.linspace(0,239,len(X))[:,None],v[None]*47,sg,s.names.index('flare'))
    def hunter(s,add): # the blade of the high wing, shaped after photographs of the real one: black carbon under lacquer
        n0=len(s.M);g=s.c['hunter'];ti=s.names.index('plainp');hw,z0,z1,x0,x1,bow,th=g['blade'];q=np.linspace(-1,1,96)[:,None];w=np.linspace(0,1,30)[None];zc=z0+(z1-z0)*(1-np.abs(q)**2.2);X=x0+(x1-x0)*w+bow*(1-q*q);k=np.sin(np.pi*np.minimum(w,.999)**.55);up=(w-.35)*g.get('kick',5)-1.6*np.sin(np.pi*w);top=zc+up+k*th*.5;low=zc+up-k*th*.5
        def put(P,shade):
            m,n=P.shape[:2];V=np.concatenate([P,0*P[...,:2]+.5,0*P,(0*P[...,0]+shade)[...,None],P[...,:1],P[...,1:2]],-1).reshape(m*n,11).astype(np.float32);i=np.arange(m*n).reshape(m,n);a,b,d,e=(x.ravel() for x in(i[:-1,:-1],i[:-1,1:],i[1:,:-1],i[1:,1:]));s.M.append((V,np.r_[np.stack([a,b,d],1),np.stack([b,e,d],1)],ti,-1,17))
        gloss=np.interp(w,(0,.08,.2,.36,.6,1),(1.,1.15,1.62,1.25,.95,.8))*np.interp(np.abs(q),(0,.45,.6,.8,1),(1,1.04,1.22,.9,.8))
        if s.c.get('cel'):gloss=0*w+np.where(w<.1,2.6,1.)+0*q
        put(np.stack([X,q*hw+0*w,top],-1),gloss);put(np.stack([X,q*hw+0*w,low],-1),1.+0*w if s.c.get('cel') else .62+.2*w);f=np.linspace(0,1,4)[None];put(np.stack([X[:,[-1]]+f*1.2,q*hw+0*f,top[:,[-1]]+f*g.get('lip',3.2)],-1),2.6 if s.c.get('cel') else 1.35);a,b=g['sink'];s.sink(n0,lambda y:a+(b-a)*np.clip(np.abs(y)/hw,0,1))
    def sink(s,n0,f,g=None): # how much lower the rear drawing has what was added since then
        for i in range(n0,len(s.M)):v,*r=s.M[i];v=np.concatenate([v,np.tile(A([1,-1e4,0])[None],(len(v),1))],1) if v.shape[1]==8 else v;s.M[i]=(np.concatenate([v[:,:11],0*v[:,:1],-f(v[:,1:2]),s.lift[0](v[:,2:3])-v[:,2:3] if g is None else 0*v[:,:1]-g],1).astype(np.float32),*r)
    def ground(s): # the body from above, to stand things on: height at x, b
        nx,nb=140,92;h=np.full((nb,nx),-1.)
        for v,I,t,*_ in s.M[:s.solid]:
            p=v[:,:3];a=p[I];a=a[(a[:,:,0].max(1)>300)&(a[:,:,1].min(1)>-1)]
            if not len(a):continue
            r=np.random.default_rng(3).dirichlet((1,1,1),14);q=np.concatenate([a.reshape(-1,3),(a[:,None]*r[None,...,None]).sum(2).reshape(-1,3)]);i=np.rint(q[:,1]).astype(int);j=np.rint(q[:,0]-300).astype(int);k=(i>=0)&(i<nb)&(j>=0)&(j<nx);np.maximum.at(h,(i[k],j[k]),q[k,2])
        h=nd.grey_closing(h,(3,3));return lambda x,b:nd.map_coordinates(h,[np.abs(b),np.asarray(x)-300],order=1,mode='nearest')
    def stand(s,g): # a solid between its outer and its inner line (rear view: column, row, height in the side view) and its front and rear edge (side view), standing on the body
        c=s.c;p=A(g['stand']);n=g.get('n',110);d=np.r_[0,np.cumsum(np.hypot(np.diff(p[:,0]),np.diff(p[:,1])))];t=np.linspace(0,d[-1],n);q=np.stack([PchipInterpolator(d,p[:,k])(t) for k in range(8)],1);oc,ow,oz,ic,iw,iz,xf,xr=(q[:,k][:,None] for k in range(8))
        w=np.r_[np.linspace(0,.12,7)[:-1],np.linspace(.12,.9,30),np.linspace(.9,1,7)[1:]][None];P=s.P[int(len(s.P)*.8):];f=LinearNDInterpolator(np.c_[(P[...,1]*(1+s.wider(P[...,0],P[...,2]))).ravel(),(s.lift[1](P[...,2])).ravel()],P[...,0].ravel());o_=[np.nan_to_num(f((RM-c1)/c['rs'],15+(RZ-r1)/RS)[:,0],nan=0) for c1,r1 in((oc,ow),(ic,iw))];xr=np.maximum(xr,np.maximum(*o_)[:,None]+g.get('proud',.7)) if g.get('onwall') else xr;X=xf+(xr-xf)*w;lean=A(g['lean']);top=g['fade'];e=np.interp(X,lean[:,0],lean[:,1])*np.clip((top-oz)/(top-oz.min()),0,1);e0,e1=g.get('edge',(9,14));r=1-np.sqrt(np.clip(1-np.clip(np.minimum(w*e0,(1-w)*e1),0,1),0,1)**2)*.72;a,b=.3*(1-r),1-.7*(1-r)
        mix=lambda u,v,k:u+(v-u)*k;F=[]
        for k in(a,b):bd=(RM-mix(oc,ic,k))/c['rs'];z=mix(oz,iz,k)+e;zr=15+(RZ-mix(ow,iw,k))/RS+e*.8*(1-k);F.append((X,bd/(1+s.wider(X,z)),z,bd,zr,mix(oc,ic,k),mix(ow,iw,k)))
        ti=s.names.index;gd=s.ground();out=[]
        def put(P,tx,u,v,shade,f): # P: x, b, z, b and z of the rear drawing
            x,b,z,bd,zr=P;m,k=x.shape;arc=np.concatenate([0*x[:1],np.hypot(np.diff(b,axis=0),np.diff(z,axis=0))]).cumsum(0)
            for sg in(1,-1):
                V=np.stack([x,sg*b,z,u,v,0*x,0*x,0*x,0*x+shade,x,arc+g.get('turn',0),sg*(bd-b),zr-z,s.lift[0](z)-z],-1).reshape(-1,14).astype(np.float32);i=np.arange(m*k).reshape(m,k);A_,B_,D_,E_=(y.ravel() for y in(i[:-1,:-1],i[:-1,1:],i[1:,:-1],i[1:,1:]));s.M.append((V,np.r_[np.stack([A_,B_,D_],1),np.stack([B_,E_,D_],1)],ti(tx),-1,f))
        cel=c.get('cel');cb=17 if g.get('carbon') else 1;B0,B1=BOX['side'],BOX['rear'];su=lambda x:(x-B0[0])*K;sv=lambda z:(G-z-B0[1])*K
        O,I=F;put(O[:5],'wstand',su(X),sv(O[2]),1.,cb)
        put(I[:5],'plains' if cel else 'plainp',0*X+.5,0*X+.5,np.interp(t,*zip(*g['inner']))[:,None] if len(g['inner']) and not cel else 1.,cb)
        for j in(0,-1): # front and rear edge
            k=np.linspace(0,1,6)[None];P=[O[i][:,[j]]*(1-k)+I[i][:,[j]]*k for i in range(5)];col=O[5][:,[j]]*(1-k)+I[5][:,[j]]*k;row=O[6][:,[j]]*(1-k)+I[6][:,[j]]*k
            if cel:put(P,'wrear' if j else 'plainp',(col-B1[0])*K,(row-B1[1])*K,1.,cb);continue
            put(P,'plainp',0*col+.5,0*col+.5,(1.45 if j else 1.2) if cb>1 else (.8 if j else 1.15),cb)
        for j in(0,-1):k=np.linspace(0,1,6)[:,None];P=[O[i][[j]]*(1-k)+I[i][[j]]*k for i in range(5)];put(P,'plainp',0*P[0]+.5,0*P[0]+.5,1. if cel else g.get('cap',1.35),cb)
        # the line where it meets the body, and what it keeps the light from
        ring=[]
        for f in(O,I):
            h=f[2]-gd(f[0],f[1]);on=(h>.15).argmax(0);j=np.arange(h.shape[1]);ok=h[on,j]>.15;ring.append(np.stack([f[0][on,j],f[1][on,j],gd(f[0][on,j],f[1][on,j])],1)[ok])
        loop=np.concatenate([ring[0],ring[1][::-1],ring[0][:1]]);s.loops=getattr(s,'loops',[])+[loop];rod=along(loop,int(np.linalg.norm(np.diff(loop,axis=0),axis=1).sum()/1.2));_=None if g.get('noline') else s.bead(rod+A([0,0,.15]),g.get('line',.42))
        s.under=np.stack([O[0],O[1],O[2]],-1),np.stack([I[0],I[1],I[2]],-1),loop,gd;return O,I
    def bead(s,p,r): # a closed line of ink
        p=np.stack([nd.gaussian_filter1d(p[:,k],1.2,mode='wrap') for k in range(3)],1);n=len(p);T=np.roll(p,-1,0)-np.roll(p,1,0);T/=np.maximum(np.linalg.norm(T,axis=1),1e-6)[:,None];a=np.cross(T,[0,0,1.]);a/=np.maximum(np.linalg.norm(a,axis=1),1e-6)[:,None];b=np.cross(a,T);I=[]
        for i in range(n):
            for k in range(4):j=(i+1)%n;x,y,u,z=4*i+k,4*i+(k+1)%4,4*j+k,4*j+(k+1)%4;I+=[(x,y,u),(y,z,u)]
        for sg in(1,-1):s.plain(np.stack([p+a*r,p+b*r,p-a*r,p-b*r],1).reshape(-1,3)*A([1,sg,1]),I,(22,21,28))
    def shadow(s,dark=.7,touch=.62): # the light comes from above: what lies under a stand is darker, most of all where it touches
        O,I,loop,gd=s.under;X,Y=np.meshgrid(np.arange(300,430,.5),np.arange(0,92,.5));f=lambda P:[tuple(q) for q in np.stack([(P[...,0]-300)*2,P[...,1]*2],-1).reshape(-1,2)]
        def area(k):
            im=Image.new('L',(X.shape[1],X.shape[0]));D=ImageDraw.Draw(im)
            for P in(O,I):
                for i in range(k-1):a,b=f(P[i]),f(P[i+1]);D.polygon(a+b[::-1],fill=1)
            P=np.concatenate([O[:k],I[:k][::-1]]);q=[f(P[:,[j]]) for j in(0,-1)]
            for z in q:D.polygon(z,fill=1)
            return np.asarray(im)>0
        m=area(len(O));foot=area(max(2,int(len(O)*s.c['stands'].get('rests',.3))));dx,db=s.c['stands'].get('cast',(0,1.5));m=nd.shift(m.astype(float),(db*2,dx*2),order=1)>.5;soft=nd.gaussian_filter(m.astype(float),1.1);d=nd.distance_transform_edt(~foot)/2;lit=(1-(1-dark)*soft)*(1-(1-touch)*np.exp(-(d/2.2)**2))
        for i,(v,I_,t,t2,fl) in enumerate(s.M[:s.solid]):
            if v.shape[1]==8 and fl&4:continue
            x,y,z=v[:,0],np.abs(v[:,1]),v[:,2];on=(x>345)&(z>gd(x,y)-5)
            if not on.any():continue
            if v.shape[1]==8:v=np.concatenate([v,np.tile(A([1,-1e4,0])[None],(len(v),1))],1).astype(np.float32)
            k=nd.map_coordinates(lit,[y*2,(x-300)*2],order=1,mode='nearest');v=v.copy();v[:,8]=np.where(on,v[:,8]*k,v[:,8]);s.M[i]=(v,I_,t,t2,fl)
    def skin(s,x,z): # how far out the side is there
        P=s.P;m=np.abs(P[:,-1,1])>40;k=np.flatnonzero(m)[np.argmin(np.abs(P[m,30,0]-x))];return float(np.interp(-z,-P[k,:,2],P[k,:,1]))
    def wheels(s,add):
        fx,rx,wy,wr,rr=s.c['wheel'];s.wo=[]
        for x in(fx,rx):
            O=s.out;m0,m1,my=s.c['arch'][x>200];mm=(m0+m1)/2;h=(m1-m0)/2+.6;t=np.linspace(0,np.pi,30);ax=np.r_[[mm-h]*12,mm-h*np.sign(np.cos(t))*np.abs(np.cos(t))**(2/2.2),[mm+h]*12];lo=G-np.interp([mm-h,mm+h],s.d['bot'][:,0],s.d['bot'][:,1])+.5;az=np.r_[np.linspace(lo[0],G-wy,13)[:-1],G-wy+(wy-my+.6)*np.maximum(np.sin(t),0)**(2/2.2),np.linspace(G-wy,lo[1],13)[1:]]
            bo=np.array([s.skin(p,q) for p,q in zip(ax,az)])-(1.8 if s.c.get('tq') else .15)+s.kit*.85;n=len(ax)
            for sg in(1,-1):s.plain([(X,sg*B,Z) for X,Z,B1 in zip(ax,az,bo) for B in(56,B1)],[(2*i,2*i+1,2*i+2) for i in range(n-1)]+[(2*i+1,2*i+3,2*i+2) for i in range(n-1)])
            b=float(np.interp(x,s.OX(O[:,1]),(O[:,0]-TC)/TS))-4+s.kit*.85;s.wo.append(b);a=np.linspace(0,2*np.pi,49)[:,None];r=np.linspace(0,wr,9)[None];add(s.pt(x+r*np.cos(a),b,G-wy+r*np.sin(a)),'wside',flags=1)
            e=np.arange(48);w_=a[:-1,0]
            for sg in(1,-1):s.plain(np.r_[[(x,sg*(b-5),G-wy)],np.stack([x+(wr-1)*np.cos(w_),0*w_+sg*(b-5),G-wy+(wr-1)*np.sin(w_)],1)],np.stack([0*e,e+1,(e+1)%48+1],1)) # not to be seen from inside
            w=np.linspace(0,24*s.broad,4)[None];add(s.pt(x+wr*np.cos(a)+0*w,b-w+0*a,G-wy+wr*np.sin(a)+0*w,side=(x+(wr-3)*np.cos(a)+0*w,wy-(wr-3)*np.sin(a)+0*w)),'wside',flags=1)
    def hollow(s): # in the picture of the corner the wheel is drawn too: there the model's own wheel is to be seen
        x,wy,wr=(s.c['wheel'][k] for k in(1,2,3));M=s.shot[0];T=s.T['tq'];H,W=T.shape[:2];Y,X=np.mgrid[0:H,0:W];b0=90.;h=np.linalg.inv(np.stack([M[:,0],M[:,2],M[:,3]-M[:,1]*b0],1));q=h@np.stack([(X.ravel()+.5)/K+BOX['tq'][0],(Y.ravel()+.5)/K+BOX['tq'][1],np.ones(H*W)]);x1=(q[0]/q[2]).reshape(H,W);z1=(q[1]/q[2]).reshape(H,W);r=np.hypot(x1-x,z1-(G-wy))/wr
        p=T[...,1]>.5;T[...,0]=np.where(~p&(nd.distance_transform_edt(~p)>1.6*K)&(r<1.3)&(x1<x+1.22*wr),0,T[...,0]);t=s.c['tq'].get('flat')
        if t:x0,y0,x2,y2,c=t;m=~p&(T[...,2:].max(-1)>34)&(X>=(x0-BOX['tq'][0])*K)&(X<(x2-BOX['tq'][0])*K)&(Y>=(y0-BOX['tq'][1])*K)&(Y<(y2-BOX['tq'][1])*K);T[m,2:]=c
        for z in s.c['tq'].get('clean',()): # lines that belong to the foot of the wing, which draws its own
            m=poly([((x-BOX['tq'][0])*K,(y-BOX['tq'][1])*K) for x,y in z],W,H,0,0);ok=T[...,1]>.5;ix=nd.distance_transform_edt(~ok,return_distances=False,return_indices=True);m&=~ok&(T[...,2:].max(-1)<90);T[m]=T[ix[0][m],ix[1][m]]
    def differ(s,p): # how far the rear and the front drawing have a place from where the side and the top drawing have it: out, up (rear) and up (front)
        o=np.zeros((len(p),3))
        if not s.c.get('tq'):return o
        x,y,z=p.T;o[:,0]=y*s.wider(x,z);o[:,1]=s.lift[1](z)-z;o[:,2]=s.lift[0](z)-z;o[:,0]+=np.sign(y)*s.pane(x,np.abs(y),z);return o+s.foot(x,np.abs(y),z)[:,None]*A([0,1,0])
    def pane(s,x,b,z): # the sides of the rear glass stand where the rear drawing has them
        E=s.c['rear'].get('pane')
        if not E:return 0*x
        E=A([(15+(RZ-r)/RS,e) for e,r in E])[::-1];r=s.rail[2];c=s.crest[1];o=np.argsort(r[:,0]);r=r[o];bg=np.interp(x,r[:,0],r[:,1]);to=np.interp(s.lift[1](np.interp(x,r[:,0],r[:,2])),E[:,0],E[:,1]);bc=np.interp(x,c[:,0],c[:,1]);return np.minimum(0,to-bg)*np.where(b<bg,b/bg,np.clip((bc-b)/np.maximum(bc-bg,1),0,1))*(x>r[0,0])*(x<r[-1,0]+4)*(z>80)
    def foot(s,x,b,z): # the edge of the boot stands in front of the foot of the rear glass: from behind it hides it, and the corner of the glass is as round as it is drawn there
        F=s.c['rear'].get('foot')
        if not F:return 0*x
        F=A([(e,15+(RZ-r)/RS) for e,r in F]);g=s.rg0;t=s.tail[::-1];o=np.argsort(t[:,1]);t=t[o];xg,zg=(np.interp(b,g[:,1],g[:,k]) for k in(0,2));tx,tz=(np.interp(b,t[:,1],t[:,k]) for k in(0,2));y=np.where(b<F[0,0],np.minimum(s.lift[1](tz)-1,F[0,1]+(F[0,0]-b)*.1),np.interp(b,F[:,0],F[:,1]))-s.lift[1](zg)
        x0=s.rg1[0,0];w=np.where(x<xg,np.clip((x-x0)/(xg-x0),0,1)**2,np.clip((tx-x)/np.maximum(tx-xg,1),0,1)**.6);return y*w*np.clip((F[-1,0]+4-b)/4,0,1)*(z>78)
    def wider(s,x,z):e=s.tail[0];t=np.clip((x-s.crest[2][0,0]+10)/20,0,1);q=np.clip((z-50)/(e[2]-50),0,1);return (e[9]/s.c['rs']/e[1]-1)*t*t*(3-2*t)*(.7*(1-np.sqrt(1-q*q))+.3*q**1.3)
    def wears(s): # the drawings the panels wear
        if not s.bare:return [s.T[n] for n in s.names]
        import carbon,hashlib;from concurrent.futures import ProcessPoolExecutor as E
        k=[(n,hashlib.md5(s.T[n].tobytes()).digest()) for n in s.names];new=[q for q in k if q not in s.worn]
        if new:
            with E(4) as e:s.worn.update(zip(new,e.map(carbon.dress,[s.T[n] for n,_ in new],[n for n,_ in new],[K]*len(new),[s.cut.get(n) for n,_ in new])))
        return [s.worn[q] for q in k]
    def arrays(s):
        v=[];f=[];n=0
        for a,I,t,t2,fl in s.M:v.append(a);f.append(np.c_[I+n,np.full(len(I),t),np.full(len(I),t2),np.full(len(I),fl)]);n+=len(a)
        w=[np.concatenate([a,np.tile(A([1,-1e4,0])[None],(len(a),1))],1) if a.shape[1]==8 else a for a in v];w=[np.concatenate([a,s.differ(a[:,:3])],1) if a.shape[1]==11 else a for a in w];return np.concatenate(w).astype(np.float32),np.concatenate(f).astype(np.int32)
TMP=tempfile.mkdtemp(prefix='sheet-');atexit.register(shutil.rmtree,TMP,True);EXE=None
def draw(car,cams,W,H,ss=4,dark=34,gap=9,ink=.3,rim=1,tow=2.):
    global EXE
    if car.bare:dark=13;tow=-2.1 # the car in bare carbon: its drawings hold the colours, tools/carbon.py
    if not EXE:EXE=TMP+'/r';subprocess.check_call(['g++','-O3','-march=native','-ffast-math','-o',EXE,ROOT+'/tools/sheetcar.cpp'])
    v,f=car.arrays();v=np.concatenate([v[:,:3],v[:,3:]],1)
    with open(TMP+'/in','wb') as q:
        q.write(struct.pack('8i4f',len(v),len(f),len(car.names),len(cams),W,H,ss,int(tow*100),dark,gap,ink,rim))
        for t in car.wears():q.write(struct.pack('2i',t.shape[1],t.shape[0]));q.write(t.tobytes())
        q.write(v.tobytes());q.write(f.tobytes());q.write(np.array(cams,np.float32).tobytes())
    subprocess.check_call([EXE,TMP+'/in',TMP+'/out']);return np.fromfile(TMP+'/out',np.uint8).reshape(len(cams),H,W,4)
DIMS=None
def dims(id):
    global DIMS;id=id.replace('_c','')
    if DIMS is None:DIMS=json.loads(subprocess.check_output(['node','-e',"import('"+ROOT+"/js/dims.js').then(m=>{const o={};for(const k in m.DIM)o[k]={...m.DIM[k],s:m.spriteScale(k),U:m.U,WIDE:m.WIDE};console.log(JSON.stringify(o))})"]))
    return DIMS[id]
SETS=dict(cars=dict(n=96,w=132,h=132,x=56,y=67,k=3,tilt=.62),garage=dict(n=32,w=204,h=216,x=88,y=120,k=2,z=2.5/1.6,tilt=.86),podium=dict(n=64,w=200,h=112,x=100,y=78,k=2,z=2,tilt=.95,squash=.31,shadow=0))
LIGHT=None
def render(car,st,frames=None,mul=1,**o):
    global LIGHT
    if LIGHT is None:LIGHT=json.loads(subprocess.check_output(['node','-e',"import('"+ROOT+"/tools/vox.mjs').then(m=>console.log(JSON.stringify([...m.L])))"]))
    d=dims(car.id);k=st['k'];U=d['len']/400*d['U']*d['s']*st.get('z',1)*k*mul;t=st['tilt'];q=st.get('squash',1);X,Y=st['x']*k,st['y']*k;l=LIGHT;C=[]
    for a in(range(st['n']) if frames is None else frames):
        w=2*np.pi*a/st['n'];c,n=np.cos(w),np.sin(w);e=np.array([-t*n,t*c,q])/np.hypot(t,q);C.append([-U*c,-U*n,0,U*c*214+X,-U*q*n,U*q*c,-U*t,U*q*n*214+Y,0,0,0,1,*e,0,*e,0,*([-U*c,-U*n,-U*l[0]/l[2],U*c*214+X,-U*q*n,U*q*c,-U*q*l[1]/l[2],U*q*n*214+Y] if st.get('shadow',1) else [0]*8)])
    return draw(car,C,st['w']*k,st['h']*k,**o)
def heights(car): # the body without wing and mirrors from above, on a grid of 2 units: decals and lights lie on it
    nx,ny=211,104 if car.broad==1 else 116;h=np.zeros((ny,nx))
    for v,I,*_ in car.M[:car.solid]:
        p=v[:,:3];a=p[I];q=np.concatenate([a.reshape(-1,3),*((a*A(w)[None,:,None]).sum(1) for w in((.5,.5,0),(0,.5,.5),(.5,0,.5),(1/3,1/3,1/3)))]);i=np.clip(((q[:,1]+ny)/2).astype(int),0,ny-1);j=np.clip(((q[:,0]+2)/2).astype(int),0,nx-1);np.maximum.at(h,(i,j),q[:,2])
    return nd.grey_closing(np.pad(h,2),(3,3))[2:-2,2:-2][:,::-1],(214-(-2+nx)) # columns run forward
def pack(car,name):
    st=SETS[name];up=24*(name=='podium');st={**st,'h':st['h']+up,'y':st['y']+up};a=render(car,st);n=len(a);d=dims(car.id);A_=a[...,3];paint=(A_==255)&(a[...,1]==0)&(a[...,0]>0);solid=(A_==255)&~paint;ink=solid&(a==np.array([15,13,19,255],np.uint8)).all(-1);col=solid&~ink
    pv=a[paint][:,0].astype(int)*2+(a[paint][:,2]==255);lv=np.unique(pv);half=(A_>0)&(A_<255);pal=[(0,0,0,0),(0,0,0,int(A_[half][0]) if half.any() else 1),(5,6,7,255) if car.bare else (15,13,19,255)]+[(int(l>>1),0,255 if l&1 else int(l>>1),255) for l in lv];room=240 if car.bare else min(140,253-len(lv))
    c=a[col][:,:3];im=Image.fromarray(c[np.random.default_rng(1).choice(len(c),min(len(c),400000),False)].reshape(-1,1,3));q=im.quantize(room,Image.Quantize.MEDIANCUT,kmeans=3);p=np.array(q.getpalette()[:room*3],np.uint8).reshape(-1,3);p=np.maximum(p,1)
    if car.c.get('band'): # those whites keep their exact place in the palette
        for w in WHITES:p[np.abs(p-w).sum(1).argmin()]=w
    from scipy.spatial import cKDTree
    ix=np.zeros(A_.shape,np.uint8);ix[half]=1;ix[ink]=2;t=np.zeros(512,np.uint8);t[lv]=np.arange(len(lv))+3;ix[paint]=t[pv];ix[col]=cKDTree(p).query(c)[1]+len(pal);pal+=[(*map(int,x),255) for x in p]
    box=[];px=[]
    for f in ix:
        ys=np.flatnonzero(f.any(1));xs=np.flatnonzero(f.any(0));x0,x1,y0,y1=xs[0],xs[-1]+1,ys[0],ys[-1]+1;assert x0>0 and y0>0 and x1<f.shape[1] and y1<f.shape[0],(car.id,name,'does not fit its cell',x0,y0,x1,y1);box.append((x0,y0-up*st['k'],x1-x0,y1-y0));px.append(f[y0:y1,x0:x1].tobytes())
    mm=d['len']/400;W=car.c['wheel'];u=mm*d['U'];h,mid=heights(car);ht=np.round(h*u*12);assert ht.max()<256 # u: game units to one of ours
    head=struct.pack('8H',n,len(pal),*[int(w*mm/d['WIDE']) for w in car.wo],*[int((x-14)*mm) for x in W[:2]],int((G-W[2])*mm),int(W[4]*mm))+struct.pack('2H2f',h.shape[1],h.shape[0],2*u,mid*u)
    z=zlib.compress(head+np.array(pal,np.uint8).tobytes()+np.array(box,np.int16).tobytes()+ht.astype(np.uint8).tobytes()+b''.join(px),9);os.makedirs(f'{ROOT}/assets/hd/{name}',exist_ok=True);open(f'{ROOT}/assets/hd/{name}/{car.id}.bin','wb').write(z);print(car.id,name,len(z)//1024,'KB',flush=True)
if __name__=='__main__':
    car=Car(sys.argv[1]).build()
    for n in sys.argv[2:] or [*SETS]:pack(car.build(n=='podium'),n)
