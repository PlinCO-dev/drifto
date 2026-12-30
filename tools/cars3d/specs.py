"""What each drawing sheet shows, traced by eye. Every number is a pixel position on the sheet itself.

boxes  front, side, rear and top drawing: x, y, w, h
len    real length in mm, nose to tail; everything else is scaled from it
wheel  side view: front x, rear x, hub y, tyre radius, rim radius
S / T  the same four points on the side view (x) and the top view (y): windscreen foot, windscreen top, rear glass top, rear glass foot
belt   side view: bottom edge of the side windows, cowl to boot
deck   side view: the boot line where a wing hides it. wingx: the columns the wing covers
bw/rw  top view: half width of the cabin at the belt and at the roof, front and rear
bow    how far the middle of the front / rear glass runs ahead of its corners
"""
STD = [(41, 73, 350, 284), (12, 522, 404, 132), (40, 853, 352, 256), (556, 782, 184, 360)]
BRONZE, SILVER, GREY, BLACK, DARK = '#85714f', '#9da1a6', '#85868a', '#303137', '#4a4c52'
CARS = {
 'ae86': dict(name='AE86 Trueno', len=4205, wheel=(95, 329, 623, 28.5, 21.5), S=(140, 203, 298, 372), T=(888, 938, 1028, 1097),
   belt=[(140, 566), (165, 570), (370, 568), (398, 570)], deck=[(372, 558), (396, 567), (401, 574)], wingx=(374, 407),
   bw=(71, 69), rw=(50, 50), bow=(15, 3), mirror=(174, 562, 'black'), rim=(BRONZE, 8, 0), pipes=[(-46, 628)], paint=(200, 578),
   wing=dict(kind='lip', blade=(377, 406, 555, 562), half=64, col='black')),
 'rps13': dict(name='180SX', len=4520, wheel=(95.5, 330, 621, 30, 24), S=(135, 203, 292, 368), T=(886, 942, 1017, 1094),
   belt=[(135, 567), (165, 571), (270, 569), (340, 565), (370, 562)], deck=[(366, 561), (395, 565), (402, 576)], wingx=(364, 414),
   bw=(70, 66), rw=(50, 49), bow=(19, 15), mirror=(181, 565, 'black'), rim=(BRONZE, 6, 0), pipes=[(-50, 628)], paint=(210, 580),
   wing=dict(kind='gt', blade=(386, 411, 533, 541), plate=(388, 412, 531, 547), half=74, stand=44, foot=(374, 398, 565), col='black')),
 's15': dict(name='Silvia S15', len=4445, wheel=(96, 330, 621, 30, 24), S=(138, 203, 297, 360), T=(886, 942, 1020, 1087),
   belt=[(138, 566), (170, 571), (265, 569), (310, 567), (360, 563)], deck=[(364, 562), (390, 567), (402, 574)], wingx=(364, 414),
   bw=(70, 66), rw=(49, 49), bow=(19, 15), mirror=(180, 564, 'paint'), rim=(BRONZE, 6, 0), pipes=[(-43, 628)], paint=(210, 590),
   wing=dict(kind='gt', blade=(386, 411, 534, 542), plate=(390, 413, 532, 547), half=76, stand=44, foot=(374, 398, 566), col='black')),
 'fd3s': dict(name='RX-7 FD3S', len=4285, wheel=(97.5, 329, 620, 32, 25.5), S=(150, 212, 297, 370), T=(893, 943, 1021, 1094),
   belt=[(150, 565), (180, 569), (280, 565), (330, 563), (370, 562)], deck=[(364, 560), (390, 565), (404, 568)], wingx=(364, 414),
   bw=(68, 60), rw=(50, 48), bow=(20, 24), mirror=(199, 562, 'paint'), rim=(SILVER, 5, 0), pipes=[(50, 628)], paint=(230, 583),
   wing=dict(kind='gt', blade=(386, 412, 532, 541), plate=(390, 414, 529, 545), half=72, stand=44, foot=(374, 398, 565), col='black')),
 'ap1': dict(name='S2000', len=4135, open=1, wheel=(95, 329, 621, 31, 25), S=(160, 214, 290, 330), T=(888, 940, 1040, 1069),
   belt=[(160, 565), (180, 569), (240, 567), (300, 563), (330, 560)], deck=[(330, 560), (385, 562), (400, 566)], wingx=(386, 406),
   bw=(68, 62), rw=(58, 56), bow=(20, 20), mirror=(206, 563, 'black'), rim=(DARK, 8, 0), pipes=[(-44, 627), (44, 627)], paint=(230, 578),
   wing=dict(kind='lip', blade=(383, 402, 560, 565), half=50, col='black')),
 'jza80': dict(name='Supra JZA80', len=4520, wheel=(95.5, 330, 620, 31, 24), S=(148, 208, 292, 365), T=(884, 941, 1018, 1094),
   belt=[(148, 567), (170, 570), (270, 569), (310, 566), (365, 562)], deck=[(362, 558), (380, 563), (402, 568)], wingx=(360, 406),
   bw=(67, 61), rw=(50, 48), bow=(21, 14), mirror=(187, 564, 'paint'), rim=(SILVER, 6, 1), pipes=[(-51, 629)], paint=(230, 590),
   wing=dict(kind='hoop', blade=(382, 405, 536, 541), side=[(360, 561), (372, 552), (380, 536), (405, 536), (404, 557), (397, 567)], half=56, col='paint')),
 'r32': dict(name='Skyline R32 GT-R', len=4545, wheel=(94, 331, 623, 29, 22.5), S=(140, 203, 297, 357), T=(886, 939, 1027, 1089),
   belt=[(140, 566), (165, 569), (260, 568), (315, 566), (357, 563)], deck=[(356, 562), (395, 566), (402, 574)], wingx=(357, 405),
   bw=(69, 66), rw=(50, 50), bow=(17, 12), mirror=(179, 562, 'paint'), rim=(GREY, 10, 0), pipes=[(-48, 628)], paint=(210, 588),
   wing=dict(kind='hoop', blade=(384, 403, 549, 554), side=[(364, 563), (376, 554), (390, 549), (403, 549), (399, 566), (375, 567)], half=61, col='paint')),
 'r34': dict(name='Skyline R34 GT-R', len=4600, wheel=(95, 330, 621, 29.5, 22.5), S=(142, 203, 295, 352), T=(886, 941, 1020, 1087),
   belt=[(142, 566), (170, 571), (260, 570), (310, 566), (352, 562)], deck=[(352, 560), (395, 562), (403, 568)], wingx=(368, 412),
   bw=(70, 66), rw=(49, 49), bow=(18, 15), mirror=(180, 565, 'paint'), rim=(BLACK, 5, 0), pipes=[(-41, 628)], paint=(210, 592),
   wing=dict(kind='gt', blade=(386, 409, 541, 549), plate=(388, 410, 539, 550), half=66, stand=44, foot=(376, 397, 563), solid=1, col='paint', bladecol='black')),
 'bk': dict(name='Genesis Coupe', len=4630, wheel=(92, 335, 622, 29.5, 23.5), S=(138, 198, 292, 362), T=(884, 942, 1022, 1090),
   belt=[(138, 567), (165, 572), (260, 568), (300, 566), (330, 561), (362, 558)], deck=[(362, 557), (385, 564), (401, 572)], wingx=(363, 410),
   bw=(69, 60), rw=(53, 49), bow=(20, 10), mirror=(175, 565, 'paint'), rim=(BRONZE, 10, 0), caliper='#c3262a', pipes=[(-45, 628), (45, 628)], paint=(210, 582),
   wing=dict(kind='hoop', blade=(376, 406, 542, 547), side=[(364, 560), (378, 545), (406, 541), (399, 562), (375, 563)], half=64, post=1, col='carbon')),
 'a90': dict(name='GR Supra A90', len=4380, wheel=(100, 330, 619, 32.5, 25.5), S=(155, 210, 305, 365), T=(895, 943, 1023, 1095),
   belt=[(155, 560), (175, 565), (200, 568), (290, 562), (315, 556), (365, 555)], deck=[(360, 549), (380, 560), (402, 567)], wingx=(360, 415),
   bw=(66, 56), rw=(50, 45), bow=(18, 10), mirror=(201, 556, 'black'), rim=(BLACK, 10, 0), pipes=[(-49, 626), (49, 626)], paint=(230, 583),
   wing=dict(kind='hoop', blade=(372, 396, 530, 537), side=[(364, 560), (382, 553), (390, 532), (413, 528), (411, 552), (398, 565), (376, 563)], half=63, col='paint', bladecol='black')),
 'a90gt': dict(name='GR Supra A90, GT wing', len=4380, wheel=(850, 1060, 298, 29, 23), S=(912, 957, 1040, 1098), T=(559, 612, 696, 774),
   boxes=[(38, 158, 308, 217), (776, 213, 366, 116), (421, 528, 310, 210), (863, 444, 194, 374)],
   belt=[(912, 248), (930, 252), (1030, 248), (1055, 243), (1098, 244)], deck=[(1096, 242), (1112, 246), (1124, 252)], wingx=(1084, 1142),
   bw=(69, 58), rw=(53, 47), bow=(20, 12), mirror=(947, 243, 'black'), rim=(BLACK, 10, 0), pipes=[(-52, 304), (52, 304)], paint=(975, 266),
   wing=dict(kind='gt', blade=(1100, 1128, 219, 227), plate=(1098, 1140, 215, 231), half=80, stand=42, foot=(1104, 1122, 247), col='black')),
}
# Rows of the front and rear drawings matched with the same spot on the side view, so that lamps and creases meet.
# front: roof top, windscreen top, windscreen foot, then (side x, side y, front row)...; rear: roof top, rear glass top, rear glass foot, then the same
MATCH = {
 'ae86': ((87, 99, 169, (18, 602, 256), (20, 639, 338)), (853, 868, 921, (406, 583, 980), (412, 603, 1015), (408, 628, 1068))),
 'rps13': ((93, 101, 169, (28, 592, 246), (18, 602, 263), (18, 640, 340)), (855, 866, 927, (405, 582, 972), (413, 594, 995), (412, 628, 1065))),
 's15': ((94, 103, 170, (24, 600, 258), (18, 640, 340)), (856, 867, 928, (402, 579, 967), (404, 591, 990), (410, 628, 1069))),
 'fd3s': ((90, 104, 170, (30, 602, 262), (18, 642, 342)), (857, 868, 930, (402, 576, 964), (412, 603, 1020), (408, 626, 1064))),
 'ap1': ((None, 96, 170, (45, 594, 240), (24, 602, 260), (18, 640, 337)), (None, None, 928, (396, 581, 976), (404, 628, 1069))),
 'jza80': ((91, 106, 170, (36, 594, 244), (24, 601, 262), (18, 640, 337)), (857, 870, 929, (403, 576, 967), (410, 583, 988), (408, 628, 1067))),
 'r32': ((88, 100, 170, (22, 599, 252), (18, 639, 337)), (853, 866, 925, (403, 580, 978), (406, 594, 1000), (408, 628, 1068))),
 'r34': ((92, 102, 169, (24, 600, 256), (18, 641, 340)), (854, 867, 927, (403, 575, 965), (408, 595, 998), (408, 628, 1066))),
 'bk': ((92, 105, 169, (32, 598, 249), (18, 641, 340)), (857, 867, 927, (395, 580, 965), (408, 627, 1065))),
 'a90': ((94, 106, 163, (28, 598, 267), (18, 641, 341)), (855, 868, 922, (395, 577, 965), (408, 604, 1023), (405, 628, 1063))),
 'a90gt': ((162, 171, 217, (786, 280, 297), (779, 319, 362)), (531, 547, 585, (1117, 263, 622), (1130, 285, 670), (1128, 305, 703))),
}
# lamps: how far back the head lamps reach on the top view (row), and where the tail lamps start on the side view (column).
# In front of the one and behind the other, the front and rear drawings have the say.
LAMPS = dict(ae86=(818, 374), rps13=(822, 364), s15=(816, 364), fd3s=(842, 364), ap1=(829, 356), jza80=(818, 360), r32=(817, 357), r34=(815, 366), bk=(842, 363), a90=(824, 360), a90gt=(496, 1090))
# How far back the front drawing paints the middle of the bonnet (row of the top view). The Mk4 Supra's vents differ between its drawings:
# front and three-quarter agree on two ducts, so those win over the louvres of the top view.
BONNET = dict(ae86=818, rps13=822, jza80=884, a90=800, a90gt=468)
# lip: a black splitter round the nose and black skirts between the wheels: how far they stick out, in mm (nose, side)
LIP = dict(rps13=(34, 14), s15=(34, 14), fd3s=(36, 16), ap1=(30, 12), jza80=(34, 12), r34=(24, 12), bk=(30, 12), a90=(38, 16), a90gt=(38, 18))
for k, c in CARS.items():
    c['lamps'] = LAMPS[k]
    c['bonnet'] = BONNET.get(k, 806)
    c['lip'] = LIP.get(k)
    c['match'] = dict(zip(('front', 'rear'), MATCH[k]))
    c.setdefault('boxes', STD)
