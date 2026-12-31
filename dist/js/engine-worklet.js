// One car's engine, simulated live on the audio thread by assets/engine/*.wasm (source in engine/).
class Motor extends AudioWorkletProcessor{
  constructor(o){super();const p=o.processorOptions,x=this.x=new WebAssembly.Instance(new WebAssembly.Module(p.code),new Proxy({},{get:()=>new Proxy({},{get:()=>()=>0})})).exports;x._initialize?.();x.load(p.car,...p.gains);
    this.on=false;this.v=0;this.n=0;this.t=0;this.top=0;this.port.onmessage=({data:m})=>{if(m==='end')this.end=true;else if(m==='shift')x.shift();else{this.on=m[2];x.drive(m[0],m[1])}}}
  process(_,[out]){if(this.end)return false;if(!this.on&&this.v===0){this.t=0;return true} // paused: no work at all
    const N=out[0].length,x=this.x,p=x.render(N,sampleRate)>>2,m=new Float32Array(x.memory.buffer);
    for(let i=0;i<N;i++){this.v=Math.max(0,Math.min(1,this.v+(this.on?1:-1)/(sampleRate*.12)));out[0][i]=m[p+i]*this.v;if(out[1])out[1][i]=m[p+N+i]*this.v}this.top=Math.max(this.top,Math.abs(m[p]),Math.abs(m[p+N-1]));
    // How long two seconds of sound took to come round: more than two seconds means it can't keep up. (Timing the work itself
    // depends on a clock too coarse for it, and on whatever else the computer is doing.) No sound at all, or NaN, counts as endless.
    if(!this.t){this.t=Date.now();this.n=this.top=0}else if((this.n+=N)>sampleRate*2){const t=Date.now();this.port.postMessage(this.top>1e-5?(t-this.t)/(this.n/sampleRate*1000):Infinity);this.t=t;this.n=this.top=0}
    return true}}
registerProcessor('motor',Motor);
