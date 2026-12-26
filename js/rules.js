// What counts as a valid record. Shared by the game and the server.
export const NAME=/^[A-Z0-9][A-Z0-9 ]{0,8}[A-Z0-9]$/,TOP=10;
export const cleanName=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9 ]/g,'').replace(/ +/g,' ').trim().slice(0,10).trim();
const RUDE=/FUCK|SHIT|CUNT|NIGG|FAGG|RAPE|NAZI|HITLER|WHORE|BITCH/;
export const nameOk=n=>NAME.test(n)&&!RUDE.test(n.replace(/ /g,'').replace(/0/g,'O').replace(/1/g,'I').replace(/3/g,'E').replace(/4/g,'A').replace(/5/g,'S'));
// the most points a run of this length could honestly earn
export const scoreOk=(score,secs)=>Number.isInteger(score)&&score>=100&&typeof secs==='number'&&secs>=25&&secs<=3600&&score<=secs*9000;
// a finishing time that may go on the board; the server also checks the path that was driven (trace.js)
export const msOf=secs=>Math.floor(secs*1000+1e-4);
export const timeOk=secs=>typeof secs==='number'&&secs>=25&&secs<=1200;
