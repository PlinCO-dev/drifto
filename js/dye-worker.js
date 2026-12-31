// Colours High def headings away from the main thread, so a race never waits for paint (js/hd.js).
import {stain} from './assets.js';
onmessage=({data:{n,job}})=>{try{const im=stain(job);postMessage({n,w:im.width,h:im.height,px:im.data.buffer},[im.data.buffer])}catch(e){postMessage({n,bad:String(e)})}};
