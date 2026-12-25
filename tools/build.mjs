// Builds the static site into dist/: just what a browser needs, nothing else. node tools/build.mjs
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
const root=path.resolve(new URL('..',import.meta.url).pathname),out=path.join(root,'dist');
fs.mkdirSync(out,{recursive:true});
for(const f of['index.html','style.css','sw.js','manifest.webmanifest','js','assets'])fs.cpSync(path.join(root,f),path.join(out,f),{recursive:true});
const list=d=>fs.readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1).flatMap(e=>e.isDirectory()?list(path.join(d,e.name)):[path.join(d,e.name)]);
const files=list(out).filter(f=>!f.endsWith('_headers')),rel=f=>path.relative(out,f).split(path.sep).join('/'),has=new Set(files.map(rel)),bad=[];
// every file the page or a module points at must be in the build, with the same capitals
const need=(from,ref)=>{const p=path.posix.normalize(path.posix.join(path.posix.dirname(from),ref));if(!has.has(p))bad.push(`${from} needs ${p}`)};
for(const f of files){const r=rel(f);
  if(!fs.existsSync(path.join(root,r)))bad.push(`dist/${r} is left over from an older build: remove it`);
  if(fs.statSync(f).size>25*1024*1024)bad.push(`${r} is over Cloudflare's 25 MiB file limit`);
  if(r.endsWith('.js'))for(const m of fs.readFileSync(f,'utf8').matchAll(/(?:from\s*|import\s*\(\s*|import\s*)['"](\.[^'"]+)['"]/g))need(r,m[1]);
  if(r==='index.html')for(const m of fs.readFileSync(f,'utf8').matchAll(/(?:src|href)="([^":#]+)"/g))need(r,m[1])}
if(bad.length){console.error(bad.join('\n'));process.exit(1)}
// a new offline cache for every changed build
const h=createHash('sha256');for(const f of files)h.update(rel(f)).update(fs.readFileSync(f));const v=h.digest('hex').slice(0,10);
const sw=path.join(out,'sw.js'),s=fs.readFileSync(sw,'utf8');if(!s.includes("'touge-1'"))throw Error('sw.js: cache name not found');fs.writeFileSync(sw,s.replace("'touge-1'",`'touge-${v}'`));
fs.writeFileSync(path.join(out,'_headers'),`/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: accelerometer=(self), gyroscope=(self), gamepad=(self), screen-wake-lock=(self), fullscreen=(self)
/sw.js
  Cache-Control: no-cache
`);
console.log(`dist/ ready: ${files.length+1} files, ${(files.reduce((a,f)=>a+fs.statSync(f).size,0)/1e6).toFixed(1)} MB, build ${v}`);
