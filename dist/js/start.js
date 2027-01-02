// First the cars and liveries the boss has added, then the game: a save that uses one of them has to find it in the list.
import {fetchMods} from './mods-load.js';
fetchMods().catch(e=>console.error(e)).then(()=>import('./main.js'));
