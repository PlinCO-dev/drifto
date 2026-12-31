// The 3D cars (models/*.glb) in the browser: a small glTF reader and a WebGL renderer with the game's inked look. No dependencies.
//   const stage=createStage(canvas), car=await stage.load('models/s15.glb');
//   stage.draw(car,{yaw,pitch,steer,spin});   angles in radians; yaw 0 looks at the nose, positive walks round to the car's left
// Models are in metres, Y up, nose towards +Z, origin on the ground in the middle. Wheels are separate nodes: wheel_fl, wheel_fr, wheel_rl, wheel_rr.
const VS=`attribute vec3 p,n,e;attribute vec2 t;uniform mat4 vp,m;uniform mediump float ink;uniform vec2 px;varying vec2 uv;varying vec3 N;
void main(){uv=t;N=mat3(m)*n;vec4 q=vp*m*vec4(p,1.);if(ink>0.){vec4 o=vp*vec4(mat3(m)*e,0.);vec2 d=o.xy/px;q.xy+=d/max(length(d),1e-5)*ink*px*q.w;q.z+=.0012*q.w;}gl_Position=q;}`;
const FS=`precision mediump float;uniform sampler2D tex;uniform vec4 col;uniform float ink,textured,shade;uniform vec3 sun;varying vec2 uv;varying vec3 N;
void main(){if(ink>0.){gl_FragColor=vec4(.055,.05,.075,1.);return;}vec4 c=textured>0.?texture2D(tex,uv):col;float l=dot(normalize(N),sun);
float s=l>.62?1.04:l>.12?1.:l>-.3?.86:.74;gl_FragColor=vec4(c.rgb*mix(1.,s,shade)*c.a,c.a);}`;
const mul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o};
const trs=([x,y,z]=[0,0,0],[a,b,c,d]=[0,0,0,1])=>new Float32Array([1-2*(b*b+c*c),2*(a*b+c*d),2*(a*c-b*d),0,2*(a*b-c*d),1-2*(a*a+c*c),2*(b*c+a*d),0,2*(a*c+b*d),2*(b*c-a*d),1-2*(a*a+b*b),0,x,y,z,1]);
const turn=(ax,g)=>{const s=Math.sin(g/2);return trs([0,0,0],[ax===0?s:0,ax===1?s:0,ax===2?s:0,Math.cos(g/2)])};
// plain data out of a .glb: usable without a canvas
export function readGLB(buf){
  const d=new DataView(buf);if(d.getUint32(0,true)!==0x46546c67)throw Error('not a glb');let at=12,g,bin;
  while(at<buf.byteLength){const n=d.getUint32(at,true),k=d.getUint32(at+4,true);if(k===0x4e4f534a)g=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,at+8,n)));else if(k===0x004e4942)bin=at+8;at+=8+n}
  const acc=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],N={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],T={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType],o=bin+(v.byteOffset||0)+(a.byteOffset||0);return new T(buf.slice(o,o+a.count*N*T.BYTES_PER_ELEMENT))};
  const mats=(g.materials||[]).map(m=>{const p=m.pbrMetallicRoughness||{};return{color:p.baseColorFactor||[1,1,1,1],image:p.baseColorTexture?g.textures[p.baseColorTexture.index].source:-1,blend:m.alphaMode==='BLEND'}});
  const images=(g.images||[]).map(i=>{const v=g.bufferViews[i.bufferView],o=bin+(v.byteOffset||0);return new Blob([new Uint8Array(buf,o,v.byteLength)],{type:i.mimeType})});
  const meshes=g.meshes.map(m=>m.primitives.map(p=>({pos:acc(p.attributes.POSITION),nor:acc(p.attributes.NORMAL),uv:p.attributes.TEXCOORD_0===undefined?null:acc(p.attributes.TEXCOORD_0),idx:acc(p.indices),mat:mats[p.material]})));
  const nodes=[];const walk=(i,up)=>{const n=g.nodes[i],m=mul(up,trs(n.translation,n.rotation));if(n.mesh!==undefined)nodes.push({name:n.name,mesh:n.mesh,m});for(const c of n.children||[])walk(c,m)};
  for(const i of g.scenes[g.scene||0].nodes)walk(i,trs());return{nodes,meshes,images}}
// one direction per corner of the car, however many faces meet there: the ink line would tear at hard edges otherwise
const round=(pos,nor)=>{const at=new Map(),o=new Float32Array(pos.length),k=i=>Math.round(pos[i]*2e3)+','+Math.round(pos[i+1]*2e3)+','+Math.round(pos[i+2]*2e3);
  for(let i=0;i<pos.length;i+=3){const q=k(i),v=at.get(q)||[0,0,0];for(let c=0;c<3;c++)v[c]+=nor[i+c];at.set(q,v)}for(let i=0;i<pos.length;i+=3){const v=at.get(k(i)),l=Math.hypot(...v)||1;for(let c=0;c<3;c++)o[i+c]=v[c]/l}return o};
export function createStage(canvas,opt={}){
  const gl=canvas.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:!!opt.keep});if(!gl)throw Error('no WebGL');
  gl.getExtension('OES_element_index_uint');const sh=(k,s)=>{const o=gl.createShader(k);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
  const P=gl.createProgram();gl.attachShader(P,sh(gl.VERTEX_SHADER,VS));gl.attachShader(P,sh(gl.FRAGMENT_SHADER,FS));['p','n','t','e'].forEach((a,i)=>gl.bindAttribLocation(P,i,a));gl.linkProgram(P);if(!gl.getProgramParameter(P,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(P));gl.useProgram(P);
  const U={};for(const u of['vp','m','ink','px','tex','col','textured','shade','sun'])U[u]=gl.getUniformLocation(P,u);
  const buf=(k,a)=>{const b=gl.createBuffer();gl.bindBuffer(k,b);gl.bufferData(k,a,gl.STATIC_DRAW);return b};
  async function load(src){const r=await fetch(src);if(!r.ok)throw Error('missing '+src);const g=readGLB(await r.arrayBuffer());
    const tex=await Promise.all(g.images.map(async b=>{const i=await createImageBitmap(b,{colorSpaceConversion:'none'}),t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,i);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);return t}));
    const meshes=g.meshes.map(m=>m.map(p=>({pos:buf(gl.ARRAY_BUFFER,p.pos),nor:buf(gl.ARRAY_BUFFER,p.nor),edge:buf(gl.ARRAY_BUFFER,round(p.pos,p.nor)),uv:p.uv&&buf(gl.ARRAY_BUFFER,p.uv),idx:buf(gl.ELEMENT_ARRAY_BUFFER,p.idx),n:p.idx.length,type:p.idx instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,tex:tex[p.mat.image],color:p.mat.color,blend:p.mat.blend})));
    return{nodes:g.nodes,meshes,tris:g.nodes.reduce((s,n)=>s+g.meshes[n.mesh].reduce((a,p)=>a+p.idx.length/3,0),0)}}
  // fov 0: no perspective, like the race sprites
  function draw(car,{yaw=.6,pitch=.25,dist=9,fov=.52,size=5.2,look=[0,.55,0],steer=0,spin=0,ink=1.4,shade=1,sun=[.35,.8,.48],clear=1}={}){
    const w=canvas.width,h=canvas.height;gl.viewport(0,0,w,h);if(clear){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}
    const view=mul(mul(mul(trs([0,0,-dist]),turn(0,pitch)),turn(1,-yaw)),trs(look.map(v=>-v))),as=w/h,n=.1,f=dist*3+20;let pr;
    if(fov){const c=1/Math.tan(fov/2);pr=[c/as,0,0,0,0,c,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]}else pr=[2/(size*as),0,0,0,0,2/size,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1];
    gl.uniformMatrix4fv(U.vp,false,mul(pr,view));gl.uniform2f(U.px,2/w,2/h);gl.uniform3fv(U.sun,sun.map(v=>v/Math.hypot(...sun)));gl.uniform1f(U.shade,shade);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
    const pass=(k,blend)=>{gl.uniform1f(U.ink,k);gl.cullFace(k?gl.FRONT:gl.BACK);
      for(const nd of car.nodes){let m=nd.m;if(nd.name.startsWith('wheel')){const right=nd.name.endsWith('r')?-1:1;if(nd.name[6]==='f')m=mul(m,turn(1,steer));m=mul(m,turn(0,spin*right))}gl.uniformMatrix4fv(U.m,false,m);
        for(const p of car.meshes[nd.mesh]){if(!!p.blend!==blend)continue;gl.bindBuffer(gl.ARRAY_BUFFER,p.pos);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,p.nor);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,p.edge);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,3,gl.FLOAT,false,0,0);
          if(p.uv){gl.bindBuffer(gl.ARRAY_BUFFER,p.uv);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.FLOAT,false,0,0)}else gl.disableVertexAttribArray(2);gl.uniform1f(U.textured,p.tex?1:0);gl.uniform4fv(U.col,p.color);if(p.tex)gl.bindTexture(gl.TEXTURE_2D,p.tex);
          if(blend)gl.disable(gl.CULL_FACE);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.idx);gl.drawElements(gl.TRIANGLES,p.n,p.type,0);gl.enable(gl.CULL_FACE)}}};
    gl.disable(gl.BLEND);if(ink)pass(ink,false);pass(0,false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);pass(0,true);gl.depthMask(true)}
  return{gl,load,draw}}
