// Real sizes, in millimetres. The sprites, collisions, skid marks and lights all read this table.
// len/wid/hgt/wb (wheelbase) are factory figures. fo (front overhang), the glass line (g: windscreen base,
// roof front, roof rear, rear glass base, measured back from the front bumper) and tyre are close estimates.
export const DIM={
 ae86: {len:4205,wid:1625,hgt:1335,wb:2400,fo:775,tyre:580,g:[1270,1930,2830,3960]},
 rps13:{len:4520,wid:1690,hgt:1290,wb:2475,fo:905,tyre:620,g:[1400,2090,2830,4180]},
 s15:  {len:4445,wid:1695,hgt:1285,wb:2525,fo:885,tyre:632,g:[1370,2080,2980,3730]},
 fd3s: {len:4285,wid:1760,hgt:1230,wb:2425,fo:890,tyre:632,g:[1420,2090,2680,3690]},
 ap1:  {len:4135,wid:1750,hgt:1285,wb:2400,fo:765,tyre:632,g:[1540,2050,2700,2960]},
 jza80:{len:4520,wid:1810,hgt:1275,wb:2550,fo:920,tyre:645,g:[1480,2190,2900,4010]},
 r32:  {len:4545,wid:1755,hgt:1340,wb:2615,fo:905,tyre:632,g:[1430,2110,3030,3740]},
 r34:  {len:4600,wid:1785,hgt:1360,wb:2665,fo:905,tyre:655,g:[1430,2110,3090,3800]},
 evo6: {len:4350,wid:1770,hgt:1415,wb:2510,fo:890,tyre:636,g:[1230,1900,3080,3680]},
 gc8:  {len:4365,wid:1770,hgt:1390,wb:2520,fo:880,tyre:620,g:[1240,1900,3000,3640]},
 ant10:{len:4420,wid:1755,hgt:1415,wb:2700,fo:895,tyre:625,g:[1150,1930,3080,3930]},
 bk:   {len:4630,wid:1865,hgt:1385,wb:2820,fo:845,tyre:663,g:[1470,2210,3110,4030]},
 // American cars
 fox:  {len:4562,wid:1735,hgt:1323,wb:2553,fo:930,tyre:640,g:[1480,2140,2830,4060]},
 z28:  {len:4724,wid:1880,hgt:1300,wb:2743,fo:950,tyre:665,g:[1640,2330,3050,3900]},
 c6:   {len:4460,wid:1928,hgt:1236,wb:2685,fo:900,tyre:680,g:[1500,2200,2780,4060]},
 viper:{len:4488,wid:1923,hgt:1194,wb:2443,fo:990,tyre:660,g:[1760,2390,2900,3900]},
 s550: {len:4784,wid:1916,hgt:1381,wb:2720,fo:900,tyre:690,g:[1530,2280,3120,4200]},
 a90:  {len:4379,wid:1854,hgt:1292,wb:2470,fo:940,tyre:680,g:[1500,2160,2820,3860]}, // the hidden one
 hcat: {len:5021,wid:1923,hgt:1450,wb:2946,fo:960,tyre:700,g:[1700,2420,3280,4100]},
};
// Cars with a body kit (tools/cars.mjs: KITS) share the size of the car under it.
export const KITTED=['ae86','rps13','s15','fd3s','jza80','r34'],kit=id=>id+'_k';for(const id of KITTED)DIM[kit(id)]=DIM[id];
export const U=.0115,SCALE=1.63; // model units per mm, screen pixels per model unit
// The view looks down at an angle, which makes cars read long and thin; widening the bodies puts the stance back.
export const WIDE=1.235;
// The AE86 is the yardstick. Every car keeps its own true shape, but only this share of the real size difference
// from the AE86 is shown. 0 = all the same size as the AE86, 1 = strictly to scale.
const SPREAD=.35;
const face=d=>Math.sqrt(d.len*d.wid);
export const spriteScale=id=>SCALE*(face(DIM[id])/face(DIM.ae86))**(SPREAD-1);
// half length / half width / axle positions from the car's middle, in world pixels
export function body(id){const d=DIM[id],s=U*spriteScale(id);return{hl:d.len/2*s,hwid:d.wid/2*s*WIDE,axF:(d.len/2-d.fo)*s,axR:(d.len/2-d.fo-d.wb)*s}}
