// Tilt steering: right edge down must steer right in every way of holding the phone.
import {tiltAngle,tiltSteer} from '../js/tilt.js';let bad=0;
const ok=(n,a,b)=>{const p=Math.abs(a-b)<.6;if(!p)bad++;console.log(p?'ok  ':'FAIL',n,a.toFixed(1))};
ok('portrait flat, level',tiltAngle(0,0,0),0);ok('portrait flat, right down 20',tiltAngle(0,20,0),20);ok('portrait flat, left down 20',tiltAngle(0,-20,0),-20);
ok('landscape flat, right down 20',tiltAngle(20,0,90),20);ok('landscape flat, left down 20',tiltAngle(-20,0,90),-20);
ok('landscape upright, level',tiltAngle(0,-60,90),0);ok('landscape upright, right down 20',tiltAngle(20,-60,90),20);
ok('other landscape, right down 20',tiltAngle(-20,0,270),20);ok('other landscape upright, left down 20',tiltAngle(20,60,270),-20);ok('upside down, right down 20',tiltAngle(0,-20,180),20);
ok('level is straight ahead',tiltSteer(1.5),0);ok('full lock right',tiltSteer(26),1);ok('full lock left',tiltSteer(-50),-1);process.exit(bad?1:0);
