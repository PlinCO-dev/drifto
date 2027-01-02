// Shared leaderboards. Everything else is served straight from dist/. Storage is one SQLite Durable Object, which
// Cloudflare creates on the first deploy.
//   GET  /api/records  -> {courses:{fuji:[{name,car,score,at}, ...10]}, times:{fuji:[{name,car,ms,at}, ...10]}, totals:[{name,pts}, ...20], ghosts:{time:{fuji:at}, drift:{...}}}
//   POST /api/records  {runs:[{id,course,name,car,score,secs,f}]}  up to four, one per player; each name keeps its best per course.
//                      f is the path driven (js/trace.js). Without one that fits the course the time does not count.
//   GET  /api/ghost?course=fuji&by=time|drift  -> {name,car,ms,score,f}  the best run that came with a path
//   POST /api/boss, GET /api/mods, GET /api/art  the Boss settings, see boss.js
//   POST /api/room  -> {code}      GET /api/room/CODE?id=... (WebSocket)  an online room, see room.js
//   GET  /api/hub?id=... (WebSocket)  who is online, open rooms and invites, see hub.js
import {DurableObject} from 'cloudflare:workers';
import {Lobby,freshRoom} from './room.js';
import {Hub} from './hub.js';
import {CODE,LEN,codeOk} from '../js/netcode.js';
import {CARS,FLEET,COURSES} from '../js/data.js';
import {nameOk,scoreOk,timeOk,msOf,TOP} from '../js/rules.js';
import {unpack,drove} from '../js/trace.js';
import {Boss} from './boss.js';import {quicker} from '../js/mech.js';
const cars=new Set(FLEET.map(c=>c.id)),won=new Set(FLEET.slice(CARS.length).map(c=>c.id)),courses=new Map(COURSES.map(c=>[c.id,c]));
const json=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
export class Board extends DurableObject{
  constructor(ctx,env){super(ctx,env);this.sql=ctx.storage.sql;this.seen=new Map();const q=s=>this.sql.exec(s);
    q('CREATE TABLE IF NOT EXISTS best(course TEXT,name TEXT,car TEXT,score INTEGER,at INTEGER,PRIMARY KEY(course,name)) WITHOUT ROWID');q('CREATE INDEX IF NOT EXISTS by_score ON best(course,score DESC)');
    q('CREATE TABLE IF NOT EXISTS fast(course TEXT,name TEXT,car TEXT,ms INTEGER,at INTEGER,PRIMARY KEY(course,name)) WITHOUT ROWID');q('CREATE INDEX IF NOT EXISTS by_ms ON fast(course,ms)');
    q('CREATE TABLE IF NOT EXISTS totals(name TEXT PRIMARY KEY,pts INTEGER,at INTEGER) WITHOUT ROWID');q('CREATE TABLE IF NOT EXISTS ghost(by TEXT,course TEXT,name TEXT,car TEXT,ms INTEGER,score INTEGER,at INTEGER,f TEXT,PRIMARY KEY(by,course))');q('CREATE TABLE IF NOT EXISTS done(id TEXT PRIMARY KEY,at INTEGER) WITHOUT ROWID');
    // totals start from the records that were set before there were totals
    if(!q('SELECT 1 FROM totals LIMIT 1').toArray().length)q('INSERT INTO totals SELECT name,SUM(score),MAX(at) FROM best GROUP BY name');
    this.boss=new Boss(this.sql,env.BOSS_PASSWORD,()=>Date.now(),f=>ctx.storage.transactionSync(f))}
  // the boss's settings (boss.js). A change goes through whole or not at all
  async ask(q,who){return this.boss.ask(q,who)}
  mods(){return this.boss.mods()}
  art(id,kind){return this.boss.art(id,kind)}
  top(){const o={courses:{},times:{},totals:this.sql.exec('SELECT name,pts FROM totals ORDER BY pts DESC,at LIMIT 20').toArray(),ghosts:{time:{},drift:{}}};
    for(const c of courses.keys()){o.courses[c]=this.sql.exec('SELECT name,car,score,at FROM best WHERE course=? ORDER BY score DESC,at LIMIT ?',c,TOP).toArray();o.times[c]=this.sql.exec('SELECT name,car,ms,at FROM fast WHERE course=? ORDER BY ms,at LIMIT ?',c,TOP).toArray()}
    for(const g of this.sql.exec('SELECT by,course,at FROM ghost').toArray())if(o.ghosts[g.by])o.ghosts[g.by][g.course]=g.at;return o}
  ghost(by,course){return this.sql.exec('SELECT name,car,ms,score,f FROM ghost WHERE by=? AND course=?',by,course).toArray()[0]||null}
  // who: only used in memory, to slow down anyone flooding the board
  add(runs,who){const now=Date.now(),t=(this.seen.get(who)||[]).filter(x=>now-x<60000);if(t.length>=8)return null;t.push(now);if(this.seen.size>5000)this.seen.clear();this.seen.set(who,t);
    const x=(s,...a)=>this.sql.exec(s,...a);x('DELETE FROM done WHERE at<?',now-30*864e5);
    const more=quicker(this.boss.mods().mech);for(const r of runs){
      if(this.boss.banned(r.name))continue;
      if(r.id){if(x('SELECT 1 FROM done WHERE id=?',r.id).toArray().length)continue;x('INSERT INTO done VALUES(?,?)',r.id,now)} // the same run sent twice counts once
      const f=r.f&&timeOk(r.secs)&&drove(courses.get(r.course),unpack(r.f),r.secs,won.has(r.car),more)?r.f:'',ms=msOf(r.secs),pts=scoreOk(r.score,r.secs);
      if(pts){x('INSERT INTO best VALUES(?,?,?,?,?) ON CONFLICT(course,name) DO UPDATE SET car=excluded.car,score=excluded.score,at=excluded.at WHERE excluded.score>best.score',r.course,r.name,r.car,r.score,now);
        x('DELETE FROM best WHERE course=? AND name NOT IN(SELECT name FROM best WHERE course=? ORDER BY score DESC,at LIMIT 200)',r.course,r.course);
        x('INSERT INTO totals VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET pts=pts+excluded.pts,at=excluded.at',r.name,r.score,now);x('DELETE FROM totals WHERE name NOT IN(SELECT name FROM totals ORDER BY pts DESC,at LIMIT 5000)')}
      if(!f)continue;
      x('INSERT INTO fast VALUES(?,?,?,?,?) ON CONFLICT(course,name) DO UPDATE SET car=excluded.car,ms=excluded.ms,at=excluded.at WHERE excluded.ms<fast.ms',r.course,r.name,r.car,ms,now);
      x('DELETE FROM fast WHERE course=? AND name NOT IN(SELECT name FROM fast WHERE course=? ORDER BY ms,at LIMIT 200)',r.course,r.course);
      const put='INSERT INTO ghost VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(by,course) DO UPDATE SET name=excluded.name,car=excluded.car,ms=excluded.ms,score=excluded.score,at=excluded.at,f=excluded.f WHERE ',row=[r.course,r.name,r.car,ms,r.score,now,f];
      x(put+'excluded.ms<ghost.ms','time',...row);if(pts)x(put+'excluded.score>ghost.score','drift',...row)}
    return this.top()}
}
// One object per room code. Sockets may outlive the object in memory (hibernation), so members travel with their socket.
const EMPTY=20*60e3; // an empty room is kept this long, so people can switch to a chat app to send the link
export class Room extends DurableObject{
  constructor(ctx,env){super(ctx,env);ctx.blockConcurrencyWhile(async()=>{const s=await ctx.storage.get('room');this.io={now:()=>Date.now(),keep:s=>{ctx.storage.put('room',s)},send:(ws,d)=>{try{ws.send(d)}catch{}},close:(ws,c,w)=>{try{ws.close(c,w)}catch{}},list:r=>{ctx.waitUntil(env.LOUNGE.get(env.LOUNGE.idFromName('main')).room(r).catch(()=>{}))}};
    this.lobby=s?new Lobby(s,this.io):null;if(this.lobby)for(const ws of ctx.getWebSockets()){const m=ws.deserializeAttachment();if(m&&ws.readyState===1)this.lobby.on.set(ws,m)}})}
  async open(code){if(this.lobby)return false;const s=freshRoom(code,Date.now());await this.ctx.storage.put('room',s);await this.ctx.storage.setAlarm(Date.now()+EMPTY);this.lobby=new Lobby(s,this.io);return true}
  async fetch(q){const id=new URL(q.url).searchParams.get('id');const[a,b]=Object.values(new WebSocketPair());this.ctx.acceptWebSocket(b);
    if(!this.lobby){b.send('{"t":"none"}');b.close(4004,'no such room')}else{const m=this.lobby.join(b,id);if(m)b.serializeAttachment(m)}return new Response(null,{status:101,webSocket:a})}
  webSocketMessage(ws,d){const L=this.lobby;if(!L)return;if(typeof d!=='string')return L.data(ws,d);const ch=L.text(ws,d);if(ch)for(const[w,m]of ch==='all'?L.on:[[ws,L.on.get(ws)]])if(m)w.serializeAttachment(m)}
  webSocketClose(ws){this.gone(ws)}
  webSocketError(ws){this.gone(ws)}
  gone(ws){this.lobby?.leave(ws);if(this.lobby&&!this.lobby.on.size)this.ctx.storage.setAlarm(Date.now()+EMPTY)}
  async alarm(){if(this.lobby?.on.size){await this.ctx.storage.setAlarm(Date.now()+EMPTY);return}this.lobby=null;await this.ctx.storage.deleteAll()}
}
// One for the whole game. Pings are answered without waking it, so it sleeps while nothing changes.
const QUIET=100e3; // ms without a ping before somebody is taken to be gone
export class Lounge extends DurableObject{
  constructor(ctx,env){super(ctx,env);ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'));
    const io={now:()=>Date.now(),keep:(c,r)=>{r?ctx.storage.put('r:'+c,r):ctx.storage.delete('r:'+c)},send:(ws,d)=>{try{ws.send(d)}catch{}},close:(ws,c,w)=>{try{ws.close(c,w)}catch{}},soon:f=>{setTimeout(()=>{this.sweep();f()},700)}};
    ctx.blockConcurrencyWhile(async()=>{this.hub=new Hub(io,[...await ctx.storage.list({prefix:'r:'})].map(([k,r])=>[k.slice(2),r]));for(const ws of ctx.getWebSockets()){const m=ws.deserializeAttachment();if(m&&ws.readyState===1)this.hub.on.set(ws,m)}})}
  sweep(){const now=Date.now();for(const[ws,m]of this.hub.on)if(now-Math.max(m.at,+(this.ctx.getWebSocketAutoResponseTimestamp(ws)||0))>QUIET){this.hub.on.delete(ws);try{ws.close(4005,'quiet')}catch{}}}
  async room(r){this.hub.room(r)}
  async fetch(q){const id=new URL(q.url).searchParams.get('id');const[a,b]=Object.values(new WebSocketPair());this.ctx.acceptWebSocket(b);const m=this.hub.join(b,id,q.headers.get('cf-connecting-ip')||'');if(m)b.serializeAttachment(m);return new Response(null,{status:101,webSocket:a})}
  webSocketMessage(ws,d){if(typeof d==='string')for(const w of this.hub.text(ws,d)||[]){const m=this.hub.on.get(w);if(m)w.serializeAttachment(m)}}
  webSocketClose(ws){this.hub.leave(ws)}
  webSocketError(ws){this.hub.leave(ws)}
}
const made=new Map(); // rooms opened lately from one address, in memory only
async function room(q,env,u){if(q.headers.get('origin')!==u.origin)return json({error:'origin'},403);
  if(u.pathname==='/api/room'){if(q.method!=='POST')return json({error:'method'},405);const who=q.headers.get('cf-connecting-ip')||'?',now=Date.now(),t=(made.get(who)||[]).filter(x=>now-x<60000);if(t.length>=6)return json({error:'slow down'},429);t.push(now);if(made.size>5000)made.clear();made.set(who,t);
    for(let k=0;k<8;k++){const r=crypto.getRandomValues(new Uint32Array(LEN)),code=[...r].map(v=>CODE[v%CODE.length]).join('');if(await env.ROOM.get(env.ROOM.idFromName(code)).open(code))return json({code})}return json({error:'busy'},503)}
  const code=u.pathname.slice(10),id=u.searchParams.get('id')||'';if(!codeOk(code)||!/^[a-z0-9]{12,32}$/.test(id))return json({error:'not found'},404);if(q.headers.get('upgrade')!=='websocket')return json({error:'websocket only'},426);
  return env.ROOM.get(env.ROOM.idFromName(code)).fetch(q)}
const valid=r=>r&&courses.has(r.course)&&cars.has(r.car)&&typeof r.name==='string'&&nameOk(r.name)&&Number.isInteger(r.score)&&r.score>=0&&(scoreOk(r.score,r.secs)||r.f&&timeOk(r.secs))&&(r.id===undefined||/^[a-z0-9]{8,24}$/.test(r.id))&&(r.f===undefined||typeof r.f==='string'&&r.f.length<62000);
export default{async fetch(q,env){const u=new URL(q.url),api=u.pathname;if(!api.startsWith('/api/'))return env.ASSETS.fetch(q);
  if(api==='/api/room'||api.startsWith('/api/room/'))return room(q,env,u);
  if(api==='/api/hub'){if(q.headers.get('origin')!==u.origin)return json({error:'origin'},403);if(!/^[a-z0-9]{12,32}$/.test(u.searchParams.get('id')||''))return json({error:'not found'},404);if(q.headers.get('upgrade')!=='websocket')return json({error:'websocket only'},426);return env.LOUNGE.get(env.LOUNGE.idFromName('main')).fetch(q)}
  const board=env.BOARD.get(env.BOARD.idFromName('main'));
  if(api==='/api/mods')return q.method==='GET'?json(await board.mods()):json({error:'method'},405);
  if(api==='/api/art'){const b=q.method==='GET'&&await board.art(u.searchParams.get('id')||'',u.searchParams.get('kind')||'');return b?new Response(b,{headers:{'content-type':'image/png','cache-control':'public, max-age=31536000, immutable','x-content-type-options':'nosniff'}}):json({error:'not found'},404)}
  if(api==='/api/boss'){if(q.method!=='POST')return json({error:'method'},405);if(q.headers.get('origin')!==u.origin)return json({error:'origin'},403);
    const t=await q.text();if(t.length>8e6)return json({error:'The file is too big'},413);let o;try{o=JSON.parse(t)}catch{return json({error:'invalid'},400)}const r=await board.ask(o,q.headers.get('cf-connecting-ip')||'?');return json(r.body,r.status)}
  if(api==='/api/ghost'){const by=u.searchParams.get('by'),c=u.searchParams.get('course');if(q.method!=='GET')return json({error:'method'},405);if(!courses.has(c)||by!=='time'&&by!=='drift')return json({error:'not found'},404);const g=await board.ghost(by,c);return g?json(g):json({error:'not found'},404)}
  if(api!=='/api/records')return json({error:'not found'},404);
  if(q.method==='GET')return json(await board.top());
  if(q.method!=='POST')return json({error:'method'},405);
  if(q.headers.get('origin')!==u.origin)return json({error:'origin'},403);
  const body=await q.text();if(body.length>250000)return json({error:'too big'},413);let runs;try{runs=JSON.parse(body).runs}catch{}
  if(!Array.isArray(runs)||!runs.length||runs.length>4||!runs.every(valid))return json({error:'invalid run'},400);
  const r=await board.add(runs.map(({id,course,name,car,score,secs,f})=>({id,course,name,car,score,secs,f})),q.headers.get('cf-connecting-ip')||'?');return r?json(r):json({error:'slow down'},429)}};
