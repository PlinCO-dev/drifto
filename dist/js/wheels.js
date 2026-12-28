// The wheel and tyre shop: wheels, smoke colours and the big smoke compound. It opens with the second run through the career.
// Everything is bought once and fits every car; each car remembers what it has on. No DOM.
const W=(name,info,cost,f)=>({name,info,cost,f}),TAU=Math.PI*2,{abs,cos,sin,PI}=Math;
// A wheel is a drawing: a = angle round the hub (0 to the right, a quarter turn is up), r = distance from it, 0 the middle, 1 the
// edge of the rim. Answers a colour. All of them are drawn here from basic shapes, after the classics whose names they carry.
const K=[12,12,15],SV=[206,209,214],LT=[238,240,244],GY=[132,136,144],WH=[246,246,244];
const off=(a,n,at=0)=>((((a-at)*n/TAU)%1+1.5)%1-.5)*TAU/n; // angle from the nearest of n evenly spaced directions
const bar=(a,r,n,w,at=0)=>r*abs(sin(off(a,n,at)))<w; // n straight spokes, w = half their width
const flat=(a,r,n,at=0)=>r*cos(off(a,n,at)); // distance out along the nearest direction: for windows with a straight edge
const dots=(a,r,n,R,s,at=0)=>{const d=off(a,n,at);return Math.hypot(r*cos(d)-R,r*sin(d))<s};
const star=(a,n,out,inn,at=0)=>{const t=abs(off(a,n,at)),h=PI/n;return out*inn*sin(h)/(out*sin(t)+inn*sin(h-t))}; // edge of an n-pointed star
const mesh=(a,r,n,k,w)=>bar(a+r*k,r,n,w)||bar(a-r*k,r,n,w);
const lip=(r,c=SV)=>c.map(v=>Math.min(255,v*(r>.95?.72:r>.9?1.14:r>.8?1:r>.76?.82:r>.68?1.08:.8))); // polished steps
const hub=(a,r,R=.27,at=PI/4,h=.15)=>r<h||dots(a,r,4,R,.055,at); // centre bore and four nuts
const D45=PI/4,UP=PI/2;
const BZ=[164,122,76],GM=[108,111,120];
const thin=(r,c)=>c.map(v=>Math.min(255,v*(r>.96?.75:r>.92?1.18:.92))),nuts=(a,r)=>r<.1||dots(a,r,5,.19,.036,UP);
const six=(a,r,c,rim)=>r>.88?thin(r,rim):nuts(a,r)?K:r<.27||bar(a,r,6,.075+.06*r)?c:K,five=(a,r)=>r<.3||bar(a,r,5,.13+.05*r,UP);
const twin=(a,r,n,gap,w,at)=>abs(r*abs(sin(off(a,n,at)))-gap)<w&&cos(off(a,n,at))>0; // spokes in parallel pairs
const fork=(a,r,n,from,open,w,at)=>r<from?bar(a,r,n,w*1.25,at):abs(r*abs(sin(off(a,n,at)))-(r-from)*open)<w; // a spoke that splits in two
export const WHEELS={
 superrap:W('Bridgestone Super Rap','Plain white steel look with a ring of round holes.',12000,(a,r)=>hub(a,r,.25,0)||dots(a,r,16,.58,.065)?K:r>.95?SV:r>.42&&r<.46?SV:WH),
 mkone:W('SSR Mk.1','A solid spun disc and a ring of rivets.',12000,(a,r)=>r<.13?LT:dots(a,r,4,.25,.05,D45)||dots(a,r,12,.72,.04)?GY:r>.95?GY:[208,214,220].map(v=>v*(.9+.14*abs(cos(a*2-.6))))),
 racingfive:W('Enkei Racing 5','Five slim spokes from a round hub.',14000,(a,r)=>r>.64?lip(r):hub(a,r)?K:r<.33||bar(a,r,5,.075,UP)?SV:K),
 hayashicr:W('Hayashi CR','Eight thin spokes in a deep silver bowl.',14000,(a,r)=>r>.67?lip(r):hub(a,r,.24)?K:r<.34||bar(a,r,8,.045,PI/8)?SV:K),
 watanabe:W('Watanabes','Eight black spokes. The mountain pass classic.',16000,(a,r)=>r>.76?[58,52,54].map(v=>v*(r>.94?.6:r>.88?1.25:1)):hub(a,r)?K:r<.36||bar(a,r,8,.085,PI/8)?[72,66,68]:K),
 longchamp:W('SSR Longchamp','Six wedge spokes, wide where they meet the lip.',16000,(a,r)=>r>.6?lip(r):hub(a,r,.24)?K:r<.27||bar(a,r,6,.05+.13*r)?SV:K),
 baja:W('Enkei Baja','Twelve wire-thin blades.',16000,(a,r)=>r>.84?lip(r):hub(a,r,.24,0)?K:r<.36?GY:bar(a,r,12,.028)?LT:r<.5?[44,46,52]:K),
 apache:W('Enkei Apache','A crossed X with forked ends.',18000,(a,r)=>r>.7?lip(r):hub(a,r,.24)?K:r<.27||(r<.48?bar(a,r,4,.085,D45):abs(r*abs(sin(off(a,4,D45)))-(r-.48)*.55)<.05)?LT:K),
 feroce:W('August Feroce','A square lattice, like a waffle iron.',18000,(a,r)=>{if(r>.62)return lip(r);if(hub(a,r,.28))return K;const x=abs(r*cos(a)),y=abs(r*sin(a));return r<.25||abs(x-.21)<.07||abs(y-.21)<.07||r>.57?SV:K}),
 compe:W('Enkei Compe 5','One big five-pointed star, right out to the edge.',18000,(a,r)=>r>.86?lip(r):hub(a,r,.26)?K:r<star(a,5,.92,.34,UP)?[176,178,184]:K),
 fiveofive:W('Hayashi 505','A charcoal star sunk in a grey dish.',18000,(a,r)=>r>.62?lip(r,[158,160,166]):hub(a,r,.24,0)?K:r<star(a,5,.74,.32,UP)?[74,72,84]:K),
 rabbit:W('Wonder Rabbit','Four fat paws with a dark edge.',18000,(a,r)=>r>.7?lip(r):hub(a,r,.26,0)?K:bar(a,r,4,.15)||r<.3?SV:bar(a,r,4,.2)?GY:K),
 ap:W('Enkei AP Racing','A pale gold four-pointed star.',20000,(a,r)=>r>.58?lip(r):hub(a,r,.28,0)?K:r>.52||r<star(a,4,.56,.24)?[196,186,122]:K),
 mktwo:W('SSR Mk.2','A blood red X behind a silver step.',20000,(a,r)=>r>.65?lip(r):hub(a,r,.25)?K:r>.59||r<.3||abs(off(a,4))>.18+1.1*(r-.3)?[204,40,42]:K),
 mkthree:W('SSR Mk.3','Eight slate spokes, thick and flat.',20000,(a,r)=>r>.62?lip(r):hub(a,r)?K:r<.3||bar(a,r,8,.09)?[86,88,106]:K),
 tosco:W('Tosco','Grey plates with every other one left out.',20000,(a,r)=>r>.7?lip(r):r<.14?K:r<.48?abs(r-.32)<.02||bar(a,r,12,.012)?[70,72,70]:[122,124,118]:abs(off(a,6,UP))<.27?[128,130,124]:K),
 equip:W('Work Equip','An eight-pointed star drawn in thin bright lines.',22000,(a,r)=>r>.73?lip(r,[176,178,184]):r<.12?K:r<.19||bar(a,r,8,.028)||abs(r-star(a,8,.74,.34))<.045?LT:K),
 ame:W('AME','Eight open petals of fine wire.',22000,(a,r)=>r>.7?lip(r,[176,178,184]):r<.12?K:r<.17||bar(a,r,8,.022,PI/8)||abs(r-star(a,8,.72,.46))<.045?LT:K),
 devil:W('Devil Japan','Triple gold bars in a cross.',22000,(a,r)=>{if(r>.68)return lip(r);if(hub(a,r,.27,D45,.16))return K;const p=r*abs(sin(off(a,4)));return r<.34||p<.03||abs(p-.115)<.032?[214,172,104]:K}),
 adisc:W('Advan Racing Dish','A smooth dish cut by three slots and three slits.',24000,(a,r)=>hub(a,r,.27)||r>.44&&r<.8&&(abs(off(a,3,1.83))<.17||r*abs(sin(off(a,3,.78)))<.02)?K:r>.95?GY:[224,227,232]),
 athreea:W('Advan A3A','Three red lobes in a stepped polished lip.',24000,(a,r)=>r>.63?dots(a,r,12,.7,.035)?GY:lip(r):hub(a,r,.28)?K:flat(a,r,3,UP)>.44?K:[214,40,52]),
 athreee:W('Advan A3E','Gunmetal slab with two pink pinstripes.',24000,(a,r)=>{const y=abs(r*sin(a));return r>.76?[62,72,78].map(v=>v*(r>.94?.65:r>.88?1.3:1)):hub(a,r,.29)?K:y>.5?K:y>.43?[240,84,120]:[58,70,76]}),
 ssrmesh:W('SSR Mesh','Bronze lattice, wide silver lip.',26000,(a,r)=>r>.78?lip(r):r<.14?K:r<.3||r>.74||mesh(a,r,14,.95,.024)?[158,118,72]:K),
 enkeimesh:W('Enkei Mesh','Tight lattice in teal.',26000,(a,r)=>r>.77?lip(r,[176,180,186]):r<.17?K:r<.34||r>.72||mesh(a,r,16,.95,.024)?[82,186,196]:K),
 sakura:W('Hayashi Sakura','Crimson petals round a red cap.',28000,(a,r)=>r>.61?lip(r):r<.13?[206,36,70]:r<.17?LT:abs(r-.54*abs(cos(a*4))**.6)<.06||r<.24?[196,30,66]:K),
 jilba:W('SSR Jilba Racing','Eight sand gold blades with silver edges.',28000,(a,r)=>r>.65?lip(r):hub(a,r,.26,0)?K:bar(a,r,8,.075-.03*r)?[222,184,122]:bar(a,r,8,.13-.05*r)||r<.24?LT:K),
 starshark:W('SSR Starshark','A red star on top of another red star.',30000,(a,r)=>{if(r>.62)return lip(r);if(hub(a,r,.25))return K;const e=star(a,4,.6,.26,D45);return r<e-.05?[204,38,42]:r<e?LT:abs(r-star(a,4,.62,.2)+.03)<.05?[204,38,42]:K}),
 impul:W('Hoshino Impul','White aero cover, black cross, one red flash.',30000,(a,r)=>{const x=r*cos(a),y=r*sin(a);return r<.84&&bar(a,r,4,.12-.08*r)?K:x>.3&&x<.64&&y<-.08&&y>-.17?[214,36,44]:dots(a,r,12,.88,.045,PI/12)?K:r>.96?GY:[238,236,230]}),
 mugen:W('Mugen NR10','Machined plates and a ring of square windows.',30000,(a,r)=>hub(a,r,.24)?K:r>.55&&r<.71&&abs(off(a,12))<.17?K:r>.78?lip(r,[188,190,196]):r>.51&&r<.55||bar(a,r,12,.012,PI/12)&&r>.3?GY:[204,206,210]),
 crossline:W('Crossline','Red triangles woven through each other.',30000,(a,r)=>r>.71?lip(r,[176,178,184]):hub(a,r,.24)?K:r<.31||r>.65||abs(flat(a,r,3,-UP)-.34)<.045||abs(flat(a,r,3,-UP+.42)-.5)<.03?[222,48,46]:K),
 bilbo:W('Bilbo','Gold pinwheel in a gold ring.',32000,(a,r)=>{if(r>.68)return lip(r);if(hub(a,r,.24,0))return K;const d=off(a,4,D45);return r>.58||r<.3||abs(r*sin(d)-.13)<.035||abs(r*sin(d)+.13)<.035?[206,160,70]:K}),
 talon:W('Hayashi Racing Talon','Turbine rim, black claw in the middle.',32000,(a,r)=>r<.13?LT:r<.48&&bar(a,r,4,.15-.05*r)?K:r>.72&&r<.86&&!bar(a,r,12,.03)?K:r>.95?GY:SV),
 turbine:W('Hayashi CR Turbine','Bright disc with a slotted outer ring.',32000,(a,r)=>r<.16?K:r<.36?bar(a,r,4,.06,D45)?LT:K:r>.76&&r<.89&&!bar(a,r,18,.025)?K:r>.95?GY:[214,217,222]),
 albino:W('Weds Albino','A polished moon disc over a dark finned rim.',36000,(a,r)=>r<.13||dots(a,r,4,.24,.05,D45)?K:r<.75?[212,218,222].map(v=>v*(.92+.12*abs(cos(a-.8)))):r<.89?bar(a,r,30,.018)?GY:K:lip(r)),
 paramount:W('Enkei Paramount','Twenty painted panels. Impossible to miss.',40000,(a,r)=>r>.86?lip(r):hub(a,r,.25)?K:r<.4?SV:bar(a,r,20,.014,PI/20)?K:[[204,40,46],[24,132,204],[232,204,40],[244,244,240],[30,32,34],[20,120,70]][Math.floor(((a+TAU)%TAU)/TAU*20)%6]),
 // ---- modern ones: slim barrels, spokes right out to the edge ----
 csix:W('Motegi MR143 CS6','Six flat black spokes. Honest and tough.',18000,(a,r)=>six(a,r,[54,55,60],[36,37,42])),
 knp:W('Kansei KNP','Five broad silver arms with scooped sides.',18000,(a,r)=>r>.88?thin(r,SV):nuts(a,r)?K:five(a,r)?SV:K),
 dstwo:W('Aodhan DS02','Split black spokes in a polished lip.',20000,(a,r)=>r>.84?lip(r):nuts(a,r)?K:r<.24||fork(a,r,5,.4,.3,.045,UP)?[78,80,88]:K),
 dsone:W('Aodhan DS01','Black mesh, black lip, gold bolts.',22000,(a,r)=>r>.8?dots(a,r,20,.86,.035)?[226,190,84]:[46,47,54].map(v=>v*(r>.94?1.5:1)):nuts(a,r)?[110,112,120]:r<.24||r>.76||mesh(a,r,10,.6,.035)?[62,63,70]:K),
 tandem:W('Kansei Tandem','Five broad arms in gunmetal. Never slides alone.',22000,(a,r)=>r>.88?thin(r,GM):nuts(a,r)?K:five(a,r)?GM:K),
 dekagram:W('Konig Dekagram','Ten bronze spokes.',24000,(a,r)=>r>.88?thin(r,BZ):nuts(a,r)?K:r<.25||bar(a,r,10,.045,UP)?BZ:K),
 hypergram:W('Konig Hypergram','Twelve graphite spokes, light as they come.',24000,(a,r)=>r>.88?thin(r,GM):nuts(a,r)?K:r<.25||bar(a,r,12,.038,UP)?GM:K),
 ampliform:W('Konig Ampliform','Spokes that fork halfway into a web.',26000,(a,r)=>r>.89?thin(r,[84,86,94]):nuts(a,r)?K:r<.23||fork(a,r,8,.48,.5,.035,UP)?[104,106,116]:K),
 cseight:W('ESR CS8','Five split silver spokes and a riveted lip.',26000,(a,r)=>r>.78?dots(a,r,20,.85,.03)?GY:lip(r):nuts(a,r)?K:r<.24||twin(a,r,5,.1,.042,UP)?LT:K),
 nt:W('Enkei NT03+M','Ten fine spokes in five pairs.',28000,(a,r)=>r>.88?thin(r,SV):nuts(a,r)?K:r<.27||bar(a,r,5,.034,UP+.24)||bar(a,r,5,.034,UP-.24)?SV:K),
 rpf:W('Enkei RPF1','Six twin spokes. Half the paddock runs them.',30000,(a,r)=>r>.86?thin(r,LT):nuts(a,r)?K:r<.24||twin(a,r,6,.082,.034,0)?SV:K),
 fiftycr:W('Gram Lights 57CR','Five gloss black spokes, curved in deep.',32000,(a,r)=>r>.88?thin(r,[44,45,52]):nuts(a,r)?[120,122,130]:r<.27||bar(a,r,5,.085+.05*r,UP)?r>.3&&bar(a,r,5,.02,UP+.1)?[126,128,140]:[58,59,68]:K),
 fiftydr:W('Gram Lights 57DR','Six gunmetal spokes, wide at the rim.',34000,(a,r)=>six(a,r,GM,[88,91,99])),
 kiwami:W('WORK Emotion CR Kiwami','Five bronze spokes, each split in two.',36000,(a,r)=>r>.88?thin(r,BZ):nuts(a,r)?K:r<.25||fork(a,r,5,.26,.42,.05,UP)?BZ:K),
 rgd:W('Advan Racing RG-D2','Six black spokes against a mirror lip.',38000,(a,r)=>r>.82?thin(r,LT):nuts(a,r)?[130,132,140]:r<.26||bar(a,r,6,.06+.03*r)?[56,57,65]:K),
 meister:W('WORK Meister S1','White five-spoke in a deep riveted dish.',40000,(a,r)=>r>.7?dots(a,r,24,.76,.026)?GY:lip(r):nuts(a,r)?GY:r<.27||bar(a,r,5,.11+.08*r,UP)?WH:[52,54,62]),
 lm:W('BBS LM','Crossed silver spokes, riveted lip, dark cap.',45000,(a,r)=>r>.8?dots(a,r,20,.85,.03)?GY:lip(r,LT):r<.12?[70,40,30]:nuts(a,r)?K:r<.24||r>.77||mesh(a,r,10,.55,.036)?[222,224,230]:K),
 te:W('Volk Racing TE37','Six forged bronze spokes. The one everybody wants.',50000,(a,r)=>six(a,r,BZ,[150,112,70])),
};
// Three levels, by price. The first is on sale as soon as the shop opens; the others open as points are earned on career stages
// from the second run on (save.purse).
export const LEVEL_AT=[0,1500000,3500000];
export const levelFor=id=>WHEELS[id].cost<=20000?1:WHEELS[id].cost<=28000?2:3;
export const levelsOpen=save=>LEVEL_AT.filter(v=>(save.purse||0)>=v).length;
export const byLevel=n=>Object.keys(WHEELS).filter(k=>levelFor(k)===n).sort((a,b)=>WHEELS[a].cost-WHEELS[b].cost);
// Shown in the shop above the wheels and on the Controls screen.
export const NOTICE='Wheel names and brands are trademarks of their respective owners and are used here only to identify the designs that inspired these drawings. Touge Drift is an independent fan-made game. It is not affiliated with, sponsored by or endorsed by any wheel maker. Wheels are sold for drift points only, never real money.';
export const BIG={name:'Big smoke',info:'Soft tyres that burn up in huge rolling clouds, like the Ebisu regulars. Looks only: grip stays the same.',cost:60000};
const C=(name,info,cost,...pal)=>({name,info,cost,pal});
export const SMOKES={
 pink:C('Sakura pink','Cherry blossom in the mirrors.',15000,[255,214,232],[250,160,200],[208,104,156]),
 blue:C('Sky blue','A cold front moving in.',15000,[210,238,255],[120,196,250],[66,134,210]),
 green:C('Wasabi','Clears the sinuses, and the road.',15000,[216,255,196],[140,226,96],[78,164,66]),
 orange:C('Sunset','The whole hill on fire.',18000,[255,226,178],[255,164,76],[214,104,40]),
 red:C('Brake light','Red, all the way back.',18000,[255,196,188],[242,92,80],[176,44,52]),
 purple:C('Violet','Late night, neon town.',18000,[234,210,255],[178,120,244],[116,70,186]),
 black:C('Midnight','Thick and dark. Your rivals will not see it coming.',24000,[120,124,142],[70,72,90],[38,40,54]),
 gold:C('Gold dust','For those who have earned it.',30000,[255,246,190],[246,204,84],[190,138,34]),
 rainbow:C('Matsuri','Festival colours, one after another.',45000,[255,214,232],[140,226,96],[66,134,210]),
};
const WHEEL_OF=['red','orange','gold','green','blue','purple','pink'];
export const smokeAt=(id,t)=>id==='rainbow'?WHEEL_OF[Math.floor(t*5)%7]:id; // the colour of a puff made at time t
// what is bought and what is on. Items are 'big', 's:<smoke>' and 'w:<wheel>'
export const item=k=>k==='big'?BIG:k[0]==='s'?SMOKES[k.slice(2)]:WHEELS[k.slice(2)];
export const ITEMS=['big',...Object.keys(SMOKES).map(k=>'s:'+k),...Object.keys(WHEELS).map(k=>'w:'+k)];
export const mine=(save,k)=>!!save.gear?.includes(k);
// {w: wheel, s: smoke colour, big} for one car, '' where it is stock
export function worn(save,car){const o=save.fit?.[car]||{};return{w:mine(save,'w:'+o.w)?o.w:'',s:mine(save,'s:'+o.s)?o.s:'',big:!!o.big&&mine(save,'big')}}
export function wear(save,car,part,v){const o={...worn(save,car),[part]:v};if(o.w||o.s||o.big)save.fit[car]=o;else delete save.fit[car]}
// The second time round every stage races like one further up the mountain; the last ones stay as they are,
// and so does Nagao Pass (7), which is already tight for a fully tuned car.
export const harder=(k,run)=>run>1&&k!==7?k+Math.floor((13-k)*.33):k;
