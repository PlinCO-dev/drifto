// Every small canvas in the game comes from here. Firefox on phones can lose or mix up canvases kept in graphics memory,
// so there they stay in ordinary memory; only the finished picture is handed to the graphics chip.
const FF=globalThis.CSS?.supports?.('-moz-appearance','none')??false;
export const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d',FF?{willReadFrequently:true}:undefined);return c};
