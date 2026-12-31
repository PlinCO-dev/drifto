// The proof: every model from exactly where its three-quarter drawing was made, beside the drawing and laid over it.
//   node tools/cars3d/match.mjs [out folder] [car ids]      left: drawing, middle: model, right: where the two differ (dark)
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {createRequire} from 'node:module';
const root=path.resolve(new URL('../..',import.meta.url).pathname),out=path.resolve(process.argv[2]||'/tmp/cars3d'),ids=process.argv.slice(3);fs.mkdirSync(out,{recursive:true});
const {chromium}=createRequire(import.meta.url)('playwright');
const all=ids.length?ids:fs.readdirSync(root+'/models').filter(f=>f.endsWith('.glb')).map(f=>f.slice(0,-4));
const mime={'.js':'text/javascript','.html':'text/html','.jpg':'image/jpeg','.glb':'model/gltf-binary','.json':'application/json'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);if(u==='/blank'){r.setHeader('content-type','text/html');return r.end('<!doctype html>')}const f=path.join(root,u);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end()}r.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f))}).listen(0);
const br=await chromium.launch(),pg=await br.newPage();let bad=0;pg.on('pageerror',e=>{bad=1;console.error(String(e))});await pg.goto(`http://localhost:${srv.address().port}/blank`);
for(const id of all){const [png,off]=await pg.evaluate(async id=>{const{createStage}=await import('/js/car3d.js');
  const h=await(await fetch(`/tools/cars3d/cameras/${id}.json`)).json(),[yaw,pitch,D,f,cx,cy]=h.camera,[x,y,w,t]=h.box,k=3;
  // a canvas centred on the drawing's own centre of view, large enough to hold the whole drawing
  const a=2*Math.max(cx-x,x+w-cx),b=2*Math.max(cy-y,y+t-cy),c=document.createElement('canvas');c.width=Math.round(a*k);c.height=Math.round(b*k);
  const st=createStage(c,{keep:true}),car=await st.load(`/models/${id}.glb`);
  st.draw(car,{yaw,pitch,dist:D/1000,fov:2*Math.atan(b/2/f),look:[0,h.aim[2]/1000,0],ink:3,shade:0});
  const im=await createImageBitmap(await(await fetch(`/tools/cars3d/sheets/${id}.jpg`)).blob()),mk=()=>{const o=document.createElement('canvas');o.width=w*k;o.height=t*k;const g=o.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,w*k,t*k);g.imageSmoothingQuality='high';return[o,g]};
  const[A,ga]=mk(),[B,gb]=mk(),[C,gc]=mk();ga.drawImage(im,x,y,w,t,0,0,w*k,t*k);gb.drawImage(c,(a/2-(cx-x))*k,(b/2-(cy-y))*k,w*k,t*k,0,0,w*k,t*k);
  gc.filter='blur(2px)';gc.drawImage(A,0,0);const p=gc.getImageData(0,0,w*k,t*k);gc.drawImage(B,0,0);const q=gc.getImageData(0,0,w*k,t*k),raw=gb.getImageData(0,0,w*k,t*k).data;let n=0,s=0;
  for(let i=0;i<p.data.length;i+=4){const d=(Math.abs(p.data[i]-q.data[i])+Math.abs(p.data[i+1]-q.data[i+1])+Math.abs(p.data[i+2]-q.data[i+2]))/3;if(raw[i]+raw[i+1]+raw[i+2]<750){n++;s+=d>40}p.data[i]=p.data[i+1]=p.data[i+2]=255-Math.min(255,d*2)}
  gc.filter='none';gc.putImageData(p,0,0);const o=document.createElement('canvas');o.width=w*k*3;o.height=t*k;const g=o.getContext('2d');g.drawImage(A,0,0);g.drawImage(B,w*k,0);g.drawImage(C,2*w*k,0);return[o.toDataURL('image/png'),100*s/n]},id);
  fs.writeFileSync(path.join(out,id+'-match.png'),Buffer.from(png.split(',')[1],'base64'));console.log(id,off.toFixed(1)+'% of the car differs from the drawing')}
await br.close();srv.close();process.exit(bad);
