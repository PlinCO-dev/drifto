// Pictures for the Boss settings: any PNG, WebP or JPEG in, the game's own kind of PNG out (a palette and one byte a pixel, rows unfiltered,
// as js/sprite.js reads them). The counting and packing have no DOM, so test/mods.mjs can run them.
const CRC=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^n>>>1:n>>>1;return n});
const crc=u=>{let c=~0;for(const b of u)c=CRC[(c^b)&255]^c>>>8;return~c>>>0};
const chunk=(type,d)=>{const u=new Uint8Array(d.length+12),v=new DataView(u.buffer);v.setUint32(0,d.length);for(let i=0;i<4;i++)u[4+i]=type.charCodeAt(i);u.set(d,8);v.setUint32(8+d.length,crc(u.subarray(4,8+d.length)));return u};
export async function toPng({w,h,pal,ix}){const raw=new Uint8Array((w+1)*h);for(let y=0;y<h;y++)raw.set(ix.subarray(y*w,(y+1)*w),y*(w+1)+1);
  const z=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()),head=new Uint8Array(13),v=new DataView(head.buffer);v.setUint32(0,w);v.setUint32(4,h);head[8]=8;head[9]=3;
  const L=[new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('PLTE',Uint8Array.from(pal.flatMap(c=>c.slice(0,3)))),chunk('tRNS',Uint8Array.from(pal.map(c=>c[3]))),chunk('IDAT',z),chunk('IEND',new Uint8Array(0))],u=new Uint8Array(L.reduce((a,b)=>a+b.length,0));let at=0;for(const b of L){u.set(b,at);at+=b.length}return u}
// At most `most` colours. paint: keep the colours that stand for the car's paint (green 0) and its second colour (red 0) apart from the rest.
export function reduce(px,w,h,most,paint){const n=w*h,P=new Uint32Array(n),count=new Map();
  for(let i=0;i<n;i++){const q=i*4,a=px[q+3];let r=px[q],g=px[q+1],b=px[q+2],k;
    if(a<8)k=0;else k=((a>247?255:a)<<24|b<<16|g<<8|r)>>>0;P[i]=k;count.set(k,(count.get(k)||0)+1)}
  const to=new Map(),pal=[],add=c=>{pal.push(c);return pal.length-1},un=k=>[k&255,k>>8&255,k>>16&255,k>>>24];
  if(count.size<=most)for(const k of count.keys())to.set(k,add(un(k)));
  else{const rest=[],steps=new Map();to.set(0,add([0,0,0,0]));
    for(const[k,c]of count){if(!k)continue;const[r,g,b,a]=un(k);if(paint&&a>247&&(g===0||r===0)){const s=g===0?'p'+(r>>2):'s'+(g>>2);let i=steps.get(s);if(i===undefined)steps.set(s,i=add(g===0?[Math.min(255,(r>>2)*4+2),0,0,255]:[0,Math.min(255,(g>>2)*4+2),0,255]));to.set(k,i)}else rest.push([un(k),c,k])}
    // median cut: split the box with the widest spread, weighed by how much of the picture it covers
    const boxes=rest.length?[rest]:[],span=B=>{let best=[0,0],N=0;for(const q of B)N+=q[1];for(let d=0;d<4;d++){let lo=255,hi=0;for(const q of B){lo=Math.min(lo,q[0][d]);hi=Math.max(hi,q[0][d])}if(hi-lo>best[0])best=[hi-lo,d]}return[best[0]*Math.sqrt(N),best[1]]},S=boxes.map(span),room=Math.max(1,most-pal.length);
    while(boxes.length<room){let k=0;for(let i=1;i<S.length;i++)if(S[i][0]>S[k][0])k=i;if(!S[k]?.[0])break;const B=boxes[k],d=S[k][1];B.sort((a,b)=>a[0][d]-b[0][d]);let N=0,t=0,m=0;for(const q of B)N+=q[1];while(m<B.length-1&&t+B[m][1]<=N/2)t+=B[m++][1];m=Math.max(1,m);while(m<B.length&&m>1&&B[m][0][d]===B[m-1][0][d])m--;boxes[k]=B.slice(0,m);boxes.push(B.slice(m));S[k]=span(boxes[k]);S.push(span(boxes.at(-1)))}
    for(const B of boxes){let N=0;const s=[0,0,0,0];for(const[c,n]of B){N+=n;for(let d=0;d<4;d++)s[d]+=c[d]*n}const c=s.map(v=>Math.round(v/N));if(paint&&c[3]>247){c[0]=Math.max(1,c[0]);c[1]=Math.max(1,c[1])}const i=add(c);for(const q of B)to.set(q[2],i)}}
  return{w,h,pal,ix:Uint8Array.from(P,k=>to.get(k))}}
// ---- in the browser ----
export const b64=u=>{let t='';for(let i=0;i<u.length;i+=8192)t+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(t)};
let honest;
// fit: scale it to this many pixels square. Answers {w,h,px}
export async function open(file,fit){let im;try{im=await createImageBitmap(file,{colorSpaceConversion:'none',premultiplyAlpha:'default'})}catch{throw Error(`${file.name||'The file'} is not a picture this browser can open. Use PNG, WebP or JPEG`)}
  const w=fit||im.width,h=fit||im.height;if(im.width>4096||im.height>4096)throw Error('That picture is bigger than 4096 pixels. Make it smaller first');const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});
  // some private browsing modes hand back scrambled pixels: find out with a colour that is known
  if(honest===undefined){g.fillStyle='#4a8c2e';g.fillRect(0,0,8,8);const d=g.getImageData(0,0,8,8).data;honest=d.every((v,i)=>v===[74,140,46,255][i%4]);g.clearRect(0,0,8,8)}
  if(!honest)throw Error('This browser scrambles pictures to guard against tracking. Use Chrome, Edge or Safari for this');
  g.imageSmoothingQuality='high';g.imageSmoothingEnabled=im.width!==w||im.height!==h;g.drawImage(im,0,0,w,h);return{w,h,from:[im.width,im.height],px:g.getImageData(0,0,w,h).data}}
