// Colours High def headings away from the main thread, so a race never waits for paint (js/hd.js).
import {stain} from './assets.js';import {addLivery} from './mods.js';
onmessage=({data:{n,job,skins}})=>{if(skins){for(const s of skins)addLivery(s).paint(s.sheet);return}
  try{const im=stain(job);postMessage({n,w:im.width,h:im.height,px:im.data.buffer},[im.data.buffer])}catch(e){postMessage({n,bad:String(e)})}};
