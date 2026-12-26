import zlib from 'node:zlib'; import fs from 'node:fs';
const T=new Uint32Array(256).map((_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
const crc=b=>{let c=~0;for(const x of b)c=T[(c^x)&255]^(c>>>8);return ~c>>>0};
const chunk=(t,d)=>{const b=Buffer.alloc(12+d.length);b.writeUInt32BE(d.length);b.write(t,4,'latin1');d.copy(b,8);b.writeUInt32BE(crc(b.subarray(4,8+d.length)),8+d.length);return b};
// up to 256 colours: a palette image, which js/sprite.js can read without a canvas
export function writePNG(file,w,h,rgba){
  const px=new Uint32Array(rgba.buffer.slice(rgba.byteOffset,rgba.byteOffset+w*h*4)),pal=new Map(),ix=Buffer.alloc((w+1)*h);let few=true;
  for(let i=0;i<px.length&&few;i++){let k=pal.get(px[i]);if(k===undefined){k=pal.size;if(k>255)few=false;pal.set(px[i],k)}ix[(i/w|0)*(w+1)+1+i%w]=k}
  if(few){const ih=Buffer.alloc(13);ih.writeUInt32BE(w);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=3;const c=[...pal.keys()];
    fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('PLTE',Buffer.from(c.flatMap(v=>[v&255,v>>8&255,v>>16&255]))),chunk('tRNS',Buffer.from(c.map(v=>v>>>24))),chunk('IDAT',zlib.deflateSync(ix,{level:9})),chunk('IEND',Buffer.alloc(0))]));return}
  const raw=Buffer.alloc((w*4+1)*h);
  for(let y=0;y<h;y++)Buffer.from(rgba.buffer,rgba.byteOffset+y*w*4,w*4).copy(raw,y*(w*4+1)+1);
  const ih=Buffer.alloc(13);ih.writeUInt32BE(w);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=6;
  fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]));
}
