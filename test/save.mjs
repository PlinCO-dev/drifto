// Save codes: a round trip, and everything that can happen to one between copying and pasting.
import {fresh,clean,pack,unpack} from '../js/save.js';import {CARS,COURSES} from '../js/data.js';
let bad=0;const ck=(n,v,x='')=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',n,x)};
const s=fresh();s.pts=s.earned=123456;s.names[0]='KEN';s.tcs=2;for(const c of CARS)s.parts[c.id]={engine:3,gear:3,tyres:3,angle:3,weight:3,nitro:2};
const records={_tot:{KEN:99}};for(const c of COURSES)records[c.id]=Array.from({length:10},(_,i)=>({name:'PLAYER'+i,car:'ant10',score:9000+i*37}));
const want=JSON.stringify({...clean(s),at:0}),same=o=>!o.why&&JSON.stringify({...o.save,at:0})===want&&JSON.stringify(o.records)===JSON.stringify(records);
const t=await pack(s,records),old='DRIFTO1.'+btoa(JSON.stringify({save:s,records}));console.log('code',t.length,'characters, was',old.length);
ck('shorter',t.length<old.length/3);ck('safe characters',/^[\w.-]+$/.test(t));
for(const[n,v]of Object.entries({'as copied':t,'pasted twice':t+t,'over an old one':old.slice(0,900)+t,'words and quotes around it':`My save: "${t}" have fun`,'line breaks':t.replace(/(.{60})/g,'$1\r\n'),'invisible characters':'\u200b\ufeff'+t.slice(0,99)+'\u200b'+t.slice(99),'capital only at the start':t.replace('DRIFTO2','Drifto2'),'old code':old,'old code twice':old+old,'old code with a dot after it':old+'.'}))ck(n,same(await unpack(v)));
for(const[n,v,w]of[['cut short',t.slice(0,-9),'cut'],['cut in the header',t.slice(0,10),'cut'],['old, cut short',old.slice(0,700),'cut'],['one letter changed',t.slice(0,200)+(t[200]==='A'?'B':'A')+t.slice(201),'bad'],['other text','hello there','none'],['nothing',' \n','empty']]){const o=await unpack(v);ck(n+' is refused',o.why===w,o.why)}
{const C=globalThis.CompressionStream;delete globalThis.CompressionStream;const p=await pack(s,records);globalThis.CompressionStream=C;ck('from a browser that cannot squeeze it',same(await unpack(p)))}
ck('crowd talk: on by default, old choices kept',[[undefined,1],[true,1],[false,0],[2,2],[0,0],['x',1]].every(([v,w])=>clean({talk:v}).talk===w)&&fresh().talk===1);
{const f={engine:3,gear:3,tyres:3,angle:3,weight:3},q=clean({parts:{ae86:{...f,boost:2},r32:{boost:1},s15:{boost:1},c6:{engine:1,boost:3},hcat:{...f,boost:1}},gates:{ae86:'jza80',r32:'s15',s15:'roar',c6:'r32',hcat:'r32',nope:'r32'}});
ck('turbo upgrades and sounds kept only where they are earned',q.parts.ae86.boost===2&&q.parts.r32.boost===1&&!q.parts.c6.boost&&q.parts.hcat.boost===1&&JSON.stringify(q.gates)===JSON.stringify({ae86:'jza80',r32:'s15'}),JSON.stringify(q.gates))}
process.exit(bad?1:0);
