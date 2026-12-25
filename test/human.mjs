// The clumsy human stand-in: on/off keys, a decision every 120 ms on 160 ms old information, a little anticipation.
export function human(T,wrap,DT){const hist=[];let next=0,hb=0,t=0,inp={steer:0,gas:1,brake:0,hb:false,dig:true};
  return car=>{t+=DT;hb-=DT;hist.push([car.x,car.y,car.a,car.spd,car.vx,car.vy,car.i,car.w]);if(hist.length>19)hist.shift();if(t<next)return inp;next=t+.12;
    const[x0,y0,a0,v,vx,vy,i,w]=hist[0],x=x0+vx*.16,y=y0+vy*.16,a=a0+w*.2,j=T.I(i+5+Math.round(v/T.d*.33)),va=v>60?Math.atan2(vy,vx)+w*.08:a,e=wrap(Math.atan2(T.y[j]-y,T.x[j]-x)-(va*.6+(va+wrap(a-va))*.4)),k=Math.abs(T.k[T.I(i+Math.round(v/T.d*.4))]);
    if(k>1/200&&v>200&&hb<-1.2)hb=.2;const lim=Math.sqrt(620/Math.max(k,1e-4))*Math.sqrt(T.c.grip||1)*1.12;
    return inp={steer:e>.13?1:e<-.13?-1:0,dig:true,gas:v>lim+25?0:1,brake:v>lim+60?1:0,hb:hb>0}}}
