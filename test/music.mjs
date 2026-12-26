// The songs: every bar parses, patterns are sixteen steps, melodies fit their chords, and each song runs a sensible length.
import {SONGS,lengthOf,barsOf} from '../js/music.js';let bad=0;const ck=(v,...a)=>{if(!v){bad++;console.log('FAIL',...a)}};
for(const s of SONGS){let on=0,n=0;for(const k in s.sec){const x=s.sec[k];ck(!x.lead||x.lead.length===x.ch.length,s.name,k,'bars');for(const d of['k','s','h','stab','keys','gtr','taiko'])ck(!x[d]||x[d].length===16,s.name,k,d);
    x.lead?.forEach((L,b)=>{ck(L.length===16,s.name,k,b);const c=x.ch[b].n.map(v=>v%12);let held=0;L.forEach((v,q)=>{if(v)held=v;if(q%4===0&&held>0){n++;const m=held%12;if(c.length<4&&c.some(t=>(t-m+12)%12===1&&!c.includes(m)&&v>0&&q%8===0))on++}})})}
  ck([...s.form].every(f=>s.sec[f]),s.name,'form');ck(lengthOf(s)>55&&lengthOf(s)<150,s.name,'length',lengthOf(s));ck(on<=n*.12,s.name,'clashes',on,n);console.log(s.name.padEnd(18),s.style.padEnd(14),`${s.bpm} bpm ${barsOf(s)} bars ${lengthOf(s).toFixed(0)}s  strong-beat clashes ${on}/${n}`)}
ck(new Set(SONGS.map(s=>s.name)).size===SONGS.length,'names');process.exit(bad?1:0);
