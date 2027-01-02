// Speedometers and tachometers: which one each car has from the factory, and the ones the shop sells. Data only, no DOM.
// Drawing is in js/gauges.js.
// Factory: unit k km/h or m mph, vmax top of the speedo, rmax top of the tacho and red its redline (x1000), tach which side the
// tacho sits on, big: the tacho is the larger dial, face / ink / needle / ring colours, lit: colour of the lettering at night,
// hot: speed from which the numbers turn amber, kind: anything other than two round dials.
const F=(unit,vmax,rmax,red,tach,o={})=>({unit,vmax,rmax,red,tach,face:'#14161d',ink:'#f2f2ea',needle:'#ff6a28',ring:'#3a3f4c',lit:'#a8f0b8',...o});
import {KITTED,kit} from './dims.js';import {bodyOf} from './data.js';
export const FACTORY={
 ae86:F('k',180,8,7.6,'r',{hot:100}),
 rps13:F('k',180,9,7.5,'r'),
 s15:F('k',180,9,7.5,'r',{ring:'#9aa2b0',needle:'#ff4a30',lit:'#ffb080'}),
 fd3s:F('k',180,9,8,'l',{big:1,ring:'#b8bec8'}),
 ap1:F('k',180,9,9,'l',{kind:'arc',ink:'#ff9a2a',lit:'#ff9a2a'}),
 jza80:F('k',180,8,6.8,'l',{big:1,lit:'#a0e8c8'}),
 r32:F('k',180,10,8,'r',{lit:'#ffb868'}),
 r34:F('k',180,10,8,'r',{big:1,ring:'#7c8698',needle:'#ff3a30',lit:'#ffd8a8'}),
 evo6:F('k',180,9,7,'l',{needle:'#ff3a30',lit:'#ff8a5a'}),
 gc8:F('k',180,9,8,'l',{needle:'#ff4a28',lit:'#8ce8a0'}),
 ant10:F('m',140,8,6.3,'l',{ring:'#8a909c',lit:'#ffab3a'}),
 bk:F('m',160,8,6.6,'l',{ring:'#9aa2b0',needle:'#ff3a30',lit:'#6cc0ff'}),
 fox:F('m',140,7,6,'r',{lit:'#8ce8a0'}),
 z28:F('m',120,8,6,'r',{ring:'#c8ccd4',ink:'#d8ecd0',lit:'#8ce8a0'}),
 c6:F('m',200,8,7,'r',{ring:'#8a909c',needle:'#ff3030',lit:'#c8f0ff'}),
 viper:F('m',200,7,6,'r',{face:'#eeeee6',ink:'#1c1e28',needle:'#e02820',ring:'#5a606c',lit:'#1c1e28'}),
 s550:F('m',160,8,6.8,'l',{ring:'#c8ccd4',lit:'#a8e0ff',needle:'#ff4030'}),
 a90:F('k',200,8,7,'l',{big:1,ring:'#c8202c',needle:'#ff3a30',lit:'#e8f0ff'}),
 hcat:F('m',200,8,6.2,'l',{ring:'#a02420',needle:'#ff3028',ink:'#f2f2ea',lit:'#ff6a5a'}),
};
for(const id of KITTED)FACTORY[kit(id)]=FACTORY[id];
// For sale. Bought once, they fit every car, and each car remembers which one it has. They keep the car's own redline and units.
export const DIALS={
 bar:{name:'Pixel bar',info:'The plain readout the game started with.',cost:0,kind:'bar'},
 white:{name:'White faces',info:'White dials, black numbers, blue glow after dark.',cost:8000,face:'#f0f0ea',ink:'#1a1c26',needle:'#e02820',ring:'#9aa2b0',lit:'#1a4ab8',dark:'#c8e4ff'},
 digi:{name:'Eighties digital',info:'Green bars climbing over a glowing number.',cost:12000,kind:'digi'},
 neon:{name:'Neon glow',info:'Pink and cyan tubes on a midnight face.',cost:15000,face:'#120c2c',ink:'#48e8f8',needle:'#ff48b0',ring:'#ff48b0',lit:'#48e8f8'},
 track:{name:'Track tacho',info:'One big rev counter with a shift light and a peak marker.',cost:20000,kind:'track'},
 hud:{name:'Head-up display',info:'Floats on the windscreen with nothing behind it.',cost:24000,kind:'hud'},
 carbon:{name:'Carbon and gold',info:'Woven faces in gold rings.',cost:28000,face:'#1c1e26',weave:'#2c303c',ink:'#ffe08a',needle:'#fff4d0',ring:'#e8b020',lit:'#ffe08a'},
 logger:{name:'Race logger',info:'Shift lights, a colour rev bar and the gear in the middle.',cost:35000,kind:'logger'},
};
export const SHOP=['',...Object.keys(DIALS)]; // '' is the factory one
export const has=(save,id)=>!id||DIALS[id]?.cost===0||!!save.dials?.includes(id);
export const fitted=(save,car)=>{const id=save.dial?.[car];return DIALS[id]&&has(save,id)?id:''};
// everything the drawing needs to know about one gauge in one car
export const spec=(car,id)=>({kind:'round',...FACTORY[car]||FACTORY[bodyOf(car)],...(id?{kind:'round',big:0,hot:0,dark:0,weave:0,...DIALS[id]}:{}),id:car+':'+(id||'')});
// what it reads: speed in the car's own units, and thousands of revs
export const KMH=.44,MPH=KMH*.6214;
export const reads=(D,spd,rpm)=>({v:spd*(D.unit==='m'?MPH:KMH),r:rpm*D.red});
