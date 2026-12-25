// Paints course chunks off the main thread. First message: which course; then one chunk number at a time.
import {COURSES} from './courses.js';import {buildTrack} from './track.js';import {makeWorld} from './world.js';
let W;onmessage=({data:m})=>{if(!W){W=makeWorld(buildTrack(COURSES.find(c=>c.id===m.course)),null,m.masks);postMessage({k:-1});return}
  const D=W.pixels(m);postMessage({k:m,D},[D.buffer])};
