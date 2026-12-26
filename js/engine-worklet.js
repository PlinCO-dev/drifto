// One car's engine, simulated live on the audio thread by assets/engine/*.wasm (source in engine/).
class Motor extends AudioWorkletProcessor{
  constructor(o){super();const p=o.processorOptions,x=this.x=new WebAssembly.Instance(new WebAssembly.Module(p.code),new Proxy({},{get:()=>new Proxy({},{get:()=>()=>0})})).exports;x._initialize?.();x.load(p.car,...p.gains);
    this.on=false;this.v=0;this.busy=0;this.n=0;this.port.onmessage=({data:m})=>{if(m==='end')this.end=true;else if(m==='shift')x.shift();else{this.on=m[2];x.drive(m[0],m[1])}}}
  process(_,[out]){if(this.end)return false;if(!this.on&&this.v===0)return true; // paused: no work at all
    const N=out[0].length,x=this.x,t=Date.now(),p=x.render(N,sampleRate)>>2,m=new Float32Array(x.memory.buffer);this.busy+=Date.now()-t;
    for(let i=0;i<N;i++){this.v=Math.max(0,Math.min(1,this.v+(this.on?1:-1)/(sampleRate*.12)));out[0][i]=m[p+i]*this.v;if(out[1])out[1][i]=m[p+N+i]*this.v}
    if((this.n+=N)>sampleRate*2){this.port.postMessage(this.busy/(this.n/sampleRate*1000));this.busy=this.n=0} // share of real time it took
    return true}}
registerProcessor('motor',Motor);
