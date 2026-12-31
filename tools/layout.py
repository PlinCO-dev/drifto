# Lays a reference sheet out the way tools/sheetcar.py reads it: front, side, rear and top view each in its own place and to one scale.
#   python3 tools/layout.py ID SHEET   writes tools/sheets/ID.jpg
# Numbers are places on the sheet as it was drawn. side: nose, tail, roof, ground. front rear: middle, half width, roof, ground. top: nose, tail, middle, half width, and whether it points left or up.
import sys,os
import numpy as np
from PIL import Image
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G,TC,TS,FM,FG,FS,RM,RG,RS=651.,647.,.8925,215.5,360.1,2.19,215.,1115.5,2.165
# warp: (distance from the middle on the page, in the drawing), where a view has its stripes narrower than the top view has them
# len and wid as in js/dims.js. slim: how much of its width it is drawn at
AT=dict(
 evo6=dict(size=(4350,1770),side=(621,1394,15,280),front=(276,181,15,281),rear=(282,176,315,602),top=(26,706,831,152,'left')),
 gc8=dict(size=(4365,1770),side=(666,1463,10,286),front=(326,184,11,284),rear=(325,185,315,594),top=(27,706,820,162,'left')),
 ant10=dict(wide=1.07,size=(4420,1755),side=(932,1529,195,405),front=(213,188,187,434),rear=(828,215,641,916),top=(449,991,1297,141,'up')),
 fox=dict(size=(4562,1735),side=(69,735,387,612),front=(389,177,65,325),rear=(186,153,710,952),top=(371,907,829,123,'left')),
 z28=dict(rwarp=((0,0),(19,24),(69,77),(120,122),(300,300)),size=(4724,1880),side=(37,841,379,632),front=(269,200,35,314),rear=(740.5,199.5,42,314),top=(309,957,1035,146,'up')),
 c6=dict(size=(4460,1928),side=(90,901,410,650),front=(266,201,90,345),rear=(754,191,89,344),top=(981,1507,227,127,'left')),
 viper=dict(fwarp=((0,0),(12.5,8),(52.4,45.7),(66,66),(300,300)),rwarp=((0,0),(12.5,4),(52.4,42),(63,61),(300,300)),size=(4488,1923),slim=.9,side=(649,1080,38,181),front=(155.5,108,43,183),rear=(160,111,197,333),top=(1114,1503,95.5,85,'left')),
 s550=dict(span=1.13,over=4,size=(4784,1916),side=(650,1087,383,520),front=(162,106,392,526),rear=(162.5,106,535,676),top=(1115,1503,443,78,'left')),
 hcat=dict(span=1.12,over=4,size=(5021,1923),side=(644,1092,730,868),front=(168,109,738,871),rear=(168,111,877,1016),top=(1113,1503,789,81,'left')))
def lay(id,sheet):
    a=AT[id];whole=Image.open(sheet).convert('RGB');out=Image.new('RGB',(864,1152),'white');n,t,r,g=a['side'];k=400/(t-n);H=(g-r)*k;hb=a['size'][1]/a['size'][0]*200*a.get('slim',1)
    wide=a.get('wide',1.24)
    def put(box,ax,bx,ay,by,see,turn=None,warp=None,mid=0): # see: the part of the sheet that belongs to this view
        im=Image.new('RGB',whole.size,'white');see=tuple(round(v) for v in see);im.paste(whole.crop(see),see[:2])
        # # sheet x = ax*X+bx
        x0,y0,x1,y1=box;w,h=x1-x0,y1-y0;m=4;W,h2=w*m,h*m
        q=(0,ay/m,ay*y0+by,ax/m,0,ax*x0+bx) if turn else (ax/m,0,ax*x0+bx,0,ay/m,ay*y0+by)
        p=im.transform((W,h2),Image.AFFINE,q,Image.BICUBIC,fillcolor='white').resize((w,h),Image.LANCZOS);out.paste(p,(x0,y0))
        if warp:
            q=np.asarray(out).copy();X=np.arange(x0,x1)-mid;e=np.array(warp,float);u=mid+np.sign(X)*np.interp(np.abs(X),e[:,0],e[:,1]);i=np.clip(np.floor(u).astype(int),0,862);f=(u-i)[None,:,None];q[y0:y1,x0:x1]=np.rint(q[y0:y1][:,i]*(1-f)+q[y0:y1][:,i+1]*f);out.paste(Image.fromarray(q))
    f,fw,fr,fg=a['front'];s=fw/(hb*1.87);v=(fg-fr)/(H*FS);put((0,45,440,363),s,f-FM*s,v,fg-FG*v,(f-fw*wide,fr-a.get('over',7),f+fw*wide,fg+2),None,a.get('fwarp'),FM)
    put((0,490,440,653),1/k,n-15/k,1/k,g-G/k,(n-7,r-7,t+12,g+2))
    f,fw,fr,fg=a['rear'];s=fw/(hb*1.87);v=(fg-fr)/(H*RS);put((0,800,440,1118),s,f-RM*s,v,fg-RG*v,(f-fw*wide,fr-a.get('over',7),f+fw*wide,fg+2),None,a.get('rwarp'),RM)
    n,t,c,w,way=a['top'];s=w/(hb*TS);v=(t-n)/356.;m=w*a.get('span',1.2)
    if way=='up':put((540,775,756,1150),s,c-TC*s,v,n-784*v,(c-m,n-6,c+m,t+6))
    else:put((540,775,756,1150),-s,c+TC*s,v,n-784*v,(n-6,c-m,t+6,c+m),1)
    return out,H,hb
if __name__=='__main__':
    o,H,hb=lay(*sys.argv[1:]);o.save(f'{ROOT}/tools/sheets/{sys.argv[1]}.jpg',quality=96,subsampling=0);print(sys.argv[1],'height %.1f half width %.1f'%(H,hb))
