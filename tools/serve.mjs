// zero-dependency static server: node tools/serve.mjs [port]
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
const root=path.resolve(new URL('..',import.meta.url).pathname),port=+process.argv[2]||8080;
const T={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',png:'image/png',mp4:'video/mp4',webm:'video/webm',woff2:'font/woff2',webmanifest:'application/manifest+json'};
http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));if(f.endsWith('/'))f+='index.html';if(!f.startsWith(root)){r.writeHead(403).end();return}
  fs.readFile(f,(e,b)=>{if(e){r.writeHead(404).end('not found');return}r.writeHead(200,{'content-type':T[f.split('.').pop()]||'application/octet-stream','cache-control':'no-cache'});r.end(b)})}).listen(port,()=>{console.log(`Touge Drift: http://localhost:${port}`);
  for(const a of Object.values(os.networkInterfaces()).flat())if(a.family==='IPv4'&&!a.internal)console.log(`On your phone (same Wi-Fi): http://${a.address}:${port}`)});
