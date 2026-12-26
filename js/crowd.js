// The hecklers at the corners. One bubble at a time for each player, picked by what the player has just done. No DOM.
// Original lines in the spirit of 90s drift video commentary, with American references.
export const LINES={
 start:['Try not to embarrass your mama.','Seat belt on? Not that it will help.','Somebody hold my corn dog. This will be bad.','Big day! Did the DMV sign off on this?','I drove nine hours from Ohio for this?'],
 idle:['Is this a race or a school zone?','Drift, coward! This is not the I-95!','My Uber driver slides more than that.','You lost? The Costco is the other way.','Sir, this is not a Wendy\'s drive-thru.','I have seen parades with more angle.','The ice cream truck just passed you, pal.','Wake me up when it goes sideways.'],
 shallow:['You call that angle? Bless your heart.','That was a lane change, not a drift!','My grandma\'s Buick leans more than that.','That slide had less spice than Iowa.','Angle so flat I thought it was Kansas.','That is a grocery run with extra steps.','Decaf drift! Give me the real stuff!','Diet drift. Zero angle, zero flavor.'],
 crash:['The rail was there yesterday too, genius!','That is coming out of your deposit.','You drive like a Walmart cart steers.','Call the insurance. And then call mom.','Jake is not going to cover that one.','Demolition derby is Saturday, buddy!','And that is why we can\'t have nice cars.','Nice parking job, Florida Man!','I have seen better lines at the DMV.'],
 good:['Okay, okay. You may eat at our table.','Not bad! For someone from New Jersey.','Hey, somebody read the manual!','That was almost worth the parking fee.','Better than the halftime show!','Fine. You get one (1) free refill.','I take back half of what I said.'],
 great:['SWEET BABY RAYS, that was sideways!','Put that one on the Fourth of July!','Hang it in the Smithsonian!','Bald eagles are crying right now!','Now THAT is how you waste a tire!','Somebody get this driver a brisket!'],
 fumble:['Ooh, dropped it like a fly ball.','Fumble! Turnover on downs!','So close. Participation trophy for you.','All hat, no cattle.','You had it! Then you were you again.'],
 passed:['You just got passed. By THAT!','They went by like you were a toll booth.','Check your mirrors. Oh wait, too late.','Go on, wave at them. Be polite.'],
 pass:['There we go! Rude! I love it!','Passed them like a kidney stone!','That is a Black Friday move right there!'],
 last:['Last place! At least nobody is behind you.','The snack truck is catching you!','Your participation ribbon is in the mail.','Slower than dial-up, this one.'],
 lead:['First place? Did everyone else stop?','Do not choke now. Atlanta did.','Enjoy it. It is lonely up there.'],
 chain:['It is like a conga line at a wedding!','Get a room, you two!','Closer! Like the last parking spot!'],
 jump:['The Duke boys want their stunt back!','That was NOT on the GPS!','Evel would be proud. The cops, less so.','Shortcut! Like a true American!'],
 nitro:['Smells like freedom and bad decisions!','There goes the gas money!'],
 wrong:['Other way, Columbus!','Recalculating... recalculating...'],
};
// Bubbles belong to spectators at corners and never move. The line is picked while the corner is still out of sight, so it
// is already up when the player arrives and can be read all the way through the bend.
const NEAR=300,FAR=680,PAST=420,GAP=2.2,KEEP=5; // px along the road: where a bubble may go up, and how far behind it comes down; seconds of quiet after one; how long a reaction waits for a corner
const RANK={jump:5,crash:4,great:4,wrong:4,fumble:3,passed:3,pass:3,good:2,nitro:2,chain:2,shallow:1,start:5};
const bags={};
function draw(k){let b=bags[k];if(!b?.length){b=bags[k]=LINES[k].map((_,i)=>i).sort(()=>Math.random()-.5)}return LINES[k][b.pop()]}
export const newTalk=()=>({say:null,quiet:0,want:'start',wantT:12,idle:0,last:-1,was:{}});
// t: this player's talk state; place 1 = leading; spots: the hecklers' corners along the road
export function heckle(t,c,place,field,spots,T,dt){
  const w=t.was,want=(k,keep=KEEP)=>{if(!t.want||t.wantT<=0||(RANK[k]||0)>=(RANK[t.want]||0)){t.want=k;t.wantT=keep}};
  t.idle=c.drift||c.air?0:t.idle+dt;t.wantT-=dt;
  if(c.hit>.25&&!(w.hit>.25))want('crash');
  if(c.air&&!w.air)want('jump',7);else if(c.nt>0&&!(w.nt>0))want('nitro');
  if(c.pop&&c.pop!==w.pop){if(c.pop.v>=3000)want('great');else if(c.pop.v>=700)want('good');else if(c.pop.v)want('shallow');else if(c.pop.bad)want('fumble')}
  if(place>w.place)want('passed');else if(place<w.place)want('pass');
  if(c.wrong>1.2&&!(w.wrong>1.2))want('wrong');
  if(c.chain>2&&!(w.chain>2))want('chain');
  Object.assign(w,{hit:c.hit,air:!!c.air,nt:c.nt,pop:c.pop,place,wrong:c.wrong,chain:c.chain});
  const ahead=q=>{let d=q.i-c.i;if(T.loop){d=((d%T.n)+T.n)%T.n;if(d>T.n/2)d-=T.n}return d*T.d};
  if(t.say){const y=t.say,d=ahead(y.spot);y.t+=dt;if(d<-PAST||d>FAR+300||c.done)y.end=(y.end||0)+dt;if(y.end>.3){t.say=null;t.quiet=GAP}return}
  if((t.quiet-=dt)>0||c.done)return;
  let spot=null;for(const q of spots){const d=ahead(q);if(d>NEAR&&d<FAR&&q.i!==t.last){spot=q;break}}if(!spot)return;
  let k=t.want&&t.wantT>0?t.want:null;
  if(!k)k=t.idle>5?'idle':field>1&&place===field&&Math.random()<.6?'last':field>1&&place===1&&Math.random()<.5?'lead':Math.random()<.5?'idle':'shallow';
  t.want=null;t.last=spot.i;t.say={s:draw(k),k,t:0,spot}}
export function wrapText(s,n){const o=[''];for(const w of s.split(' ')){if(o.at(-1)&&(o.at(-1)+' '+w).length>n)o.push(w);else o[o.length-1]+=(o.at(-1)?' ':'')+w}return o}
// ---- emotes over the cars ----
// The tC throws its own at whoever it has just passed. n: how many fingers; face: which face.
export const EMOTES=[{n:1,s:'LATER!'},{n:2,s:''},{n:1,s:'BYE BYE'},{n:1,s:'隼'},{n:2,s:'EAT IT'},{n:1,s:'TOO SLOW'}];
// Whoever is in front taunts the rest every few seconds: the tC in its own way, all others with a face.
export const TAUNTS={tc:[{n:1,s:'CATCH ME'},{n:2,s:'KEEP UP!'},{n:1,s:'NICE VIEW?'},{n:1,s:'隼'},{n:2,s:'YAWN'},{n:1,s:'STILL HERE'}],
 all:[{face:1,s:'CATCH ME!'},{face:1,s:'KEEP UP!'},{face:1,s:'TOO EASY'},{face:1,s:'NICE VIEW?'},{face:1,s:'YAWN...'},{face:1,s:'HURRY UP!'},{face:1,s:'SEE YA!'},{face:1,s:'ANY DAY NOW'}]};
const SHOW=1.9,FIRST=2.5,EVERY=6.5,MORE=2.5; // seconds: on screen, before a new leader's first taunt, then between taunts, plus up to this much
const next=(c,k,L)=>(c[k]=((c[k]??Math.random()*L.length|0)+1)%L.length);
export function emotes(cars,dt,lead){
  for(const c of cars){c.emoCd=Math.max(0,(c.emoCd||0)-dt);if(c.emo&&(c.emo.t+=dt)>SHOW)c.emo=null;if(c!==lead)c.tauntT=FIRST;if(c.spec.id!=='ant10')continue;const was=c.behind||(c.behind=new Map());
    for(const o of cars){if(o===c)continue;const g=c.s-o.s;if(g<-20)was.set(o,1);else if(g>34&&was.get(o)){was.delete(o);if(!c.done&&!o.done&&!c.emoCd&&g<420){c.emo={...EMOTES[next(c,'emoN',EMOTES)],t:0};c.emoCd=2.6}}}}
  if(lead&&cars.length>1&&!lead.done&&(lead.tauntT=(lead.tauntT??FIRST)-dt)<=0&&!lead.emoCd){const L=lead.spec.id==='ant10'?TAUNTS.tc:TAUNTS.all;lead.emo={...L[next(lead,'tauntN',L)],t:0,taunt:1};lead.emoCd=2.6;lead.tauntT=EVERY+Math.random()*MORE}}
