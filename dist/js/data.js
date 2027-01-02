// Cars and paints. Courses are in courses.js.
// power: thrust px/s², top: px/s, grip: lateral px/s² before the tyres let go, slide: lateral grip while sliding,
// real-world sizes are in dims.js. steer: yaw rate, awd: 0 (rear drive) .. 1 (pulls itself straight)
import {DIM,body,KITTED,kit} from './dims.js';
export const CARS=[
 {id:'ae86',make:'Toyota',code:'AE86',name:'Hachi-Roku',jp:'ハチロク',power:262,top:400,grip:930,slide:560,steer:3.35,awd:0,mass:.86,cyl:4,turbo:0,note:'Light and loyal. The easiest slide on the mountain.'},
 {id:'rps13',make:'Nissan',code:'RPS13',name:'One-Eighty',jp:'ワンエイティ',power:282,top:410,grip:920,slide:540,steer:3.3,awd:0,mass:.95,cyl:4,turbo:.7,note:'Pop-up drift classic. Holds long, smoky angles.'},
 {id:'s15',make:'Nissan',code:'S15',name:'Spec-R',jp:'スペックR',power:296,top:420,grip:960,slide:560,steer:3.3,awd:0,mass:.96,cyl:4,turbo:.8,note:'The balanced choice. Quick into and out of a slide.'},
 {id:'fd3s',make:'Mazda',code:'FD3S',name:'Rotary Seven',jp:'ロータリー',power:304,top:430,grip:1000,slide:570,steer:3.4,awd:0,mass:.95,cyl:9,turbo:.8,note:'Razor turn-in and a rotary that never stops revving.'},
 {id:'ap1',make:'Honda',code:'S2000',name:'AP1 Roadster',jp:'エスニセン',power:278,top:415,grip:1010,slide:555,steer:3.45,awd:0,mass:.9,cyl:4,turbo:0,note:'Open top, high revs, nervous tail. Tucks into the draft near the finish and slingshots past.'},
 {id:'jza80',make:'Toyota',code:'JZA80',name:'Two-Jay',jp:'ツージェイ',power:330,top:455,grip:940,slide:540,steer:3.0,awd:0,mass:1.12,cyl:6,turbo:1,note:'Straight-line monster. Needs a firm hand in hairpins.'},
 {id:'r32',make:'Nissan',code:'BNR32',name:'Godzilla',jp:'ゴジラ',power:312,top:440,grip:1040,slide:620,steer:3.0,awd:.6,mass:1.1,cyl:6,turbo:.9,note:'All-wheel grip. Flick it hard to break it loose.'},
 {id:'r34',make:'Nissan',code:'BNR34',name:'Midnight',jp:'ミッドナイト',power:326,top:450,grip:1060,slide:630,steer:2.95,awd:.65,mass:1.14,cyl:6,turbo:1,note:'Fastest out of any corner, heavy on the way in.'},
 {id:'evo6',make:'Mitsubishi',code:'CP9A',name:'Evo Six',jp:'エボシックス',power:308,top:420,grip:1070,slide:640,steer:3.3,awd:.7,mass:1.02,cyl:4,turbo:1,note:'Rally-bred. Loves rain and snow.'},
 {id:'gc8',make:'Subaru',code:'GC8',name:'Boxer 22B',jp:'ボクサー',power:304,top:420,grip:1050,slide:635,steer:3.25,awd:.65,mass:1.0,cyl:5,turbo:.9,note:'Off-beat boxer burble with huge traction.'},
 {id:'ant10',make:'Scion',code:'ANT10',name:'tC',jp:'ティーシー',power:276,top:408,grip:955,slide:555,steer:3.25,awd:0,mass:1.0,cyl:4,turbo:.6,note:'Glass-roof street coupe, swapped to rear drive for sliding.'},
 {id:'bk',make:'Hyundai',code:'BK',name:'Genesis Coupe',jp:'ジェネシス',power:320,top:445,grip:985,slide:550,steer:3.05,awd:0,mass:1.13,cyl:6,turbo:0,note:'Big V6, long wheelbase. Slow to swing, steady once sideways.'},
 {id:'fox',make:'Ford',us:1,code:'FOX',name:'Five-Oh',jp:'ファイブオー',power:292,top:418,grip:925,slide:545,steer:3.2,awd:0,mass:1.0,cyl:8,turbo:0,note:'Light American hatch, big V8. A grassroots drift favourite.'},
 {id:'z28',make:'Chevrolet',us:1,code:'Z/28',name:"'69 Camaro",jp:'カマロ',power:304,top:425,grip:905,slide:530,steer:2.95,awd:0,mass:1.13,cyl:8,turbo:0,note:'Classic muscle. Swings wide and stays there.'},
 {id:'c6',make:'Chevrolet',us:1,code:'C6',name:'Corvette Z06',jp:'コルベット',power:336,top:465,grip:1030,slide:575,steer:3.25,awd:0,mass:1.04,cyl:8,turbo:0,note:'Seven litres and wide tyres. Fast, flat and precise.'},
 {id:'viper',make:'Dodge',us:1,code:'SR II',name:'Viper GTS',jp:'バイパー',power:340,top:470,grip:985,slide:545,steer:3.1,awd:0,mass:1.09,cyl:10,turbo:0,note:'Ten cylinders, no mercy. Feed the power in gently.'},
 {id:'s550',make:'Ford',us:1,code:'S550',name:'Mustang GT',jp:'マスタング',power:322,top:448,grip:985,slide:555,steer:3.1,awd:0,mass:1.14,cyl:8,turbo:0,note:'Modern pony car. Predictable at big angles.'},
 {id:'hcat',make:'Dodge',us:1,code:'LC',name:'Challenger Hellcat',jp:'ヘルキャット',power:352,top:475,grip:930,slide:525,steer:2.8,awd:0,mass:1.25,cyl:8,turbo:.9,note:'Supercharged heavyweight. All the power, all the momentum.'},
];
// Cars that have to be won (diehard.js). They come after the regular ones, whose places in the list are saved and sent about.
// as: the regular car whose engine note and turbo they share.
const OWN={ae86:'Raijin',rps13:'Kitsune Racing',s15:'Aoi Garage',fd3s:'Momiji Works',jza80:'Matcha Sliders',r34:'Yoru Drive'};
export const FLEET=[...CARS,...KITTED.map(id=>{const c=CARS.find(c=>c.id===id);return{...c,id:kit(id),as:id,name:OWN[id],grip:c.grip*1.03,note:`One of the Ebisu regulars, on wide arches and a tall wing. Earned, never sold.`}}),
 {id:'a90',as:'jza80',make:'Toyota',code:'A90',name:'Mk5 Carbon',jp:'スープラ',power:350,top:472,grip:1015,slide:565,steer:3.25,awd:0,mass:1.02,cyl:6,turbo:1,note:'Wide body in bare carbon fibre, with a Two-Jay under the bonnet. Keep moving forward.'}];
export const STOCK=FLEET.length; // cars added in the Boss settings (mods.js) come after these
// The figures above are what a car is capable of. The faster it is, the more of that stays locked until it is upgraded
// (tuner.js gives it back), so no car gets by on stock parts. pace: 0 the slowest car .. 1 the fastest.
const finish=c=>{Object.assign(c,body(c.id),{dim:DIM[c.id]});c.pace=(c.power-262)/180+(c.top-400)/150;c.full={power:c.power,top:c.top};c.power*=1-.18*c.pace;c.top*=1-.105*c.pace;return c};
for(const c of FLEET)finish(c);
// A custom car takes its size, and its drawing unless it brings one, from the car it is based on.
const BODY={};export const bodyOf=id=>BODY[id]||id;
export function addSpec(c,base){BODY[c.id]=base;DIM[c.id]=DIM[base];finish(c);const i=FLEET.findIndex(k=>k.id===c.id);if(i<0)FLEET.push(c);else FLEET[i]=c;return i<0?FLEET.length-1:i}
export const stand=(id,base)=>{BODY[id]=base;DIM[id]=DIM[base]}; // a name for trying a drawing on, not in the list
// places in the list are saved and in use, so a car that goes away leaves its place empty until the next visit
export function removeSpec(id){const c=FLEET.find(c=>c.id===id&&c.custom);if(c)c.gone=true}
export const PAINTS=[['Panda white','#f4f4f0'],['Touge red','#e23a2e'],['Midnight blue','#2446b4'],['Competition yellow','#f2c81e'],['Gunmetal','#565e70'],['Sunset orange','#f0701e'],['Mint','#58c8a8'],['Midnight purple','#5a3a94'],['Sakura pink','#f088b0'],['Black','#2c2e38']];
export {COURSES,TIERS,EBISU} from './courses.js';
