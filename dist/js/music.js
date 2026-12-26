// The soundtrack: original tunes in the styles drift films and racing games are known for, played live by a small synth.
// 'for' is the course level a song belongs to: the harder, the faster.
// A song is a list of sections. In a pattern each character is a sixteenth: x plays, o is softer. In a melody a note is
// held until the next one; '.' holds, '_' is a rest. Bars are padded to sixteen steps.
const N={c:0,d:2,e:4,f:5,g:7,a:9,b:11};
const tune=s=>s.map(b=>{const o=[];for(const m of b.match(/[a-g]#?\d|[._]/g)||[])o.push(m==='.'?0:m==='_'?-1:12*(+m.at(-1)+1)+N[m[0]]+(m[1]==='#'?1:0));while(o.length>16&&!o.at(-1))o.pop();if(o.length>16)throw Error('bar too long: '+b);while(o.length<16)o.push(0);return o});
const Q={m:[0,3,7],M:[0,4,7],m7:[0,3,7,10],M7:[0,4,7,11],7:[0,4,7,10],m9:[0,3,10,14],M9:[0,4,11,14],5:[0,7,12]};
const chords=s=>s.split(' ').map(c=>{const m=/^([A-G])(#?)(.*)$/.exec(c),r=N[m[1].toLowerCase()]+(m[2]?1:0);return{r,n:Q[m[3]||'M'].map(i=>i+48+r)}});
const S=(ch,o)=>({ch:chords(ch),...o,lead:o.lead&&tune(o.lead)});
const EURO={k:'x...x...x...x...',s:'....x.......x...',h:'..x...x...x...x.'},FILL={...EURO,s:'....x.......xxxx'};
export const SONGS=[
 {name:'Midnight Downhill',for:3,style:'Eurobeat',bpm:152,vol:1.15,form:'IABABCBB',sec:{
  I:S('Am F G Em Am F G E',{bass:'gallop',stab:'..x...xx..x...xx',h:EURO.h}),
  A:S('Am F G Em Am F G E',{...EURO,bass:'gallop',stab:'..x...xx..x...xx',arp:1}),
  B:S('Am F G Em Am F G E',{...EURO,bass:'gallop',stab:'..x...xx..x...xx',inst:'super',lead:['a4..c5.b4.a4.g4a4..','c5..a4.f4.a4.c5d5..','b4..d5.b4.g4.b4d5..','e5..b4.g4.e4.g4b4..','a4..e5.d5.c5.b4a4..','f5..e5.c5.a4.c5f5..','g5..f5.d5.b4.d5g5..','e5..g#4.b4.e5.d5b4..']}),
  C:S('F G Em Am F G E E',{...EURO,bass:'gallop',stab:'..x...xx..x...xx',inst:'super',lead:['a5...g5.f5...c5.f5.','g5...f5.d5...b4.d5.','e5...g5.b5...g5.e5.','a5......._.e5.g5.a5.','c6...a5.f5...a5.c6.','b5...g5.d5...g5.b5.','g#5...b5.e5...g#5.b5.','b5.........e5.g#5.']})}},
 {name:'Gutter Hook',for:3,style:'Eurobeat',bpm:157,vol:0.99,form:'IVPBVPBCBB',sec:{
  I:S('Dm Dm A# C',{...EURO,bass:'gallop',inst:'brass',lead:['d4.d4f4.d4.c4d4...a3.c4.','d4.d4f4.d4.g4f4...d4.c4.','a#3.a#3d4.a#3.f4d4...a#3.d4.','c4.c4e4.c4.g4e4...g4.a4.']}),
  V:S('Dm Dm A# C Dm Dm Gm A',{...EURO,bass:'gallop',stab:'..x...x...x...x.',inst:'pluck',lead:['d5..d5..f5.e5.d5.c5.d5.','_...a4..c5.d5.......','a#4..a#4..d5.c5.a#4.a4.f4.','g4...c5...e5...d5.c5.','d5..d5..f5.e5.d5.c5.d5.','_...a4..d5.f5.......','g5..f5..d5.a#4.d5.g4.a#4.','a4...c#5...e5...a5...']}),
  P:S('A# C A A',{k:'x...x...x...x...',s:'....x...x.x.xxxx',h:'x.x.x.x.x.x.x.x.',bass:'eighth',pad:1,inst:'super',lead:['d5...f5...d5...f5...','e5...g5...e5...g5...','a5......._.g5.f5.e5.','e5.......c#5.e5.g5.a5.']}),
  B:S('A# C Am Dm Gm C F A',{...EURO,bass:'gallop',stab:'..x...xx..x...xx',inst:'super',lead:['d5..f5..d5.c5.d5.f5...','g5..e5..c5.e5.g5.a5.g5.','e5..c5..a4.c5.e5.g5.e5.','f5...e5.d5...a4.d5.f5.','g5..f5..d5.a#4.d5.g5.a#5.','a#5..a5..g5.e5.g5.c5.e5.','f5..a5..c6.a5.f5.c5.f5.','e5..c#5..a4.c#5.e5.g5.a5.']}),
  C:S('Gm Am A# C Gm Am A A',{k:'x.......x.......',h:'..x...x...x...x.',pad:1,arp:1,inst:'pluck',lead:['a#5...a5.g5...d5...','c6...a5.e5.......','d6...c6.a#5...f5...','c6...g5.e5.......','a#5...a5.g5...d5...','a5...e5.c5.......','c#5.......e5.......','a5.......c#6.......']})}},
 {name:'Neon Garage',for:1,style:'Tokyo hip-hop',bpm:98,swing:.12,vol:0.71,form:'IAABACAB',sec:{
  I:S('E5 F5 E5 F5',{taiko:'x.....x.x.......',inst:'koto',lead:['e5.f5e5.b4.c5.b4.a4.b4..','a4.b4c5.b4.a4.f4.e4....','e5.e5f5.a5.b5.a5.f5.e5..','c5.b4a4.b4.f4.e4......']}),
  A:S('E5 E5 F5 E5 E5 E5 F5 F5',{k:'x..x..x...x.....',s:'....x.......x...',h:'x.x.x.xxx.x.xxxx',bass:'808',taiko:'........x...x.xx',inst:'koto',lead:['e5.f5e5.b4.c5.b4.a4.b4..','_...e4.a4.b4.......','a4.b4c5.b4.a4.f4.e4....','_.......e5e5f5.e5.b4.','e5.e5f5.a5.b5.a5.f5.e5..','_...b4.c5.e5.......','c5.b4a4.b4.f4.e4......','_...f5e5c5.b4.a4.f4.']}),
  B:S('Am F5 E5 E5 Am F5 E5 E5',{k:'x..x..x...x..x..',s:'....x.......x..x',h:'xxx.xxx.xxx.xxxx',bass:'808',stab:'x.......x..x....',inst:'brass',lead:['a4..a4..c5.b4.a4.e4...','f4..f4..a4.g4.f4.c4...','e4.e4f4.e4.b4.......','_...e4.f4.a4.b4.c5.b4.','a4..a4..c5.b4.a4.e5...','f5..e5..c5.b4.a4.f4...','e4.e4f4.e4.b4.......','e5.......b4.......']}),
  C:S('Am F E5 E5',{taiko:'x..x..x.x.x.....',h:'....x.......x...',pad:1,inst:'koto',lead:['a5...e5...c5...b4...','a4...c5...f5.......','e5.f5.e5.b4.a4.b4.f4.a4.','e4...............']})}},
 {name:'Cowbell Moon',for:2,style:'Drift phonk',bpm:134,vol:0.34,form:'IABACABB',sec:{
  I:S('F#m F#m Dm C#',{h:'..x...x...x...x.',inst:'bell',lead:['f#5.f#5.a5.f#5.e5.f#5.c#5.e5.','f#5.f#5.a5.f#5.b5.a5.g#5.e5.','d5.d5.f5.d5.c5.d5.a4.c5.','c#5.c#5.g#5.f5.c#5.f5.g#5.c#5.']}),
  A:S('F#m F#m Dm C# F#m F#m Dm C#',{k:'x...x...x...x...',s:'....x.......x...',h:'..x...x...x...xx',bass:'dist',inst:'bell',lead:['f#5.f#5.a5.f#5.e5.f#5.c#5.e5.','f#5.f#5.a5.f#5.b5.a5.g#5.e5.','d5.d5.f5.d5.c5.d5.a4.c5.','c#5.c#5.g#5.f5.c#5.f5.g#5.c#5.','f#5.f#5.a5.f#5.e5.f#5.c#5.e5.','a5.a5.c#6.a5.b5.a5.g#5.e5.','d5.f5.a5.f5.d5.c5.a4.d5.','c#5.f5.g#5.c#6.b5.g#5.f5.c#5.']}),
  B:S('F#m D E C#',{k:'x..x..x.x..x..x.',s:'....x.......x..x',h:'xxxxxxxxxxxxxxxx',bass:'dist',inst:'bell',lead:['f#5..f#5..c#5.f#5..a5..g#5.','f#5..d5..a4.d5..f#5..a5.','g#5..e5..b4.e5..g#5..b5.','c#6..g#5..f5.c#5...f5.g#5.']}),
  C:S('F#m D E C#',{pad:1,s:'....x.......x...',inst:'pluck',lead:['f#4...a4...c#5...a4...','f#4...a4...d5...a4...','e4...g#4...b4...g#4...','f4...g#4...c#5.......']})}},
 {name:'Coast Road Breaks',for:3,style:'Drum and bass',bpm:172,vol:0.71,form:'IABBABBC',sec:{
  I:S('FM9 Em7 Dm9 CM9',{keys:'x.....x...x.....',h:'x.x.x.x.x.x.x.x.'}),
  A:S('FM9 Em7 Dm9 CM9 FM9 Em7 Dm9 G7',{k:'x.........x.....',s:'....x..o.o..x..o',h:'x.x.x.x.x.x.x.x.',bass:'roll',keys:'x.....x...x.....'}),
  B:S('FM9 Em7 Dm9 CM9 FM9 Em7 Am7 G7',{k:'x.x.......xx....',s:'....x..o.o..x..o',h:'x.xxx.x.x.xxx.x.',bass:'roll',keys:'x.....x...x.....',inst:'flute',lead:['e5...g5...a5.g5...e5.','d5.....b4.g4.......','f5...e5...d5.c5...a4.','g4...a4.c5.e5.......','a5...c6...b5.a5...e5.','g5.....e5.b4.......','c5...e5...a5.g5...e5.','d5.......b4...d5...']}),
  C:S('Am7 G7 FM9 Em7',{keys:'x.......x.......',pad:1,h:'....x.......x...',inst:'flute',lead:['e5.......c5.......','d5.......b4.......','c5...a4...e5.......','b4...............']})}},
 {name:'City Line 2AM',for:1,style:'City pop',bpm:116,swing:.08,vol:1.03,form:'IABABCBB',sec:{
  I:S('FM7 G Em7 Am7',{k:'x...x...x...x...',h:'..x...x...x...x.',keys:'x..x..x...x..x..',bass:'slap'}),
  A:S('FM7 G Em7 Am7 FM7 G Am7 Am7',{k:'x...x...x...x...',s:'....x.......x...',h:'x.x.x.x.x.x.x.xx',bass:'slap',keys:'x..x..x...x..x..',inst:'pluck',lead:['_...c5.e5.g5...e5.c5.','d5...b4.d5.......','_...e5.g5.b5...g5.e5.','c5...e5.a5.......','_...c5.e5.g5...e5.c5.','d5...g5.b5.......','c6..b5..g5.e5.......','a5.......e5.......']}),
  B:S('FM7 G Em7 Am7 FM7 G Em7 Am7',{k:'x...x...x...x...',s:'....x.......x..o',h:'..x...x...x...x.',bass:'slap',pad:1,keys:'x..x..x...x..x..',inst:'super',lead:['a5..g5..e5.g5...e5.d5.','d5..e5..g5.b4.......','g5..e5..d5.e5...b4.d5.','c5..d5..e5.a4.......','a5..b5..c6.b5...a5.g5.','g5..a5..b5.d5.......','e5..g5..b5.a5...g5.e5.','a5...............']}),
  C:S('Dm7 Em7 FM7 G',{k:'x.......x.......',h:'..x...x...x...x.',pad:1,bass:'eighth',inst:'flute',lead:['f5...a5...c6...a5...','g5...b5...e5.......','a5...c6...e5.......','d5...g5...b5.......']})}},
 {name:'Redline Rivals',for:3,style:'Racing rock',bpm:166,vol:0.34,form:'IABABCBB',sec:{
  I:S('E5 E5 C5 D5',{gtr:'x.xxx.xxx.xxx.x.',h:'x...x...x...x...'}),
  A:S('E5 E5 C5 D5 E5 E5 C5 B5',{k:'x.....x.x.......',s:'....x.......x...',h:'x.x.x.x.x.x.x.x.',bass:'eighth',gtr:'x.xxx.xxx.xxx.x.'}),
  B:S('Em C D Bm Em C D D',{k:'x..x..x.x..x....',s:'....x.......x...',h:'x.x.x.x.x.x.x.x.',bass:'eighth',gtr:'x.......x.......',inst:'solo',lead:['b4..d5..e5.g5.f#5.e5.d5.','e5.......c5.d5.e5.g5.','f#5..a5..f#5.d5.e5.f#5.a5.','b5.......g5.f#5.e5.d5.','e5..g5..b5.d6.b5.a5.g5.','g5.......e5.f#5.g5.b5.','a5..f#5..d5.f#5.a5.b5.d6.','a5.......f#5.d5.b4.d5.']}),
  C:S('C D Em Em C D B5 B5',{k:'x.......x.......',s:'....x.......x...',h:'x...x...x...x...',bass:'eighth',gtr:'x...............',inst:'solo',lead:['g5.......e5.......','a5.......f#5.......','b5...............','_...e5.f#5.g5.a5.b5.d6.','e6.......d6.b5.g5.e5.','d6.......a5.f#5.d5.f#5.','b5...............','b5.......f#5...d#5...']})}},
 // ---- easy courses: slow and loose ----
 {name:'Lantern Road',for:1,style:'Lo-fi hip-hop',bpm:88,swing:.17,vol:0.62,form:'IABAB',sec:{
  I:S('Dm9 G7 CM9 Am7',{h:'x.x.x.x.x.x.x.x.',keys:'x.....x...x.....'}),
  A:S('Dm9 G7 CM9 Am7',{k:'x.....x.x.......',s:'....x.......x..o',h:'x.x.x.x.x.x.x.x.',bass:'sub',keys:'x.....x...x.....',inst:'pluck',lead:['a4...c5.d5...f5...','b4.....g4.d5.......','e5...d5...b4.g4...','c5.......a4.......']}),
  B:S('Dm9 G7 CM9 Am7 Dm9 G7 CM9 Am7',{k:'x.....x.x..x....',s:'....x.......x..o',h:'x.xxx.x.x.xxx.x.',bass:'sub',keys:'x.....x...x.....',inst:'flute',lead:['f5...e5...d5.a4...','b4.....d5.g4.......','e5...d5...b4.g4...','a4.......c5.d5.e5.g5.','a5...f5...e5.d5...','f5.....d5.b4.......','g5...e5...d5.b4...','c5.......a4.......']})}},
 {name:'Chrome Sunset',for:1,style:'Synthwave',bpm:106,vol:0.99,form:'IABACB',sec:{
  I:S('Am F C G',{bass:'eighth',pad:1,arp:1}),
  A:S('Am F C G',{k:'x.......x.......',s:'....x.......x...',h:'x.x.x.x.x.x.x.x.',bass:'eighth',arp:1,pad:1,inst:'pluck',lead:['a4...c5...e5.......','f5...c5...a4.......','g4...c5...e5.......','d5...b4...g4.......']}),
  B:S('Am F C G Am F C G',{k:'x.......x.x.....',s:'....x.......x...',h:'x.x.x.x.x.x.x.x.',bass:'eighth',pad:1,inst:'super',lead:['e5.......c5...a4...','c5.......a4...f4...','g4.......c5...e5...','d5...........b4...','e5.......a5...g5...','f5.......e5...c5...','e5...g5...c6.......','b5.......g5...d5...']}),
  C:S('F G Am Am',{pad:1,arp:1,k:'x.......x.......',inst:'flute',lead:['a5.......f5.......','b5.......d5.......','c6...b5...a5...e5...','a5...............']})}},
 {name:'Convenience Store Funk',for:1,style:'Funk',bpm:112,swing:.1,vol:1.1,form:'IABACB',sec:{
  I:S('Em7 A7',{k:'x.....x...x.....',s:'....x..o.o..x...',h:'xxx.xxx.xxx.xxx.',bass:'slap'}),
  A:S('Em7 A7 Em7 A7',{k:'x.....x...x.....',s:'....x..o.o..x...',h:'xxx.xxx.xxx.xxx.',bass:'slap',keys:'x..x.x....x.x...',inst:'pluck',lead:['_...e5.g5.a5...g5.e5.','_...c#5.e5.a5.......','_...b5.a5.g5...e5.d5.','e5...c#5...a4.......']}),
  B:S('Em7 A7 Em7 A7 CM7 D Em7 Em7',{k:'x..x..x...x.....',s:'....x..o.o..x..o',h:'xxx.xxx.xxx.xxx.',bass:'slap',keys:'x..x.x....x.x...',inst:'brass',lead:['e4..g4..a4.b4...a4.g4.','a4..g4..e4.c#4.......','b4..a4..g4.e4...d4.e4.','g4..e4..c#4.a3.......','g4..b4..g4.e4...g4.b4.','a4..f#4..d4.a4.......','b4...g4...e4...d4...','e4...............']}),
  C:S('CM7 D Em7 Em7',{k:'x...x...x...x...',h:'..x...x...x...x.',bass:'slap',pad:1,inst:'flute',lead:['e5...g5...b5.......','a5...f#5...d5.......','g5.......e5.......','b5...............']})}},
 // ---- medium courses: a steady four on the floor ----
 {name:'Harbour Shuffle',for:2,style:'Night house',bpm:126,swing:.06,vol:1.05,form:'IABACB',sec:{
  I:S('Cm7 Fm7 G#M7 A#',{k:EURO.k,h:EURO.h,keys:'x..x..x...x..x..'}),
  A:S('Cm7 Fm7 G#M7 A#',{...EURO,bass:'gallop',keys:'x..x..x...x..x..',inst:'pluck',lead:['_...c5.d#5.g5.......','_...c5.f5.g#5.......','_...d#5.g5.c6...g5.d#5.','f5.......d5.......']}),
  B:S('Cm7 Fm7 G#M7 A# Cm7 Fm7 G#M7 A#',{...EURO,h:'x.xxx.xxx.xxx.xx',bass:'gallop',keys:'x..x..x...x..x..',inst:'super',lead:['g5..d#5..c5.g5...a#5.g5.','g#5..f5..c5.g#5...g5.f5.','d#5..g5..c6.a#5...g5.d#5.','f5.......d5.......','c6..a#5..g5.d#5...f5.g5.','g#5..g5..f5.c5.......','c5..d#5..g5.g#5...g5.d#5.','d5...f5...a#5.......']}),
  C:S('G#M7 A# Cm7 Cm7',{pad:1,h:EURO.h,inst:'flute',lead:['c6.......g#5.......','a#5.......f5.......','g5.......d#5.......','c5...............']})}},
 {name:'Paper Fans',for:2,style:'Tokyo club',bpm:130,vol:0.4,form:'IABACB',sec:{
  I:S('E5 E5 F5 E5',{taiko:'x..x..x.x..x..x.',inst:'koto',lead:['b5.a5b5.c6.b5.a5.f5.e5..','e5.f5a5.f5.e5.c5.b4.e5..','f5.a5c6.a5.f5.c6.b5.a5..','b5.a5f5.e5.f5.e5.c5.b4..']}),
  A:S('E5 E5 F5 E5',{k:'x..x..x.x..x..x.',s:'....x.......x...',h:'x.xxx.xxx.xxx.xx',bass:'dist',taiko:'......x.......xx',inst:'koto',lead:['b5.a5b5.c6.b5.a5.f5.e5..','_...b4.c5.e5.......','f5.a5c6.a5.f5.c6.b5.a5..','_...f5.e5.b4.......']}),
  B:S('E5 F5 Am F5 E5 F5 Am E5',{k:EURO.k,s:'....x.......x..x',h:'xxx.xxx.xxx.xxx.',bass:'dist',stab:'x..x..x.........',inst:'brass',lead:['e4..e4..f4.e4...b4...','a4..a4..c5.a4...f4...','e4..a4..b4.c5...b4...','c5..a4..f4.a4.......','e4..e4..f4.e4...b4...','c5..c5..b4.a4...f4...','a4..b4..c5.e5...c5...','b4.......e4.......']}),
  C:S('Am F E5 E5',{taiko:'x.....x.x.......',pad:1,inst:'koto',lead:['e5...c5...a5.......','f5...c5...a5.......','b5.a5.f5.e5.b4.......','e5...............']})}},
 {name:'Tunnel Vision',for:2,style:'Trance',bpm:138,vol:1.08,form:'IABACBB',sec:{
  I:S('Fm C# G# D#',{k:EURO.k,h:EURO.h,arp:1,bass:'gallop'}),
  A:S('Fm C# G# D#',{...EURO,bass:'gallop',arp:1,inst:'pluck',lead:['f5...g#5...c6.......','c#6...g#5...f5.......','d#5...g#5...c6.......','a#5...g5...d#5.......']}),
  B:S('Fm C# G# D# Fm C# G# D#',{...EURO,h:'x.xxx.xxx.xxx.xx',bass:'gallop',pad:1,inst:'super',lead:['c6...g#5...f5...c5...','c#6...g#5...f5...g#5...','c6...g#5...d#5...g#5...','a#5...g5...d#5.......','f5...g#5...c6...f6...','f6...c#6...g#5...f5...','d#6...c6...g#5...c6...','a#5.......g5...a#5...']}),
  C:S('C# D# Fm Fm',{pad:1,arp:1,inst:'flute',lead:['f5.......g#5.......','g5.......a#5.......','c6...............','g#5.......f5.......']})}},
 {name:'Smoke Signal',for:2,style:'Drift phonk',bpm:142,vol:0.35,form:'IABACB',sec:{
  I:S('Gm Gm D# D',{h:EURO.h,inst:'bell',lead:['g5.a#5.g5.d5.f5.g5.a#5.d6.','c6.a#5.g5.a#5.f5.g5.d5.f5.','d#5.g5.a#5.g5.d#5.g5.c6.a#5.','f#5.a5.d6.a5.f#5.a5.c6.d6.']}),
  A:S('Gm Gm D# D',{k:'x..x..x.x..x..x.',s:'....x.......x...',h:'x.xxx.xxx.xxx.xx',bass:'dist',inst:'bell',lead:['g5.a#5.g5.d5.f5.g5.a#5.d6.','c6.a#5.g5.a#5.f5.g5.d5.f5.','d#5.g5.a#5.g5.d#5.g5.c6.a#5.','f#5.a5.d6.a5.f#5.a5.c6.d6.']}),
  B:S('Gm D# F D',{...EURO,h:'xxxxxxxxxxxxxxxx',bass:'dist',inst:'bell',lead:['g5..g5..d5.g5..a#5..d6.','d#6..a#5..g5.d#5..g5..a#5.','c6..a5..f5.c6..a5..f5.','d6..a5..f#5.d6...c6.a5.']}),
  C:S('D# F Gm Gm',{pad:1,s:'....x.......x...',inst:'pluck',lead:['g4...a#4...d#5.......','a4...c5...f5.......','d5...a#4...g4.......','g4...............']})}},
 // ---- hard courses: flat out ----
 {name:'Hairpin Heart',for:3,style:'Eurobeat',bpm:161,vol:0.97,form:'IVPBCB',sec:{
  I:S('Em Em C D',{...EURO,bass:'gallop',inst:'brass',lead:['e4.e4g4.e4.b4.a4.g4.e4.','e4.e4g4.e4.d5.b4.a4.g4.','c4.c4e4.c4.g4.e4.g4.c5.','d4.d4f#4.d4.a4.f#4.a4.d5.']}),
  V:S('Em Em C D Em Em C D',{...EURO,bass:'gallop',stab:'..x...x...x...x.',inst:'pluck',lead:['e5..e5..g5.f#5.e5.b4...','e5..e5..a5.g5.f#5.e5...','c5..c5..e5.g5.e5.c5...','d5..f#5..a5.d5.......','e5..e5..g5.f#5.e5.b4...','b5..a5..g5.f#5.g5.e5...','g5..e5..c5.e5.g5.c6...','a5...f#5...d5...f#5...']}),
  P:S('Am Bm C D',{k:EURO.k,s:'....x...x.x.xxxx',h:'x.x.x.x.x.x.x.x.',bass:'eighth',pad:1,inst:'super',lead:['a4...c5...e5...a5...','b4...d5...f#5...b5...','c5...e5...g5...c6...','d5.f#5.a5.d6.c6.a5.f#5.a5.']}),
  B:S('C D Bm Em C D Em Em',{...EURO,bass:'gallop',stab:'..x...xx..x...xx',inst:'super',lead:['e5..g5..e5.g5.a5.b5...','a5..f#5..d5.f#5.a5.d6...','d6..b5..f#5.b5.a5.f#5...','g5..e5..b4.e5.g5.b5...','c6..b5..g5.e5.g5.c6...','d6..c6..a5.f#5.a5.d6...','e6..d6..b5.g5.b5.e6...','b5.........a5.g5.f#5.']}),
  C:S('Am Bm C D',{k:'x.......x.......',pad:1,arp:1,h:EURO.h,inst:'flute',lead:['e5.......c5.......','f#5.......d5.......','g5.......e5.......','a5...f#5...d5.......']})}}
];
// How long a race on easy, medium and hard courses lasts on average, in seconds. Songs are cut to that: the form is repeated
// after its intro, and always ends on a full chorus (B).
export const RACE=[0,109,77,81];
export function plan(s){const want=Math.round(RACE[s.for]*s.bpm/240/4)*4,o=[],put=f=>s.sec[f].ch.forEach((c,b,a)=>o.push([s.sec[f],b,b===a.length-1])),end=s.sec.B.ch.length,body=s.form.slice(1);
  put('I');for(let i=0;o.length<want-end;i++)put(body[i%body.length]);o.length=want-end;put('B');return o}
export const barsOf=s=>plan(s).length;
export const lengthOf=s=>barsOf(s)*240/s.bpm;
const hz=n=>440*2**((n-69)/12);
// A player for one song. step(t) sounds the next sixteenth at time t and returns false once the song is over.
export function player(ac,to,song){
  const out=ac.createGain();out.gain.value=song.vol;out.connect(to);const len=15/song.bpm,mk=(v,d)=>{const g=ac.createGain();g.gain.value=v;g.connect(d);return g};
  const duck=mk(1,out),echo=ac.createDelay(1),fb=mk(.32,echo),wet=mk(.3,out),send=mk(1,out);send.connect(echo);echo.delayTime.value=len*3;echo.connect(fb);echo.connect(wet);
  const drive=(k,fc)=>{const w=ac.createWaveShaper(),c=new Float32Array(257),l=ac.createBiquadFilter();for(let i=0;i<257;i++)c[i]=Math.tanh((i/128-1)*k);w.curve=c;l.type='lowpass';l.frequency.value=fc;w.connect(l);l.connect(duck);return w};
  const all=Object.values(song.sec),fuzz=all.some(s=>s.gtr||s.inst==='solo')?drive(9,3400):null,crush=all.some(s=>s.bass==='dist')?drive(6,1500):null;
  const nb=ac.createBuffer(1,ac.sampleRate,ac.sampleRate),nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
  // one oscillator through a lowpass that closes from fc to f2
  const osc=(type,f,t,d,v,{fc=0,f2=0,at=.003,hold=0,det=0,from=0,to=out}={})=>{const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.detune.value=det;if(from){o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(f,t+Math.min(d*.6,.09))}else o.frequency.value=f;
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+at);if(hold)g.gain.setValueAtTime(v,t+Math.max(at,hold));g.gain.exponentialRampToValueAtTime(.0008,t+d);
    if(fc){const l=ac.createBiquadFilter();l.type='lowpass';l.Q.value=1.2;l.frequency.setValueAtTime(fc,t);if(f2)l.frequency.exponentialRampToValueAtTime(f2,t+d);o.connect(l);l.connect(g)}else o.connect(g);g.connect(to);o.start(t);o.stop(t+d+.01)};
  const hiss=(t,d,v,type,fc,q=1)=>{const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=nb;f.type=type;f.frequency.value=fc;f.Q.value=q;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(f);f.connect(g);g.connect(out);s.start(t,Math.random()*.6);s.stop(t+d)};
  const INST={
   super:(n,t,d)=>{for(const[x,v]of[[-9,.085],[8,.085]])osc('sawtooth',hz(n),t,d+.05,v,{fc:4600,f2:2200,hold:d*.6,det:x,to:send});osc('square',hz(n-12),t,d,.035,{fc:2600,hold:d*.5,to:send})},
   brass:(n,t,d)=>{for(const x of[-7,7])osc('sawtooth',hz(n),t,Math.min(d,.5)+.04,.12,{fc:900,f2:3000,at:.012,hold:d*.4,det:x,to:send})},
   pluck:(n,t,d)=>{osc('square',hz(n),t,Math.min(d+.12,.5),.075,{fc:4200,f2:700,to:send});osc('triangle',hz(n),t,Math.min(d+.2,.6),.12,{to:send})},
   koto:(n,t,d)=>{const f=hz(n);osc('triangle',f,t,Math.min(d+.5,1.1),.24,{from:f*1.035,at:.002,to:send});osc('sawtooth',f,t,.22,.07,{fc:5200,f2:900,at:.002,to:send});osc('sine',f*3.01,t,.12,.05,{at:.001,to:send})},
   bell:(n,t)=>{const f=hz(n);osc('square',f,t,.3,.075,{fc:3800,f2:1700,at:.001,to:send});osc('square',f*1.504,t,.16,.055,{fc:4200,f2:1800,at:.001,to:send})},
   flute:(n,t,d)=>{osc('triangle',hz(n),t,d+.12,.2,{at:.03,hold:d*.8,to:send});osc('sine',hz(n+12),t,d*.7,.03,{at:.04,to:send})},
   solo:(n,t,d)=>{osc('sawtooth',hz(n),t,d+.06,.075,{hold:d*.9,at:.006,from:hz(n-.7),to:fuzz});osc('sawtooth',hz(n),t,d+.06,.05,{hold:d*.9,at:.006,det:9,to:send,fc:3200})}};
  const bass=(kind,c,q,t)=>{let r=28+((c.r+8)%12); // e1 to d#2
    if(kind==='gallop'){if(q%4)osc('sawtooth',hz(r+(q%4===2?12:0)),t,len*1.1,.3,{fc:1100,f2:300,to:duck})}
    else if(kind==='eighth'){if(q%2===0){osc('sawtooth',hz(r),t,len*2,.24,{fc:900,f2:260,hold:len,to:duck});osc('sine',hz(r),t,len*2,.16,{hold:len,to:duck})}}
    else if(kind==='808'){const l={0:3,3:3,6:4,10:5}[q];if(l)osc('sine',hz(r+(q===10?12:0)),t,len*l,.62,{hold:len*l*.5,from:hz(r+12),to:duck})}
    else if(kind==='dist'){const l={2:2,6:2,10:2,13:1,14:2}[q];if(l)osc('sine',hz(r+12*(q===13)),t,len*l*1.3,.42,{hold:len*l*.8,to:crush})}
    else if(kind==='roll'){const l={0:3,3:3,6:4,10:2,12:2,14:2}[q];if(l){osc('triangle',hz(r+(q===14?12:0)),t,len*l,.42,{hold:len*l*.6,to:duck});osc('sawtooth',hz(r+12),t,len*l,.07,{fc:500,to:duck})}}
    else if(kind==='sub'){const l={0:5,6:2,8:5,14:2}[q];if(l){osc('sine',hz(r+(q===14?12:0)),t,len*l,.5,{hold:len*l*.6,to:duck});osc('triangle',hz(r+12),t,len*l,.1,{to:duck})}}
    else if(kind==='slap'){const a={0:0,3:0,4:12,6:0,8:7,10:10,11:12,14:12}[q];if(a!==undefined)osc('sawtooth',hz(r+a),t,len*(a===12?1:1.9),.27,{fc:a===12?3200:1300,f2:260,to:duck})}};
  let st=0;const map=plan(song),total=map.length*16;
  return{song,len,out,step(t0){if(st>=total)return false;const[s,b,last]=map[st>>4],q=st%16,c=s.ch[b],t=t0+(q%2?len*(song.swing||0):0),hit=(k,p=s[k])=>p&&p[q]!=='.'?p[q]==='o'?.4:1:0;
    if(q===0&&b===0&&st&&s.k)hiss(t,1.1,.2,'highpass',5200);
    let v=hit('k');if(v){osc('sine',45,t,.2,.85,{from:165,at:.001});duck.gain.setValueAtTime(.4,t);duck.gain.linearRampToValueAtTime(1,t+len*2.4)}
    if(v=hit('s',s.s&&last&&q>11&&s.bass?'............xoxx':s.s)){hiss(t,.15,.42*v,'bandpass',1900,.8);osc('triangle',185,t,.09,.25*v,{from:290})}
    if(v=hit('h'))hiss(t,q%4===2?.07:.035,(q%4===2?.2:.13)*v,'highpass',8200);
    if(hit('taiko')){osc('sine',62,t,.42,.6,{from:120,at:.002});hiss(t,.06,.2,'lowpass',700)}
    if(s.bass)bass(s.bass,c,q,t);
    if(hit('stab'))for(const n of c.n)osc('sawtooth',hz(n+12),t,len*1.7,.062,{fc:3000,f2:900,to:duck});
    if(hit('keys'))for(const n of c.n){osc('sine',hz(n+12),t,len*7,.075,{to:send});osc('sine',hz(n+24),t,len*2,.022,{at:.001,to:send})}
    if(s.pad&&q===0)for(const n of c.n)osc('sawtooth',hz(n+12),t,len*16,.036,{fc:1300,at:len*2,hold:len*13,det:(n%3-1)*7,to:duck});
    if(s.arp)osc('square',hz(c.n[q%c.n.length]+(q%8>3?36:24)),t,len*1.4,.03,{fc:4000,to:send});
    if(hit('gtr')){let l=1;while(q+l<16&&s.gtr[q+l]==='.')l++;const r=40+((c.r+8)%12);for(const n of[0,7,12])osc('sawtooth',hz(r+n),t,len*l*.95,.07,{hold:len*l*.7,det:n?6:-4,to:fuzz})}
    if(s.lead){const L=s.lead[b],n=L[q];if(n>0){let d=1;while(q+d<16&&!L[q+d])d++;INST[s.inst](n,t,len*Math.min(d,8))}}
    st++;return true},
   stop(){const t=ac.currentTime;out.gain.setTargetAtTime(0,t,.12);setTimeout(()=>out.disconnect(),900)}}}
