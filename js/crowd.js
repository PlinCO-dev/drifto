// The hecklers by the road. One bubble at a time for each player, picked by what the player has just done. No DOM.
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
const GAP=6.5,KEEP=1.6; // seconds of quiet between bubbles; how long a reaction may wait for a spectator to be in view
const RANK={jump:5,crash:4,great:4,wrong:4,fumble:3,passed:3,pass:3,good:2,nitro:2,chain:2,shallow:1,start:5};
const bags={};
function draw(k){let b=bags[k];if(!b?.length){b=bags[k]=LINES[k].map((_,i)=>i).sort(()=>Math.random()-.5)}return LINES[k][b.pop()]}
export const newTalk=()=>({say:null,quiet:1.2,want:'start',wantT:6,idle:0,was:{}});
// t: this player's talk state; place 1 = leading; fan: the nearest spectator in view, or null
export function heckle(t,c,place,field,fan,dt){
  const w=t.was,want=(k,keep=KEEP)=>{if(!t.want||t.wantT<=0||(RANK[k]||0)>=(RANK[t.want]||0)){t.want=k;t.wantT=keep}};
  t.idle=c.drift||c.air?0:t.idle+dt;t.wantT-=dt;
  if(c.hit>.25&&!(w.hit>.25))want('crash');
  if(c.air&&!w.air)want('jump',3);else if(c.nt>0&&!(w.nt>0))want('nitro');
  if(c.pop&&c.pop!==w.pop){if(c.pop.v>=3000)want('great');else if(c.pop.v>=700)want('good');else if(c.pop.v)want('shallow');else if(c.pop.bad)want('fumble')}
  if(place>w.place)want('passed');else if(place<w.place)want('pass');
  if(c.wrong>1.2&&!(w.wrong>1.2))want('wrong');
  if(c.chain>2&&!(w.chain>2))want('chain');
  Object.assign(w,{hit:c.hit,air:!!c.air,nt:c.nt,pop:c.pop,place,wrong:c.wrong,chain:c.chain});
  if(t.say){if((t.say.t+=dt)>t.say.l){t.say=null;t.quiet=GAP}return}
  if((t.quiet-=dt)>0||!fan||c.done)return;
  let k=t.want&&t.wantT>0?t.want:null;
  if(!k&&t.quiet<-1.5)k=t.idle>5?'idle':field>1&&place===field?'last':field>1&&place===1&&Math.random()<.5?'lead':c.drift&&Math.abs(c.slip)<.3?'shallow':Math.random()<.5?'idle':'shallow';
  if(!k)return;const s=draw(k);t.want=null;t.say={s,k,t:0,l:1.7+s.length*.045,x:fan.x,y:fan.y};}
export function wrapText(s,n){const o=[''];for(const w of s.split(' ')){if(o.at(-1)&&(o.at(-1)+' '+w).length>n)o.push(w);else o[o.length-1]+=(o.at(-1)?' ':'')+w}return o}
