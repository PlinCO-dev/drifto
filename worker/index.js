// Shared leaderboards. Everything else is served straight from dist/. Storage is one SQLite Durable Object, which
// Cloudflare creates on the first deploy.
//   GET  /api/records  -> {courses:{fuji:[{name,car,score,at}, ...10]}, times:{fuji:[{name,car,ms,at}, ...10]}, totals:[{name,pts}, ...20], ghosts:{time:{fuji:at}, drift:{...}}}
//   POST /api/records  {runs:[{id,course,name,car,score,secs,f}]}  up to four, one per player; each name keeps its best per course.
//                      f is the path driven (js/trace.js). Without one that fits the course the time does not count.
//   GET  /api/ghost?course=fuji&by=time|drift  -> {name,car,ms,score,f}  the best run that came with a path
import {DurableObject} from 'cloudflare:workers';
import {CARS,COURSES} from '../js/data.js';
import {nameOk,scoreOk,timeOk,msOf,TOP} from '../js/rules.js';
import {unpack,drove} from '../js/trace.js';
const cars=new Set(CARS.map(c=>c.id)),courses=new Map(COURSES.map(c=>[c.id,c]));
const json=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
export class Board extends DurableObject{
  constructor(ctx,env){super(ctx,env);this.sql=ctx.storage.sql;this.seen=new Map();const q=s=>this.sql.exec(s);
    q('CREATE TABLE IF NOT EXISTS best(course TEXT,name TEXT,car TEXT,score INTEGER,at INTEGER,PRIMARY KEY(course,name)) WITHOUT ROWID');q('CREATE INDEX IF NOT EXISTS by_score ON best(course,score DESC)');
    q('CREATE TABLE IF NOT EXISTS fast(course TEXT,name TEXT,car TEXT,ms INTEGER,at INTEGER,PRIMARY KEY(course,name)) WITHOUT ROWID');q('CREATE INDEX IF NOT EXISTS by_ms ON fast(course,ms)');
    q('CREATE TABLE IF NOT EXISTS totals(name TEXT PRIMARY KEY,pts INTEGER,at INTEGER) WITHOUT ROWID');q('CREATE TABLE IF NOT EXISTS ghost(by TEXT,course TEXT,name TEXT,car TEXT,ms INTEGER,score INTEGER,at INTEGER,f TEXT,PRIMARY KEY(by,course))');q('CREATE TABLE IF NOT EXISTS done(id TEXT PRIMARY KEY,at INTEGER) WITHOUT ROWID');
    // totals start from the records that were set before there were totals
    if(!q('SELECT 1 FROM totals LIMIT 1').toArray().length)q('INSERT INTO totals SELECT name,SUM(score),MAX(at) FROM best GROUP BY name')}
  top(){const o={courses:{},times:{},totals:this.sql.exec('SELECT name,pts FROM totals ORDER BY pts DESC,at LIMIT 20').toArray(),ghosts:{time:{},drift:{}}};
    for(const c of courses.keys()){o.courses[c]=this.sql.exec('SELECT name,car,score,at FROM best WHERE course=? ORDER BY score DESC,at LIMIT ?',c,TOP).toArray();o.times[c]=this.sql.exec('SELECT name,car,ms,at FROM fast WHERE course=? ORDER BY ms,at LIMIT ?',c,TOP).toArray()}
    for(const g of this.sql.exec('SELECT by,course,at FROM ghost').toArray())if(o.ghosts[g.by])o.ghosts[g.by][g.course]=g.at;return o}
  ghost(by,course){return this.sql.exec('SELECT name,car,ms,score,f FROM ghost WHERE by=? AND course=?',by,course).toArray()[0]||null}
  // who: only used in memory, to slow down anyone flooding the board
  add(runs,who){const now=Date.now(),t=(this.seen.get(who)||[]).filter(x=>now-x<60000);if(t.length>=8)return null;t.push(now);if(this.seen.size>5000)this.seen.clear();this.seen.set(who,t);
    const x=(s,...a)=>this.sql.exec(s,...a);x('DELETE FROM done WHERE at<?',now-30*864e5);
    for(const r of runs){
      if(r.id){if(x('SELECT 1 FROM done WHERE id=?',r.id).toArray().length)continue;x('INSERT INTO done VALUES(?,?)',r.id,now)} // the same run sent twice counts once
      const f=r.f&&timeOk(r.secs)&&drove(courses.get(r.course),unpack(r.f),r.secs)?r.f:'',ms=msOf(r.secs),pts=scoreOk(r.score,r.secs);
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
const valid=r=>r&&courses.has(r.course)&&cars.has(r.car)&&typeof r.name==='string'&&nameOk(r.name)&&Number.isInteger(r.score)&&r.score>=0&&(scoreOk(r.score,r.secs)||r.f&&timeOk(r.secs))&&(r.id===undefined||/^[a-z0-9]{8,24}$/.test(r.id))&&(r.f===undefined||typeof r.f==='string'&&r.f.length<62000);
export default{async fetch(q,env){const u=new URL(q.url),api=u.pathname;if(!api.startsWith('/api/'))return env.ASSETS.fetch(q);
  const board=env.BOARD.get(env.BOARD.idFromName('main'));
  if(api==='/api/ghost'){const by=u.searchParams.get('by'),c=u.searchParams.get('course');if(q.method!=='GET')return json({error:'method'},405);if(!courses.has(c)||by!=='time'&&by!=='drift')return json({error:'not found'},404);const g=await board.ghost(by,c);return g?json(g):json({error:'not found'},404)}
  if(api!=='/api/records')return json({error:'not found'},404);
  if(q.method==='GET')return json(await board.top());
  if(q.method!=='POST')return json({error:'method'},405);
  if(q.headers.get('origin')!==u.origin)return json({error:'origin'},403);
  const body=await q.text();if(body.length>250000)return json({error:'too big'},413);let runs;try{runs=JSON.parse(body).runs}catch{}
  if(!Array.isArray(runs)||!runs.length||runs.length>4||!runs.every(valid))return json({error:'invalid run'},400);
  const r=await board.add(runs.map(({id,course,name,car,score,secs,f})=>({id,course,name,car,score,secs,f})),q.headers.get('cf-connecting-ip')||'?');return r?json(r):json({error:'slow down'},429)}};
