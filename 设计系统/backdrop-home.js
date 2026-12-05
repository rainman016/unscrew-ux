/* UX44 首页背景：八个领域与动手拧一拧背后的“蓝调纸雕”（WebGL），结尾“光的入口”（Canvas 2D）。
   颜色一律取自 tokens.css；只读统计挂在 window.ruxBackdrop，供验收读取。 */
(()=>{
'use strict';
const $=s=>document.querySelector(s),token=name=>getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v)),axis=x=>({x,v:0});
function spring(s,target,dt,omega,damping){for(let i=0;i<2;i++){s.v+=((target-s.x)*omega*omega-2*damping*omega*s.v)*dt/2;s.x+=s.v*dt/2;}}
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),coarse=matchMedia('(pointer: coarse)');
function surface(canvas,ratio=1){
  const ctx=canvas.getContext('2d');let W=0,H=0;
  return {ctx,resize(w,h){const d=Math.min(devicePixelRatio||1,1.5)*ratio;
    if(w===W&&h===H&&canvas.width===Math.round(w*d))return;
    W=w;H=h;canvas.width=Math.max(1,Math.round(w*d));canvas.height=Math.max(1,Math.round(h*d));
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  }};
}
function ellipse(g,x,y,rx,ry,fill){g.fillStyle=fill;g.beginPath();g.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,Math.PI*2);g.fill();}
function radial(g,x,y,r,stops){const grad=g.createRadialGradient(x,y,0,x,y,r);for(const [at,color] of stops)grad.addColorStop(at,color);return grad;}
const AMP=1.6,stats=window.ruxBackdrop={status:'',draws:0,degraded:false,p95:0,frames:0,fps:0,startup:0,running:false};
// Canvas／WebGL 要数值：把 tokens.css 的颜色变量解析成 [r,g,b,a]。
const probe=document.createElement('canvas').getContext('2d');
function tint(name){
  probe.fillStyle=token(name);
  const v=probe.fillStyle;
  return v[0]==='#'?[1,3,5].map(i=>parseInt(v.slice(i,i+2),16)).concat(1):v.match(/[\d.]+/g).map(Number);
}
const ink=(c,a=c[3])=>'rgba('+c[0]+','+c[1]+','+c[2]+','+a+')';
const blend=(a,b,t)=>'rgb('+[0,1,2].map(i=>Math.round(a[i]+(b[i]-a[i])*t))+')';
const P={},S={};
for(const key of ['night-1','night-2','night-3','night-4','floor-line','arch-halo','arch-rim','lining-1','lining-2','enamel-1a','enamel-1b','enamel-2a','enamel-2b','enamel-line','ray','glow-1','glow-2','glow-3','rug-1','rug-2','rug-3','sweep','mirror-1','mirror-2','dust','dust-halo','flash-1','flash-2']){
  P[key]=tint('--ux44-'+key);S[key]=ink(P[key]);
}
S.klein=ink(tint('--klein'));S.white=ink(tint('--surface'));

function paperScene(wake) {
  const widths = [58,38,22,9], shifts = [7,13,19,26], amplitudes = [5,6,6,5], petals = [24,16,12,8];
const mix = (a,b,t) => a + (b-a)*t;
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
function ribbon(layout) {
  const {viewport,wrap,wall,try:tryBox,areaCards,tryCards,tryLines,columns} = layout;
  const scale = (wrap[2] - wrap[0])/786, reach = 90*scale, wallBottom = wall[3];
  const full = columns[0].split(' ').length===4 && tryCards.every(card=>card[1]===tryCards[0][1]);
  const titleTop = Math.min(...tryLines.flat().map(line=>line[1]));
  const titleBottom = Math.max(...tryLines.flat().map(line=>line[3]));
  if (!full) {
    const bands = [[wallBottom,titleTop],[Math.max(...tryCards.map(card=>card[3])),tryBox[3]]];
    return {scale,full,guides:bands.filter(([lo,hi])=>hi-lo>50).map(([lo,hi])=>{
      const y = (lo+hi)/2, wave = Math.min(2*scale,(hi-lo-49)/8);
      const ratio = Math.min(1,((hi-lo)/2 - 24 - 2*wave - 3)/(58*scale));
      return [[-reach,y,ratio],[viewport*.25,y+wave,ratio],[viewport*.56,y-wave,ratio],[viewport*.81,y+wave*.65,ratio],[viewport+reach,y,ratio]];
    }),discs:[]};
  }
  const height = card=>card[3]-card[1], center = card=>[(card[0]+card[2])/2,(card[1]+card[3])/2];
  const first = areaCards[0], last = areaCards[7];
  const seam = (Math.max(...areaCards.slice(0,4).map(card=>card[3])) + Math.min(...areaCards.slice(4).map(card=>card[1])))/2;
  const deckGap = (tryCards[0][2]+tryCards[1][0])/2, minTitleX = Math.max(...tryLines[0].map(line=>line[2]));
  const maxTitleX = Math.min(...tryLines[1].map(line=>line[0]));
  const crossX = clamp(deckGap,minTitleX+89*scale,maxTitleX-89*scale);
  const run = wallBottom + (titleTop-wallBottom)*.34, narrow = .84;
  const discs=tryCards.map(card=>({center:center(card),base:[.68*height(card),.60*height(card),.51*height(card),(card[2]-card[0])/2+10*scale]}));
  return {scale,full,discs,guides:[[
    [-reach,first[1]+height(first)*.65,1],
    [mix(first[0],first[2],.48),seam,1],
    [mix(areaCards[2][0],areaCards[2][2],.52),seam+1*scale,1],
    [mix(last[0],last[2],.62),last[1]+height(last)*.30,1],
    [Math.min(viewport-3,last[2]+9*scale),last[1]+height(last)*.59,narrow],
    [Math.min(viewport-4,last[2]+7*scale),wallBottom+21*scale,narrow],
    [Math.max(crossX+124*scale,mix(wrap[0],wrap[2],.72)),run,narrow],
    [crossX+67*scale,run,narrow],
    [crossX,titleTop-30*scale,narrow],
    [crossX,titleBottom+32*scale,narrow],
    [deckGap,tryCards[0][1]+35*scale,1],
    [deckGap,discs[0].center[1],1]
  ],[
    [...discs[2].center,1],
    [mix(discs[2].center[0],viewport,.74),tryBox[3]-94*scale,1],
    [viewport+reach,tryBox[3]+60*scale,1]
  ]]};
}
function spline(points, original) {
  const output=[];
  const catmull=(a,b,c,d,t)=> b + .5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*b-3*c+d-a)));
  for (let i=0;i<points.length-1;i++) {
    const a=points[Math.max(0,i-1)], b=points[i], c=points[i+1], d=points[Math.min(points.length-1,i+2)];
    const steps=Math.max(18,Math.ceil(Math.hypot(original[i+1][0]-original[i][0],original[i+1][1]-original[i][1])/2));
    for(let j=0;j<steps;j++){
      const t=j/steps, e=t*t*(3-2*t);
      output.push([catmull(a[0],b[0],c[0],d[0],t),catmull(a[1],b[1],c[1],d[1],t),mix(b[2],c[2],e)]);
    }
  }
  output.push(points.at(-1));
  return output;
}
function paperPaths(shape) {
  return widths.map((width,layer)=>shape.guides.map(points=>{
    const offset=shape.full?(3-layer)*2*shape.scale:0;
    const guides=points.map(([x,y,r],i)=>[x+Math.sin(i*1.7)*offset,y+Math.cos(i*1.7)*offset,r]);
    return spline(guides,points).map(([x,y,r])=>[x,y,r*width*shape.scale]);
  }));
}
  const field = $('#ux44-paper'), canvas = field.querySelector('canvas'), fallbackCanvas = field.querySelector('.ux44-paper-static');
  const section = field.parentElement, areas = $('#areas'), trySection = $('#try'), shadows = field.querySelector('.ux44-shadows');
  const turns = [.25,-.5,1,-1.5], opacity = [.34,.36,.42,.50];
  const tints = ['--ux44-paper-1','--ux44-paper-2','--ux44-paper-3','--klein'].map(tint), colors = tints.map(c=>ink(c,1));
  const shadowInk = tint('--ux44-paper-shadow');
  const wallCards = [...areas.querySelectorAll('.wall-card')].map(el=>{
    const sprite = document.createElement('i');
    shadows.append(sprite);
    return {el,sprite,assembly:el.querySelector('.wall-assembly'),closed:false};
  });
  const knobs = [...trySection.querySelectorAll('[data-knob]')].map(el=>({el,state:axis(0),initial:null,target:0}));
  const x = axis(0), y = axis(0), report = stats.paper = {draws:0,ratioSwitches:0,tilt:[0,0],angles:[],opacities:[]};
  const patternCanvas = document.createElement('canvas');
  const cache = document.createElement('canvas');
  const mask = cache.getContext('2d');
  const paperVertex = 'attribute vec2 corner;void main(){gl_Position=vec4(corner,0.,1.);}';
  const paperFragment = "\nprecision highp float;\nuniform sampler2D ribbon0, ribbon1, ribbon2, ribbon3;\nuniform vec2 bufferSize, pixelScale, textureOrigin, textureSize, tilt, shadeShift;\nuniform float scale, strength, full;\nuniform vec2 centers[3];\nuniform vec4 radii[3], angles[3];\nuniform vec3 colors[4], shadowInk;\nvec2 ribbonSample(int layer, vec2 p) {\n  vec2 uv = (p - textureOrigin) / textureSize;\n  if (min(uv.x,uv.y) < 0. || max(uv.x,uv.y) > 1.) return vec2(0.);\n  if (layer == 0) return texture2D(ribbon0,uv).rg;\n  if (layer == 1) return texture2D(ribbon1,uv).rg;\n  if (layer == 2) return texture2D(ribbon2,uv).rg;\n  return texture2D(ribbon3,uv).rg;\n}\nfloat discDistance(vec2 delta, float radius, float amp, float lobes, float phase, float reach) {\n  if (max(abs(delta.x),abs(delta.y)) > radius + amp + reach) return reach;\n  float distance = length(delta) - radius;\n  if (abs(distance) >= amp + reach) return distance;\n  float angle = atan(delta.y,delta.x);\n  return distance - amp * cos(lobes * (angle - phase));\n}\nvoid main() {\n  vec2 p = vec2(gl_FragCoord.x,bufferSize.y-gl_FragCoord.y) / pixelScale;\n  vec4 result = vec4(0.);\n  const vec4 parallax = vec4(7.,13.,19.,26.);\n  const vec4 amp = vec4(5.,6.,6.,5.);\n  const vec4 lobes = vec4(24.,16.,12.,8.);\n  const vec4 shade = vec4(.34,.36,.42,.50);\n  float blur = 9. * scale, aa = .66 / pixelScale.x;\n  float grain = fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))-.5;\n  for (int layer=3; layer>=0; layer--) {\n    vec2 q = p + tilt * (parallax[layer]*scale);\n    vec2 shadowPoint = q - shadeShift;\n    float cover = ribbonSample(layer,q).x;\n    float feather = 0.;\n    if (full > 0.) {\n      float d = 2.*blur;\n      for (int i=0; i<3; i++) {\n        d = min(d,discDistance(q-centers[i],radii[i][layer],amp[layer]*scale,lobes[layer],angles[i][layer],aa));\n      }\n      cover = max(cover,1.-smoothstep(-aa,aa,d));\n    }\n    if (cover <= 0.) continue;\n    feather = ribbonSample(layer,shadowPoint).y;\n    if (full > 0.) {\n      float d = 2.*blur;\n      for (int i=0; i<3; i++) {\n        d = min(d,discDistance(shadowPoint-centers[i],radii[i][layer],amp[layer]*scale,lobes[layer],angles[i][layer],2.*blur));\n      }\n      feather = max(feather,1.-smoothstep(-1.8*blur,1.8*blur,d));\n    }\n    vec3 tone = mix(colors[layer],shadowInk,(1.-feather)*shade[layer]*strength);\n    tone *= 1. + .07*grain;\n    result += vec4(tone,1.) * ((1.-result.a)*cover);\n    if (result.a >= 1.) break;\n  }\n  gl_FragColor = result;\n}\n";
  let bufferRatio=0,hiDpi=false,lastInput=-1e9,tx=0,ty=0,gl,program,locations,textures,shape,paths,areaBox,width,height,dpr,prepared=false,powerBefore,ampBefore,stillBefore,ribbonProgram,ribbonBuffer,screenBuffer,framebuffer,coverageVertices,viewTop,viewBottom;
  const colorData = tints.flatMap(c=>c.slice(0,3).map(v=>v/255));
  const rect = el=>el.getBoundingClientRect();
  const lines = el=>{
    const range = document.createRange();
    range.selectNodeContents(el);
    return [...range.getClientRects()];
  };
  function attach(target,kind,source){
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(target,shader);gl.deleteShader(shader);
  }
  const readyContext = onLost=>{
    if(prepared)return !!program;
    prepared=true;
    const start=performance.now();
    gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:true});
    stats.context=performance.now()-start;
    if(!gl)return false;
    try {
      program=gl.createProgram();
      attach(program,gl.VERTEX_SHADER,paperVertex);
      attach(program,gl.FRAGMENT_SHADER,paperFragment);
      gl.bindAttribLocation(program,0,'corner');gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      screenBuffer=gl.createBuffer();const corner=0;
      gl.bindBuffer(gl.ARRAY_BUFFER,screenBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      gl.enableVertexAttribArray(corner);gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
      locations=Object.fromEntries(['bufferSize','pixelScale','textureOrigin','textureSize','tilt','shadeShift','scale','strength','full','centers[0]','radii[0]','angles[0]','colors[0]','shadowInk'].map(key=>[key,gl.getUniformLocation(program,key)]));
      gl.uniform3fv(locations['colors[0]'],colorData);gl.uniform3f(locations.shadowInk,shadowInk[0]/255,shadowInk[1]/255,shadowInk[2]/255);
      textures=widths.map((_,layer)=>{
        const texture=gl.createTexture();
        gl.activeTexture(gl.TEXTURE0+layer);gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.uniform1i(gl.getUniformLocation(program,'ribbon'+layer),layer);
        return texture;
      });
      buildRibbonProgram();
      canvas.addEventListener('webglcontextlost',e=>{
        e.preventDefault();program=null;canvas.hidden=true;fallbackCanvas.hidden=false;onLost();
      });
      return true;
    } catch(error) {
      program=null;report.rendererError=String(error);
      return false;
    }
  };
  function contour(points) {
    const result = new Path2D(), sides = [[],[]];
    for(let i=0;i<points.length;i++){
      const [px,py,r]=points[i], a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
      const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;
      sides[0].push([px-r*dy/d,py+r*dx/d]);sides[1].push([px+r*dy/d,py-r*dx/d]);
    }
    for(const [px,py] of sides[0].concat(sides[1].reverse()))result.lineTo(px,py);
    result.closePath();
    return result;
  }

  function buildRibbonProgram() {
    ribbonProgram=gl.createProgram();
    attach(ribbonProgram,gl.VERTEX_SHADER,'attribute vec4 vertex;uniform vec2 origin,extent;varying vec2 band;void main(){band=vertex.zw;gl_Position=vec4((vertex.xy-origin)/extent*2.-1.,0.,1.);}');
    attach(ribbonProgram,gl.FRAGMENT_SHADER,'precision highp float;uniform float aa,feather;varying vec2 band;void main(){float d=abs(band.x)-band.y;gl_FragColor=vec4(1.-smoothstep(-aa,aa,d),1.-smoothstep(-feather,feather,d),0.,1.);}');
    gl.bindAttribLocation(ribbonProgram,0,'vertex');gl.linkProgram(ribbonProgram);
    if(!gl.getProgramParameter(ribbonProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(ribbonProgram));
    ribbonBuffer=gl.createBuffer();framebuffer=gl.createFramebuffer();
  }
  function bakeRibbons(points) {
    const pad=Math.ceil(120*shape.scale), flat=points.flat(2);
    const top=Math.floor(Math.min(...flat.map(([_,py,r])=>py-r))-pad);
    const bottom=Math.ceil(Math.max(...flat.map(([_,py,r])=>py+r))+pad);
    const w=Math.ceil((width+2*pad)*dpr),h=Math.ceil((bottom-top)*dpr);
    const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if(w>limit||h>limit)return false;
    const feather=1.8*9*shape.scale;
    gl.useProgram(ribbonProgram);gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.viewport(0,0,w,h);
    gl.bindBuffer(gl.ARRAY_BUFFER,ribbonBuffer);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
    gl.uniform2f(gl.getUniformLocation(ribbonProgram,'origin'),-pad,top);
    gl.uniform2f(gl.getUniformLocation(ribbonProgram,'extent'),w/dpr,h/dpr);
    gl.uniform1f(gl.getUniformLocation(ribbonProgram,'aa'),.65/dpr);
    gl.uniform1f(gl.getUniformLocation(ribbonProgram,'feather'),feather);
    const blend=gl.getExtension('EXT_blend_minmax');
    if(blend){gl.enable(gl.BLEND);gl.blendEquation(blend.MAX_EXT);}
    for(let layer=0;layer<4;layer++){
      gl.activeTexture(gl.TEXTURE0+layer);gl.bindTexture(gl.TEXTURE_2D,textures[layer]);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,textures[layer],0);
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
      for(const band of points[layer]){
        const vertices=[];
        for(let i=0;i<band.length;i++){
          const [px,py,r]=band[i],a=band[Math.max(0,i-1)],b=band[Math.min(band.length-1,i+1)];
          const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1,edge=r+feather;
          for(const t of [edge,-edge])vertices.push(px-t*dy/d,py+t*dx/d,t,r);
        }
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STREAM_DRAW);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,vertices.length/4);
      }
    }
    gl.disable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,canvas.width,canvas.height);gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,screenBuffer);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.uniform2f(locations.textureOrigin,-pad,top);gl.uniform2f(locations.textureSize,w/dpr,h/dpr);
    cacheCoverage(points);
    return true;
  }
  function cacheCoverage(points) {
    const tile=32,columns=Math.ceil(width/tile),rows=Math.ceil(height/tile);
    const occupied=Array.from({length:rows},()=>new Uint8Array(columns));
    function add(x,y,rx,ry){
      const left=clamp(Math.floor((x-rx)/tile),0,columns),right=clamp(Math.ceil((x+rx)/tile),0,columns);
      const top=clamp(Math.floor((y-ry)/tile),0,rows),bottom=clamp(Math.ceil((y+ry)/tile),0,rows);
      for(let row=top;row<bottom;row++)occupied[row].fill(1,left,right);
    }
    for(let layer=0;layer<4;layer++){
      const dx=2.2*shifts[layer]*shape.scale+3,dy=2.2*shifts[layer]*.6*shape.scale+3;
      for(const band of points[layer])for(const [x,y,r] of band)add(x,y,r+dx,r+dy);
      for(const {center:[x,y],base} of shape.discs){
        const r=base[layer]+amplitudes[layer]*shape.scale;
        add(x,y,r+dx,r+dy);
      }
    }
    const vertices=[];
    occupied.forEach((row,y)=>{
      for(let x=0;x<columns;x++){
        if(!row[x])continue;
        const left=x;
        while(x+1<columns&&row[x+1])x++;
        const a=2*left*tile/width-1,b=2*Math.min(width,(x+1)*tile)/width-1;
        const c=1-2*y*tile/height,d=1-2*Math.min(height,(y+1)*tile)/height;
        vertices.push(a,c,a,d,b,c,b,c,a,d,b,d);
      }
    });
    coverageVertices=vertices.length/2;
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  }
  // 画布像素倍率：dpr 是这块屏的实际倍率（上限 2），bufferRatio 是画布当前用的倍率。
  function setRatio(ratio) {
    bufferRatio=ratio;canvas.width=Math.ceil(width*ratio);canvas.height=Math.ceil(height*ratio);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(locations.bufferSize,canvas.width,canvas.height);gl.uniform2f(locations.pixelScale,canvas.width/width,canvas.height/height);
    validTop=validBottom=0;
  }
  function knobValue(knob) {
    const a=Number(knob.getAttribute('aria-valuemin')), b=Number(knob.getAttribute('aria-valuemax'));
    return clamp((Number(knob.getAttribute('aria-valuenow'))-a)/(b-a||1),0,1)*1.5*Math.PI;
  }
  function readKnobs() {
    for(const knob of knobs){
      knob.target=knobValue(knob.el);
      if(knob.initial===null){knob.initial=knob.target;knob.state.x=knob.target;}
    }
  }
  // 画布只画视口附近的行；validTop–validBottom 记录哪些行已按当前状态画好，滚动时只补新露出的部分。
  let validTop=0,validBottom=0,scrolled=false;
  function look(top) {
    viewTop=Math.max(0,-top-32);viewBottom=Math.min(height,innerHeight-top+32);
  }
  addEventListener('scroll',()=>{scrolled=true;wake();},{passive:true});
  function measure() {
    const wall=rect(areas), deck=rect(trySection), root=rect(section);
    width=document.documentElement.clientWidth;height=deck.bottom-wall.top;dpr=Math.min(devicePixelRatio||1,2);hiDpi=(devicePixelRatio||1)>1.5;
    look(wall.top);scrolled=false;
    const documentX=root.left+(root.width-width)/2;
    areaBox=[wall.left,wall.top+scrollY,wall.width,wall.height];
    function local(b){return [b.left-documentX,b.top-wall.top,b.right-documentX,b.bottom-wall.top];}
    const wallGrid=areas.querySelector('.keys.wall');
    const cards=[...trySection.querySelectorAll('.demo-card')];
    const deckBoxes=cards.map(el=>{
      const b=rect(el), transform=getComputedStyle(el).transform;
      const shift=transform==='none'?0:new DOMMatrixReadOnly(transform).f;
      return local({left:b.left,right:b.right,top:b.top-shift,bottom:b.bottom-shift});
    });
    const next=ribbon({
      viewport:width,wrap:local(root),wall:local(rect(wallGrid)),try:local(deck),
      areaCards:wallCards.map(({el})=>local(rect(el))),tryCards:deckBoxes,
      tryLines:[...trySection.querySelector('.section-head').children].map(el=>lines(el).map(local)),
      columns:[getComputedStyle(wallGrid).gridTemplateColumns]
    });
    const layoutKey=JSON.stringify([width,height,dpr,next]);
    if(report.layoutKey===layoutKey)return;
    report.layoutKey=layoutKey;shape=next;
    report.mode=shape.full?'完整':'简化';
    field.style.width=width+'px';field.style.height=height+'px';
    const points=paperPaths(shape);
    paths=points.map(layer=>{
      const combined=new Path2D();
      for(const band of layer)combined.addPath(contour(band));
      return combined;
    });
    if(program){
      setRatio(dpr);
      gl.uniform1f(locations.scale,shape.scale);gl.uniform1f(locations.full,+shape.full);
      const empty=Array(12).fill(0);
      gl.uniform2fv(locations['centers[0]'],shape.full?shape.discs.flatMap(d=>d.center):empty.slice(0,6));
      gl.uniform4fv(locations['radii[0]'],shape.full?shape.discs.flatMap(d=>d.base):empty);
      if(!bakeRibbons(points)){program=null;report.rendererError='纸面超出 WebGL 纹理尺寸';}
    }
    canvas.hidden=!program;fallbackCanvas.hidden=!!program;shadows.hidden=!shape.full;
    for(const card of wallCards){
      const [left,top,right,bottom]=local(rect(card.el));
      Object.assign(card.sprite.style,{left:left+'px',top:top+'px',width:(right-left)+'px',height:(bottom-top)+'px',
        boxShadow:'0 0 '+(20*shape.scale)+'px var(--ux44-card-shadow)'});
    }
    readKnobs();updateOpacities();
  }
  function updateOpacities() {
    if(!shape?.full)return;
    for(const card of wallCards){
      const flipped=card.el.classList.contains('is-flipped');
      const swing=Math.abs(parseFloat(card.assembly.style.getPropertyValue('--wall-swing'))||0);
      const resting=parseFloat(card.el.style.getPropertyValue('--wall-rest'))||0;
      if(card.el.hasAttribute('data-hung')&&!card.observedHang){
        card.observedHang=true;
        const hanging=card.assembly.getAnimations().filter(a=>a.playState==='running'||a.pending);
        card.hanging=hanging.length>0;
        if(card.hanging)Promise.allSettled(hanging.map(a=>a.finished)).then(()=>{card.hanging=false;if(wallVisible&&!document.hidden)updateOpacities();});
      }
      const hidden=flipped||(!stillBefore&&(swing>.04||card.hanging));
      if(!flipped&&card.closed)card.sprite.style.transitionDelay='var(--wall-turn-duration)';
      if(hidden)card.sprite.style.transitionDelay='0s';
      card.closed=flipped;
      card.sprite.style.rotate=resting+'deg';
      card.sprite.style.opacity=hidden?'0':'1';
    }
    report.opacities=wallCards.map(c=>Number(c.sprite.style.opacity));
  }
  let wallVisible=false;
  new IntersectionObserver(([entry])=>{wallVisible=entry.isIntersecting;if(wallVisible)updateOpacities();}).observe(areas);
  const observer=new MutationObserver(records=>{
    if(document.hidden)return;
    if(records.some(r=>r.attributeName==='aria-valuenow')){
      readKnobs();lastInput=performance.now();if(shape?.full&&program&&!reduced.matches)wake();
    }else if(shape?.full&&wallVisible){
      updateOpacities();
    }
  });
  for(const knob of knobs)observer.observe(knob.el,{attributes:true,attributeFilter:['aria-valuenow']});
  for(const card of wallCards){
    observer.observe(card.el,{attributes:true,attributeFilter:['class','data-hung']});
    observer.observe(card.assembly,{attributes:true,attributeFilter:['style']});
  }
  function step(state,target,k,damping,limit=Infinity) {
    const last=state.x;
    state.v=(state.v+(target-state.x)*k)*damping;
    state.x=clamp(state.x+state.v,-limit,limit);
    if(Math.abs(target-state.x)+Math.abs(state.v)<.0002){state.x=target;state.v=0;}
    return state.x!==last;
  }
  function staticPaint(strength,angles,shadowX,shadowY) {
    const ratio=dpr;
    fallbackCanvas.width=Math.ceil(width*ratio);fallbackCanvas.height=Math.ceil(height*ratio);
    const ctx=fallbackCanvas.getContext('2d');
    ctx.setTransform(ratio,0,0,ratio,0,0);
    for(let layer=0;layer<4;layer++){
      const paper=new Path2D(paths[layer]);
      for(let i=0;i<shape.discs.length;i++){
        const {center:[cx,cy],base}=shape.discs[i];
        // 圆盘要和纸带同一绕向（逆着角度走），否则重叠处按非零规则抵消，露出格子。
        for(let j=0;j<=240;j++){
          const a=-j*Math.PI/120, r=base[layer]+amplitudes[layer]*shape.scale*Math.cos(petals[layer]*(a-angles[i*4+layer]));
          const px=cx+r*Math.cos(a),py=cy+r*Math.sin(a);
          if(j===0)paper.moveTo(px,py);else paper.lineTo(px,py);
        }
        paper.closePath();
      }
      ctx.fillStyle=colors[layer];ctx.fill(paper);
      ctx.save();ctx.clip(paper);
      cache.width=fallbackCanvas.width;cache.height=fallbackCanvas.height;
      mask.setTransform(ratio,0,0,ratio,0,0);
      mask.fillStyle=ink(shadowInk,1);mask.fillRect(0,0,width,height);
      mask.globalCompositeOperation='destination-out';mask.fill(paper);
      ctx.filter='blur('+(9*shape.scale*ratio)+'px)';
      ctx.globalAlpha=opacity[layer]*strength;
      ctx.drawImage(cache,shadowX,shadowY,width,height);
      ctx.restore();
    }
    cache.width=cache.height=1;
    // 固定种子的伪随机颗粒；按序号直接算会隔行重复，铺开后是竖纹和棋盘格。
    patternCanvas.width=patternCanvas.height=128;
    const grain=patternCanvas.getContext('2d'), pixels=grain.createImageData(128,128);
    for(let i=0,seed=1234567;i<pixels.data.length;i+=4){seed=seed*48271%2147483647;const v=seed%256;pixels.data.set([v,v,v,255],i);}
    grain.putImageData(pixels,0,0);
    ctx.globalAlpha=.07;ctx.globalCompositeOperation='source-atop';ctx.fillStyle=ctx.createPattern(patternCanvas,'repeat');ctx.fillRect(0,0,width,height);
  }
  const angleData=new Float32Array(12);
  function draw(_,power,still,_time,dirty) {
    if(!shape)return false;
    still=still||!program||!shape.full;
    const amp=AMP,ampChanged=amp!==ampBefore;
    const reset=still!==stillBefore,powerChanged=power!==powerBefore;
    stillBefore=still;powerBefore=power;ampBefore=amp;
    if(reset)updateOpacities();
    if(still){x.x=y.x=x.v=y.v=0;}
    const movedX=!still&&step(x,tx,.10,.70,1),movedY=!still&&step(y,ty,.10,.70,1);
    const active=!still&&!!(x.x!==tx||y.x!==ty||x.v||y.v);
    let advanced=false, lo=Infinity,hi=-Infinity,top=Infinity,bottom=-Infinity;
    for(let i=0;i<knobs.length;i++){
      const knob=knobs[i];
      if(still){knob.state.x=knob.initial;knob.state.v=0;}
      const moved=!still&&step(knob.state,knob.target,.07,.80);
      if(moved){
        const {center:[cx,cy],base}=shape.discs[i], envelope=base[0]+72*shape.scale;
        lo=Math.min(lo,cx-envelope);hi=Math.max(hi,cx+envelope);top=Math.min(top,cy-envelope);bottom=Math.max(bottom,cy+envelope);
      }
      advanced ||= !still&&(knob.state.x!==knob.target||knob.state.v!==0);
      for(let layer=0;layer<4;layer++)angleData[4*i+layer]=knob.state.x*turns[layer]*amp;
    }
    let wantTop=viewTop,wantBottom=viewBottom;
    if(scrolled){
      scrolled=false;look(rect(areas).top);
      wantTop=Math.max(0,viewTop-128);wantBottom=Math.min(height,viewBottom+128);
    }
    // 高清屏：指针在动或旋钮在转时按 1.5 倍画；最后一次输入过去 100ms（或纸面已停）就换回实际倍率整幅补画。
    const ratio=hiDpi&&(active||advanced)&&performance.now()-lastInput<100?1.5:dpr, sharpen=!!program&&ratio!==bufferRatio;
    if(sharpen){setRatio(ratio);report.ratioSwitches++;}
    const exposed=!!program&&wantBottom>wantTop&&(wantTop<validTop||wantBottom>validBottom);
    if(!dirty&&!reset&&!powerChanged&&!ampChanged&&!movedX&&!movedY&&lo===Infinity&&!exposed&&!sharpen)return active||advanced;
    const s=shape.scale, nx=x.x*amp, ny=y.x*amp;
    const shadeX=-nx*13*s,shadeY=(5-ny*10)*s;
    const castX=-nx*11*s,castY=(10-ny*7)*s;
    if(shape.full)shadows.style.transform='translate('+castX+'px,'+castY+'px)';
    if(program){
      gl.uniform2f(locations.tilt,nx,ny*.6);gl.uniform2f(locations.shadeShift,shadeX,shadeY);
      gl.uniform1f(locations.strength,power);gl.uniform4fv(locations['angles[0]'],angleData);
      const partial=!dirty&&!reset&&!powerChanged&&!ampChanged&&!movedX&&!movedY&&!sharpen;
      const paint=(left,right,firstY,lastY)=>{
        const floor=Math.max(0,canvas.height-Math.ceil(lastY*bufferRatio)),ceiling=Math.min(canvas.height,canvas.height-Math.floor(firstY*bufferRatio));
        if(floor>=ceiling||left>=right)return;
        gl.enable(gl.SCISSOR_TEST);gl.scissor(left,floor,right-left,ceiling-floor);
        gl.drawArrays(gl.TRIANGLES,0,coverageVertices);
        gl.disable(gl.SCISSOR_TEST);
      };
      if(!partial){
        // 状态变了：只重画视口，其余行作废，等滚到时再补。
        paint(0,canvas.width,viewTop,viewBottom);
        validTop=viewTop;validBottom=Math.max(viewTop,viewBottom);
      }else{
        if(exposed){
          if(validBottom<=validTop||wantTop>=validBottom||wantBottom<=validTop){
            paint(0,canvas.width,wantTop,wantBottom);validTop=wantTop;validBottom=wantBottom;
          }else{
            if(wantTop<validTop){paint(0,canvas.width,wantTop,validTop);validTop=wantTop;}
            if(wantBottom>validBottom){paint(0,canvas.width,validBottom,wantBottom);validBottom=wantBottom;}
          }
        }
        if(lo!==Infinity){
          paint(Math.max(0,Math.floor(lo*bufferRatio)),Math.min(canvas.width,Math.ceil(hi*bufferRatio)),Math.max(viewTop,top),Math.min(viewBottom,bottom));
          if(top<viewTop)validTop=Math.max(validTop,viewTop);
          if(bottom>viewBottom)validBottom=Math.min(validBottom,viewBottom);
        }
      }
    }else staticPaint(power,angleData,shadeX,shadeY);
    report.draws++;report.tilt=[x.x,y.x];report.shifts=shifts.map(v=>[-nx*v*s,-ny*.6*v*s]);report.shade=[shadeX,shadeY];
    report.projection=[castX,castY];report.angles=Array.from(angleData,v=>v*180/Math.PI);
    report.pixelRatio=(program?canvas:fallbackCanvas).width/width;report.renderer=program?'WebGL':'Canvas 2D';
    return active||advanced;
  }
  function input(_,event) {
    if(!shape?.full||event.type!=='pointermove'||!areas.contains(event.target))return;
    tx=clamp((event.clientX-areaBox[0])/areaBox[2]*2-1,-1,1);
    ty=clamp((event.clientY+scrollY-areaBox[1])/areaBox[3]*2-1,-1,1);
    lastInput=performance.now();
    if(x.x!==tx||y.x!==ty)wake();
  }
  function resetTilt(){tx=ty=0;x.x=x.v=y.x=y.v=0;}
  return {section,measure,draw,input,prepare:readyContext,resetTilt,readKnobs,enter(){scrolled=true;}};
}

function arcade(g,cx,top,ow,dh,hz){
  function arch(x,base,w,h){const radius=Math.min(w/2,h*.5);g.beginPath();g.moveTo(x-w/2,base);g.lineTo(x-w/2,base-h+radius);g.arc(x,base-h+radius,radius,Math.PI,2*Math.PI);g.lineTo(x+w/2,base);g.closePath();}
  g.save();arch(cx,hz,ow+12,dh+7);g.shadowColor=S['arch-halo'];g.shadowBlur=9;g.strokeStyle=S['arch-rim'];g.lineWidth=1;g.stroke();g.shadowBlur=0;
  arch(cx,hz,ow,dh);g.clip();const lining=g.createLinearGradient(0,top,0,hz);lining.addColorStop(0,S['lining-1']);lining.addColorStop(1,S['lining-2']);g.fillStyle=lining;g.fillRect(cx-ow/2,top,ow,dh);
  for(let i=1;i<=5;i++){const f=1-.156*i,b=hz-dh*.052*i,h=dh*(.31+.69*f);arch(cx,b,ow*f,h);
    const enamel=g.createLinearGradient(0,b-h,0,b);enamel.addColorStop(0,blend(P['enamel-1a'],P['enamel-1b'],i/5));enamel.addColorStop(1,blend(P['enamel-2a'],P['enamel-2b'],i/5));
    g.fillStyle=enamel;g.fill();g.strokeStyle=S['enamel-line'];g.stroke();}
  const edge=g.createLinearGradient(cx-ow/2,0,cx+ow/2,0);edge.addColorStop(0,S.klein);edge.addColorStop(.10,'transparent');edge.addColorStop(.91,'transparent');edge.addColorStop(1,S.white);g.fillStyle=edge;g.fillRect(cx-ow/2,top,ow,dh);g.restore();
}
function rays(g,cx,cy,doorW,w,h,time,tilt,power){
  for(let i=0;i<9;i++){
    const angle=(.44+i*.112+tilt*.35),reach=w*(.38+.15*Math.sin(i*1.7));
    const x=cx-Math.cos(angle)*reach,y=cy+Math.sin(angle)*h*.59;
    const grad=g.createLinearGradient(cx,cy,x,y);grad.addColorStop(0,ink(P.ray,(.08+.04*Math.sin(.55*time+i))*power));grad.addColorStop(1,ink(P.ray,0));
    g.fillStyle=grad;g.beginPath();g.moveTo(cx,cy-doorW*.15);g.lineTo(x,y-3-i%3*3);g.lineTo(x,y+4+i%3*3);g.lineTo(cx,cy+doorW*.15);g.fill();
  }
}
function doorScene(){
  const el=$('#outro'),canvas=$('#door-art'),surface2=surface(canvas,.85),g=surface2.ctx,cta=$('.door-cta');
  const backdrop=document.createElement('canvas'),base=surface(backdrop,.85);
  const dust=Array.from({length:76},(_,i)=>({u:(i*.618034+.02)%1,v:(i*.754877+.07)%1,phase:i*2.4,r:.6+(i%7)*.19}));
  const tilt=axis(0),magnet=axis(0),count=stats.door={draws:0};let w,h,horizon,doorX,doorH,doorW,floorY,bx,by,time=0,flash=5,near=false,aim=0,buttonTop;
  function measure(){
    const rect=el.getBoundingClientRect(),b=cta.getBoundingClientRect();w=rect.width;h=rect.height;
    surface2.resize(w,h);base.resize(w,h);bx=b.x+b.width/2-rect.x;buttonTop=cta.offsetTop;by=buttonTop+b.height/2;floorY=buttonTop+b.height+2;
    doorX=w*(w<651?.79:.75);horizon=.74*h;doorH=h*(w<651?.43:.51);doorW=Math.min(w*.12,doorH*.39);
    const bg=base.ctx,grad=bg.createLinearGradient(0,0,0,h);grad.addColorStop(0,S['night-1']);grad.addColorStop(.739,S['night-2']);grad.addColorStop(.741,S['night-3']);grad.addColorStop(1,S['night-4']);bg.fillStyle=grad;bg.fillRect(0,0,w,h);
    bg.strokeStyle=S['floor-line'];bg.lineWidth=1;bg.beginPath();
    for(let i=-18;i<=18;i++){bg.moveTo(doorX+i*18,horizon);bg.lineTo(doorX+i*w*.12,h);}
    for(let j=0;j<8;j++){const y=horizon+(h-horizon)*(j/8)**1.7;bg.moveTo(0,y);bg.lineTo(w,y);}
    bg.stroke();
  }
  function input(type,e){
    const rect=el.getBoundingClientRect(), rectY=Number.isFinite(e.clientY)?e.clientY-rect.top:by, px=Number.isFinite(e.clientX)?e.clientX-rect.left:bx;aim=type==='leave'?0:clamp(px/w*2-1,-1,1)*Math.PI/10;
    near=type!=='leave'&&Math.hypot(px-bx,rectY-by)<170;
    if(type==='click'&&e.target.closest('.door-cta'))flash=0;
  }
  function draw(dt,power,still){
    time=still?3:time+dt;flash=still?5:flash+dt;
    spring(tilt,aim,dt,11,.59);spring(magnet,near?1:0,dt,16,.5);
    const a=clamp(time/.9,0,1),open=a>=1?1:1-Math.exp(-5.7*a)*Math.cos(8.8*a);
    const snap=magnet.x,ow=Math.max(2,doorW*open),top=horizon-doorH,dy=doorH*.48;
    g.clearRect(0,0,w,h);g.drawImage(backdrop,0,0,w,h);
    // The arch and the carpet meet at the same two points on the horizon.
    const glow=radial(g,doorX,horizon-dy,doorH*.86,[[0,S['glow-1']],[.48,S['glow-2']],[1,S['glow-3']]]);
    g.globalAlpha=clamp(open*power,.1,1);g.fillStyle=glow;g.fillRect(doorX-doorH,top-doorH*.3,doorH*2,doorH*1.75);
    g.globalAlpha=1;
    rays(g,doorX,horizon-dy,ow,w,h,time,tilt.x,clamp(open*power,0,1));
    const farX=doorX-w*.59+Math.tan(tilt.x)*w*.7;
    const endX=farX+(bx-farX)*snap,endY=h+8+(floorY-h-8)*snap;
    const stretch=Math.max(52,w*.13)*(1+.22*snap);
    g.save();g.beginPath();g.moveTo(doorX-ow/2,horizon);g.lineTo(doorX+ow/2,horizon);
    g.lineTo(endX+stretch,endY);g.lineTo(endX-stretch,endY);g.closePath();g.clip();
    const rug=g.createLinearGradient(0,horizon,0,Math.max(horizon+2,endY));rug.addColorStop(0,S['rug-1']);rug.addColorStop(.29,S['rug-2']);rug.addColorStop(1,S['rug-3']);
    g.globalAlpha=clamp(open*.98*power,.04,1);g.fillStyle=rug;g.fillRect(0,horizon,w,h-horizon+12);
    const wave=(time-.10)/.60;if(wave>0&&wave<1.18){const py=horizon+(endY-horizon)*wave;
      const band=g.createLinearGradient(0,py-23,0,py+23);band.addColorStop(0,'transparent');band.addColorStop(.54,S.sweep);band.addColorStop(1,'transparent');g.fillStyle=band;g.fillRect(0,py-23,w,46);}
    g.restore();
    // Wet floor: render the same arcade upside down, through a softly fading reflection.
    const reflectionDepth=Math.max(1,Math.min(h-horizon,doorH*.52));
    const fade=g.createLinearGradient(0,horizon,0,horizon+reflectionDepth);
    fade.addColorStop(0,S['mirror-1']);fade.addColorStop(1,S['mirror-2']);
    for(let i=0;i<=5;i++){const f=1-i*.15, rw=ow*f, depth=reflectionDepth*(.45+.55*f);
      g.save();g.beginPath();if(g.roundRect)g.roundRect(doorX-rw/2,horizon,rw,depth,[0,0,Math.min(rw/2,depth/2),Math.min(rw/2,depth/2)]);else g.rect(doorX-rw/2,horizon,rw,depth);g.clip();
      g.globalAlpha=i?.26:.95;g.fillStyle=fade;g.fillRect(doorX-rw/2,horizon,rw,depth);g.restore();}
    arcade(g,doorX,top,ow,doorH,horizon);
    dust.forEach((d,i)=>{const t=d.u,beamX=doorX+(endX-doorX)*t;
      const burst=time>0?Math.sin(Math.min(1,time/.72)*Math.PI)*power:0;
      let x=beamX+(d.v-.5)*(ow+2*stretch*t)+burst*Math.cos(d.phase)*45;
      let y=horizon+(endY-horizon)*t-((d.phase*.19-time*.028)%1+1)%1*doorH*.52+burst*Math.sin(d.phase)*28;
      if(i%3===0&&snap>.02){const phi=time*1.25+d.phase;x+=(bx+Math.cos(phi)*(60+48*d.v)-x)*snap;y+=(by+Math.sin(phi)*35-y)*snap;}
      g.globalAlpha=(.2+.55*(.5+.5*Math.sin(time+d.phase)))*clamp(open*power,0,1);
      if(i%14===0){const r=9+4*d.v;g.fillStyle=radial(g,x,y,r,[[0,S['dust-halo']],[1,ink(P['dust-halo'],0)]]);g.fillRect(x-r,y-r,r*2,r*2);}else ellipse(g,x,y,d.r,d.r,S.dust);
    });g.globalAlpha=1;
    if(flash<1.2){const f=flash<.47?Math.sin(flash/.47*Math.PI/2):Math.max(0,1-(flash-.47)/.73);
      const radius=Math.max(1,Math.hypot(w,h)*Math.min(1,flash/.46)*1.65);
      g.fillStyle=radial(g,doorX,horizon,radius,[[0,ink(P['flash-1'],f)],[.7,ink(P['flash-2'],f)],[1,ink(P['flash-2'],0)]]);g.fillRect(0,0,w,h);}
    count.draws++;
    cta.style.transform='translateY('+(-6*snap).toFixed(2)+'px)';
    cta.style.boxShadow=snap>.01?'0 0 0 3px var(--ink),0 0 0 5px var(--klein-light),0 0 '+((18+5*Math.sin(time*2.8))*snap).toFixed(1)+'px 5px var(--klein-light)':'0 0 0 3px var(--ink)';
  }
  return {start(){time=0;flash=5;near=false;magnet.x=magnet.v=tilt.x=tilt.v=0;canvas.hidden=false;},measure,draw,input,
    enter(){time=0;},hide(){canvas.hidden=true;cta.style.transform=cta.style.boxShadow='';},
    fallback(){canvas.hidden=false;measure();draw(0,1,true);}};
}
function controller(){
  const door=Object.assign(doorScene(),{section:$('#outro')});
  const paper=paperScene(()=>schedule(paper));
  const sessions=[paper,door],visible=new Set(),needsMeasure=new Set(sessions);
  let gaps=[],afterPrepare=false;
  let last=0,raf=0,frames=[],elapsed=0,bad=0,fault='',first=true,ready=false,prepared=false,perfFault=false,strikes=0,retryAt=0;
  // UX49：帧率不足的静帧可恢复——只在切回标签页或区块重新进入视口时重试，冷却逐次加长，第 3 次降级后保持静帧到刷新。
  const COOLDOWN=[10000,30000];
  function note(){
    stats.degraded=!!fault||reduced.matches;stats.strikes=strikes;
    stats.status=fault||(reduced.matches?'减少动态效果 · 静帧':coarse.matches?'触屏 · 低强度':'Canvas 2D / WebGL');
  }
  function pause(){cancelAnimationFrame(raf);raf=last=elapsed=bad=0;frames=[];gaps=[];afterPrepare=false;stats.running=false;}
  // 屏幕或系统把帧率稳定限在 30 帧左右不算机器慢：平均不低于 28 帧，且九成帧间隔落在中位数 ±4ms 内。
  function capped(){
    const mid=gaps.slice().sort((a,b)=>a-b)[gaps.length>>1];
    return stats.fps>=28&&gaps.filter(v=>Math.abs(v-mid)<=4).length>=.9*gaps.length;
  }
  function schedule(scene){
    if(scene?.section&&!visible.has(scene))return;
    if(!raf&&!document.hidden&&visible.size){
      raf=requestAnimationFrame(draw);stats.running=true;
    }
  }
  function fallback(message,perf){
    fault=message;perfFault=!!perf;
    if(perf){strikes++;retryAt=strikes>COOLDOWN.length?Infinity:performance.now()+COOLDOWN[strikes-1];}
    refresh();
  }
  function recover(){
    if(!perfFault||document.hidden||performance.now()<retryAt)return;
    fault='';perfFault=false;last=elapsed=bad=0;frames=[];stats.recoveries=(stats.recoveries||0)+1;note();
  }
  function draw(t){
    raf=0;
    const begin=performance.now();
    let again=false,contextCost=0,built=false;
    if(!prepared&&visible.has(paper)){
      prepared=built=true;
      if(!paper.prepare(()=>fallback('WebGL 上下文丢失 · 静帧'))){fault='WebGL 不可用 · 静帧';note();}
      contextCost=stats.context||0;
    }
    const still=!!fault||reduced.matches,gap=last?t-last:0,dt=clamp(gap*.001,0,.034);
    // 建图形上下文的那一帧会拖长下一个帧间隔，它不代表机器的帧率。
    const counted=afterPrepare?0:gap;afterPrepare=built;
    const power=coarse.matches?.72:1;
    last=t;
    for(const scene of visible){
      const dirty=needsMeasure.delete(scene);
      if(dirty)scene.measure();
      const active=scene.draw(dt,power,still,t,dirty);
      if(scene===door||active)again=true;
    }
    const cost=Math.max(0,performance.now()-begin-contextCost);
    stats.lastCost=cost;stats.frames++;stats.draws=stats.paper.draws+stats.door.draws;
    if(first){stats.startup=cost;first=false;}
    if(counted){
      frames.push(cost);gaps.push(counted);elapsed+=counted;
      if(elapsed>=1000){
        stats.fps=1000*frames.length/elapsed;frames.sort((a,b)=>a-b);stats.p95=frames[Math.ceil(.95*frames.length)-1];
        bad=stats.fps<40&&!capped()?bad+elapsed:0;frames=[];gaps=[];elapsed=0;
        if(bad>=2000){fallback('连续两秒低于 40 fps · 静帧',true);return;}
      }
    }
    if(!still&&again)schedule();
    else{stats.running=false;last=elapsed=bad=0;frames=[];gaps=[];afterPrepare=false;}
  }
  function refresh(){
    pause();first=true;
    if(coarse.matches||reduced.matches)paper.resetTilt();
    paper.readKnobs();
    sessions.forEach(scene=>needsMeasure.add(scene));
    door.hide();door.start();note();schedule();
  }
  function resize(){sessions.forEach(scene=>needsMeasure.add(scene));schedule();}
  const io=new IntersectionObserver(entries=>{
    let entered=false;
    for(const e of entries){
      const scene=sessions.find(v=>v.section===e.target);
      if(e.isIntersecting){if(!visible.has(scene)){scene.enter?.();entered=true;}visible.add(scene);}
      else visible.delete(scene);
    }
    if(entered)recover();
    if(!visible.size)pause();else schedule();
  });
  const ro=new ResizeObserver(resize);
  sessions.forEach(s=>{io.observe(s.section);ro.observe(s.section);});
  for(const name of ['pointermove','pointerover','pointerout','click','focusin','focusout'])document.addEventListener(name,e=>{
    if(!ready||fault||reduced.matches||coarse.matches||e.pointerType==='touch')return;
    for(const s of visible){
      const inside=s.section.contains(e.target),leaving=name==='pointerout'||name==='focusout';
      if(leaving&&s.section.contains(e.relatedTarget))continue;
      s.input(!inside||leaving?'leave':name==='click'?'click':'move',e);
    }
  },true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else{recover();paper.readKnobs();schedule();}});
  addEventListener('pagehide',pause);addEventListener('pageshow',resize);
  function watchResolution(){
    matchMedia('(resolution: '+devicePixelRatio+'dppx)').addEventListener('change',()=>{resize();watchResolution();},{once:true});
  }
  watchResolution();
  addEventListener('resize',resize);document.fonts?.addEventListener('loadingdone',resize);
  for(const media of [coarse,reduced])media.addEventListener('change',refresh);
  ready=true;refresh();
}
if($('#ux44-paper')&&$('#door-art'))controller();})();
