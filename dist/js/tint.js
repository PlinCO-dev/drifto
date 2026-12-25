// Turns one paint colour into the light-to-dark ramp an artist would mix: shadows lean warm for warm paints and
// cool for cool ones, highlights go paler. Index = brightness step stored in the sprite, 122 = the paint itself.
const toHsl=([r,g,b])=>{r/=255;g/=255;b/=255;const M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m,l=(M+m)/2;let h=0;if(d)h=M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4;return[h*60,d?d/(1-Math.abs(2*l-1)):0,l]};
const toRgb=([h,s,l])=>{h=(h+360)%360;const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(h/60%2-1)),m=l-c/2,q=[[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][h/60|0];return q.map(v=>Math.round((v+m)*255))};
export function tint(rgb){const[h,s,l]=toHsl(rgb),grey=s<.18||l>.93,target=grey?0:h<75?-1:h<165?1:h<265?.5:h>330?-.35:.4;
  return Array.from({length:256},(_,v)=>{const t=v/122;if(t<=1){const d=1-t;if(grey)return toRgb([228,.10+.16*d,l*(t**.82)]);return toRgb([h+target*d*(h<75?Math.min(34,h*.75):26),Math.min(1,s*(1+.12*d)),l*(t**.86)])}
    const u=Math.min(1,(t-1)/.85);return toRgb([h+(h<75&&!grey?6*u:0),s,l+(.97-l)*u*(l>.8?.9:.62)])})}
