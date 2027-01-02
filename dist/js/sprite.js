// Car art as numbers: a palette plus one byte per pixel. It is read from the PNG file itself, never back from a canvas,
// because browsers that guard against fingerprinting (Firefox above all) scramble canvas read-back.
export async function png(b,rgba){const v=new DataView(b),u=new Uint8Array(b);let w,h,pl,al,at=8;const z=[];
  while(at<b.byteLength){const n=v.getUint32(at),t=String.fromCharCode(...u.subarray(at+4,at+8)),d=u.subarray(at+8,at+8+n);if(t==='IHDR'){w=v.getUint32(at+8);h=v.getUint32(at+12);if(d[8]!==8||d[9]!==(rgba?6:3)||d[12])throw Error('unexpected kind of image')}else if(t==='PLTE')pl=d;else if(t==='tRNS')al=d;else if(t==='IDAT')z.push(d);at+=12+n}
  const raw=new Uint8Array(await new Response(new Blob(z).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()),B=rgba?4:1,ix=new Uint8Array(w*h*B),pal=[],L=w*B;
  for(let y=0;y<h;y++){if(raw[y*(L+1)])throw Error('filtered');ix.set(raw.subarray(y*(L+1)+1,(y+1)*(L+1)),y*L)}
  if(rgba)return{w,h,px:ix};
  for(let i=0;i<pl.length/3;i++)pal.push([pl[i*3],pl[i*3+1],pl[i*3+2],al?.[i]??255]);return{w,h,pal,ix}}
// for old browsers without DecompressionStream
async function viaCanvas(src,rgba){const i=await new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>no(new Error('missing '+src));i.src=src}),c=document.createElement('canvas'),w=c.width=i.width,h=c.height=i.height,g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);
  const D=g.getImageData(0,0,w,h).data;if(rgba)return{w,h,px:D};const px=new Uint32Array(D.buffer),m=new Map(),ix=new Uint8Array(w*h);px.forEach((p,j)=>{let k=m.get(p);if(k===undefined)m.set(p,k=Math.min(255,m.size));ix[j]=k});return{w,h,ix,pal:[...m.keys()].slice(0,256).map(p=>[p&255,p>>8&255,p>>16&255,p>>>24])}}
export async function loadSprite(src,rgba){let b;for(let k=0;k<2&&!b;k++)try{const r=await fetch(src);if(r.ok)b=await r.arrayBuffer()}catch{} // one retry: phones drop requests
  try{if(b)return await png(b,rgba)}catch{}return viaCanvas(src,rgba)}
