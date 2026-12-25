// Shared drift records. Everything else is served straight from dist/. Storage is one SQLite Durable Object, which
// Cloudflare creates on the first deploy.
//   GET  /api/records  -> {courses:{fuji:[{name,car,score,at}, ...10], ...}}
//   POST /api/records  {runs:[{course,name,car,score,secs}]}  up to four, one per player; each name keeps its best per course
import {DurableObject} from 'cloudflare:workers';
import {CARS,COURSES} from '../js/data.js';
import {nameOk,scoreOk,TOP} from '../js/rules.js';
const cars=new Set(CARS.map(c=>c.id)),courses=new Set(COURSES.map(c=>c.id));
const json=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
export class Board extends DurableObject{
  constructor(ctx,env){super(ctx,env);this.sql=ctx.storage.sql;this.seen=new Map();
    this.sql.exec('CREATE TABLE IF NOT EXISTS best(course TEXT,name TEXT,car TEXT,score INTEGER,at INTEGER,PRIMARY KEY(course,name)) WITHOUT ROWID');this.sql.exec('CREATE INDEX IF NOT EXISTS by_score ON best(course,score DESC)')}
  top(){const o={};for(const c of courses)o[c]=this.sql.exec('SELECT name,car,score,at FROM best WHERE course=? ORDER BY score DESC,at LIMIT ?',c,TOP).toArray();return{courses:o}}
  // who: only used in memory, to slow down anyone flooding the board
  add(runs,who){const now=Date.now(),t=(this.seen.get(who)||[]).filter(x=>now-x<60000);if(t.length>=8)return null;t.push(now);if(this.seen.size>5000)this.seen.clear();this.seen.set(who,t);
    for(const r of runs){this.sql.exec('INSERT INTO best VALUES(?,?,?,?,?) ON CONFLICT(course,name) DO UPDATE SET car=excluded.car,score=excluded.score,at=excluded.at WHERE excluded.score>best.score',r.course,r.name,r.car,r.score,now);
      this.sql.exec('DELETE FROM best WHERE course=? AND name NOT IN(SELECT name FROM best WHERE course=? ORDER BY score DESC,at LIMIT 200)',r.course,r.course)}
    return this.top()}
}
const valid=r=>r&&courses.has(r.course)&&cars.has(r.car)&&typeof r.name==='string'&&nameOk(r.name)&&scoreOk(r.score,r.secs);
export default{async fetch(q,env){const u=new URL(q.url);if(u.pathname!=='/api/records')return u.pathname.startsWith('/api/')?json({error:'not found'},404):env.ASSETS.fetch(q);
  const board=env.BOARD.get(env.BOARD.idFromName('main'));
  if(q.method==='GET')return json(await board.top());
  if(q.method!=='POST')return json({error:'method'},405);
  if(q.headers.get('origin')!==u.origin)return json({error:'origin'},403);
  const body=await q.text();if(body.length>2000)return json({error:'too big'},413);let runs;try{runs=JSON.parse(body).runs}catch{}
  if(!Array.isArray(runs)||!runs.length||runs.length>4||!runs.every(valid))return json({error:'invalid run'},400);
  const r=await board.add(runs.map(({course,name,car,score})=>({course,name,car,score})),q.headers.get('cf-connecting-ip')||'?');return r?json(r):json({error:'slow down'},429)}};
