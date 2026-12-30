// Puts every 3D car next to its drawing, from the same six sides: node tools/cars3d/check.mjs [out folder] [car ids]
// Needs Playwright (npx playwright install chromium). It loads the models through js/car3d.js, so it also proves that they open in a browser.
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {createRequire} from 'node:module';
const root=path.resolve(new URL('../..',import.meta.url).pathname),out=path.resolve(process.argv[2]||'/tmp/cars3d'),ids=process.argv.slice(3);fs.mkdirSync(out,{recursive:true});
const {chromium}=createRequire(import.meta.url)('playwright');
const all=ids.length?ids:fs.readdirSync(root+'/models').filter(f=>f.endsWith('.glb')).map(f=>f.slice(0,-4));
const mime={'.js':'text/javascript','.html':'text/html','.jpg':'image/jpeg','.glb':'model/gltf-binary'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);if(u==='/blank'){r.setHeader('content-type','text/html');return r.end('<!doctype html>')}const f=path.join(root,u);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end()}r.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f))}).listen(0);
const port=srv.address().port,br=await chromium.launch(),pg=await br.newPage();let bad=0;pg.on('pageerror',e=>{bad=1;console.error(String(e))});await pg.goto(`http://localhost:${port}/blank`);
const V=[['front',0,.13,9.2],['front three-quarter',.72,.2,9.2],['side',Math.PI/2,.0,0],['rear three-quarter',Math.PI-.72,.2,9.2],['rear',Math.PI,.13,9.2],['top',0,Math.PI/2,0]];
for(const id of all){const png=await pg.evaluate(async([id,V])=>{const{createStage}=await import('/js/car3d.js');const c=document.createElement('canvas');c.width=860;c.height=560;const st=createStage(c,{keep:true}),car=await st.load(`/models/${id}.glb`);
  const im=await createImageBitmap(await(await fetch(`/tools/cars3d/sheets/${id}.jpg`)).blob()),land=im.width>im.height,B=land?[[20,140,350,250],[385,140,390,250],[762,140,390,250],[0,520,390,230],[405,510,340,250],[850,430,220,395]]:[[20,60,392,310],[432,60,430,310],[0,440,430,310],[432,440,430,310],[20,830,392,300],[535,770,225,382]];
  const o=document.createElement('canvas'),w=620,h=400;o.width=w*3;o.height=h*4+30;const g=o.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,o.width,o.height);g.imageSmoothingQuality='high';
  V.forEach(([n,yaw,pitch,dist],j)=>{const i=j%3,Y=(j/3|0)*(h*2+15);const top=n==='top';let[x,y,a,b]=B[j];const s=Math.min(w/a,h/b)*.98;if(top){g.save();g.translate(i*w+w/2,Y+h/2);g.rotate(-Math.PI/2);const k=Math.min(h/a,w/b);g.drawImage(im,x,y,a,b,-a*k/2,-b*k/2,a*k,b*k);g.restore()}else g.drawImage(im,x,y,a,b,i*w+(w-a*s)/2,Y+(h-b*s)/2,a*s,b*s);
    st.draw(car,top?{yaw:Math.PI/2,pitch,fov:0,dist:12,size:3.6,ink:2}:dist?{yaw,pitch,dist:dist*1.6,fov:n.includes('three')?.225:.17,ink:2}:{yaw,pitch,fov:0,dist:12,size:3.6,ink:2});
    g.drawImage(c,i*w,Y+h+(h-w*560/860)/2,w,w*560/860);g.fillStyle='#333';g.font='14px sans-serif';g.fillText(n+(j?'':'  ·  '+id+', '+car.tris+' triangles'),i*w+8,Y+h*2+10)});
  return o.toDataURL('image/png')},[id,V]);fs.writeFileSync(path.join(out,id+'.png'),Buffer.from(png.split(',')[1],'base64'));console.log(id)}
await br.close();srv.close();process.exit(bad);
