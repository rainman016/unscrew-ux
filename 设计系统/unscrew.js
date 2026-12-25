/* 首页第三段“拧开”：四层纸雕盖子（WebGL）。按住或点一下拧开，穿过纸环落到星图页；
   触屏、减少动态效果、没有 WebGL 时是静帧盖子，点一下就是链接。颜色取自 tokens.css；
   记录只在访客浏览器里（unscrew-dived／unscrew-dive／unscrew-return），不发任何统计。 */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const section = $('try'), stage = $('un-stage'), slot = $('un-slot'), canvas = $('un-gl'), flat = $('un-flat'),
  knob = $('un-knob'), cap = $('un-cap'), hint = $('un-hint'), copy = $('un-copy'), skip = $('un-skip'), live = $('un-live');
if (!section || !knob) return;
const nav = document.querySelector('.topnav');
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
const mix = (a, b, t) => a + (b - a) * t;
const session = {
  get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} },
  drop(k) { try { sessionStorage.removeItem(k); } catch (e) {} },
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)'), coarse = matchMedia('(pointer: coarse)');
let slow = session.get('unscrew-static') === '1';
const isStill = () => slow || reduced.matches || coarse.matches;
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const rgb = n => { const h = css(n); return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };

/* 节奏：按住走满／自动走满／坠入，单位秒。完整看过一次后走短档，跳过的不算。 */
const TEMPO = { first: [1.8, 1.6, 1.4], again: [1.2, 1.1, .9] };
let memorySeen = false;
const seen = () => { try { return localStorage.getItem('unscrew-dived') === '1' || memorySeen; } catch (e) { return memorySeen; } };
let tempo = TEMPO[seen() ? 'again' : 'first'];
function remember() { memorySeen = true; try { localStorage.setItem('unscrew-dived', '1'); } catch (e) {} tempo = TEMPO.again; }

const RADII = [272, 220, 168, 112], PETALS = [24, 16, 12, 8], AMP = [7, 7, 7.5, 8.5], TURNS = [.55, .8, 1.15, 1.6];
const FOCAL = 1400;

/* ---------- 着色器：一摞纸 + 纸页 + 洞里的纸环隧道 + 星空，全部按透视逐层求交 ---------- */
const VERT='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FRAG=`
precision highp float;
uniform vec2 res, center, tilt;
uniform float dpr, s, camZ, iris, irisA, dark, dive, pulse, hover, clock;
uniform vec4 capR, capZ, capA, gapW, openU;
uniform vec2 path[41];
uniform vec4 ribW;
uniform float ws;
uniform vec3 paper1, paper2, paper3, klein, shade, bg, night1, night2, night4, ray, dust, white;

const float TAU=6.28318530718;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}

float pick(vec4 v,int i){ if(i==0)return v.x; if(i==1)return v.y; if(i==2)return v.z; return v.w; }
float petals(int i){ if(i==0)return 24.; if(i==1)return 16.; if(i==2)return 12.; return 8.; }
float amp(int i){ if(i==0)return 7.; if(i==1)return 7.; if(i==2)return 7.5; return 8.5; }
vec3 tone(int i){ if(i==0)return paper1; if(i==1)return paper2; if(i==2)return paper3; return klein; }
float edgeR(int i,float th){ return pick(capR,i) + amp(i)*s*cos(petals(i)*(th-pick(capA,i))); }

/* 每个盖子边缘裂开的缝与漏出的光：按屏幕坐标只算一次，下面各层共用同一道缝，才能看穿到星光 */
void seams(vec2 q,out vec4 g,out float l){
  l=0.;
  g=vec4(1e4);
  for(int k=0;k<4;k++){
    float u=pick(openU,k);
    if(u<.003) continue;
    float z=pick(capZ,k);
    float kk=max(camZ-z,24.)/1400.;
    vec2 p=q*kk - tilt*(z*.55);
    float r=length(p), th=atan(p.y,p.x);
    float e=edgeR(k,th), w=pick(gapW,k);
    if(w>.05){
      float d=max(e-r, r-e-w)/kk;
      if(k==0)g.x=d; else if(k==1)g.y=d; else if(k==2)g.z=d; else g.w=d;
    }
    float d=abs(r-e-w*.5);
    l+=u*(.30*exp(-d/(7.*s))+.055*exp(-d/(40.*s)));
    if(r>e){
      float beam=pow(.5+.5*cos(petals(k)*.5*(th-pick(capA,k)*1.7)),8.)
                +.6*pow(.5+.5*cos(5.*(th+pick(capA,k))+1.3),14.);
      l+=u*beam*.15*exp(-(r-e)/(320.*s));
    }
  }
}
float segment(vec2 p,vec2 a,vec2 b){
  vec2 pa=p-a, ba=b-a;
  return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.));
}
float ribbon(vec2 p){
  float d=1e5;
  for(int i=0;i<40;i++) d=min(d,segment(p,path[i],path[i+1]));
  return d;
}

vec3 starField(vec2 q,float streak){
  float r=length(q)+1.;
  float th=atan(q.y,q.x);
  vec3 col=mix(night4,night2,exp(-r/(330.*s)));
  col+=ray*(.55*exp(-r/(150.*s))+.12*exp(-r/(520.*s)));
  for(int n=0;n<3;n++){
    float fn=float(n);
    float count=70.+fn*55., bands=7.+fn*4.;
    float ca=(th/TAU+.5)*count;
    float cr=log(r)*bands - dive*(9.+fn*5.) - clock*.05*(fn+1.);
    vec2 cell=vec2(floor(ca),floor(cr));
    cell.x=mod(cell.x,count);
    float h=hash(cell+fn*17.3);
    if(h<.74) continue;
    float ha=.3+.4*hash(cell+3.1), hr=.35+.3*hash(cell+7.7);
    float da=(fract(ca)-ha)*TAU/count*r;
    float dr=(fract(cr)-hr)*r/bands;
    float size=(.7+1.7*hash(cell+11.9))*(1.-.18*fn);
    float d=length(vec2(da,dr/(1.+streak*(9.-fn*2.))));
    float b=smoothstep(size,0.,d)+.28*exp(-d/(size*2.2));
    float fa=fract(ca), fr=fract(cr);
    b*=smoothstep(0.,.16,fa)*smoothstep(1.,.84,fa)*smoothstep(0.,.3,fr)*smoothstep(1.,.7,fr);
    col+=mix(dust,white,hash(cell+5.5))*b*(.55+.45*(h-.74)/.26);
  }
  return col;
}

/* 纸带：与八个领域背后那一段同一画法（backdrop-home.js），接缝两侧的宽度、色序、内阴影一致 */
vec4 ribbonPaper(vec2 p,float grain){
  float rd=ribbon(p), rs=ribbon(p-vec2(0.,5.*ws));
  vec4 acc=vec4(0.);
  if(rd>pick(ribW,0)+2.) return acc;
  float aa=.66/dpr, feather=16.2*ws;
  for(int i=0;i<4;i++){
    float w=pick(ribW,i);
    float cover=1.-smoothstep(-aa,aa,rd-w);
    if(cover<=0.) continue;
    float soft=1.-smoothstep(-feather,feather,rs-w);
    float amount=i==0?.34:(i==1?.36:(i==2?.42:.50));
    vec3 c=mix(tone(i),shade,(1.-soft)*amount)*(1.+.07*grain);
    acc=vec4(c,1.)*cover+acc*(1.-cover);
  }
  return acc;
}

void main(){
  vec2 frag=vec2(gl_FragCoord.x,res.y*dpr-gl_FragCoord.y)/dpr;
  vec2 q=frag-center;
  float grain=hash(floor(gl_FragCoord.xy))-.5;
  vec3 acc=vec3(0.);
  float a=0.;
  float clear=0.;
  vec2 light=vec2(-.35,1.);   /* 影子往左下落 */

  vec4 gap; float lk;
  seams(q,gap,lk);
  float slit=0.;   /* 本像素被缝切开的程度 */

  /* ---- 四层盖子：从最上面（克莱因蓝）往下 ---- */
  for(int j=0;j<4;j++){
    int i=3-j;
    float z=pick(capZ,i);
    float depth=camZ-z;
    if(depth<24.) continue;
    float k=depth/1400.;
    vec2 p=q*k - tilt*(z*.55);
    float r=length(p);
    float aa=1.1*k/dpr+.01;
    if(r>pick(capR,i)+amp(i)*s+aa+2.) continue;
    float th=atan(p.y,p.x);
    float d=r-edgeR(i,th);
    float cov=1.-smoothstep(-aa,aa,d);
    if(iris>0.){ float h=iris*(1.+.045*cos(8.*(th-irisA))); cov*=smoothstep(-aa,aa,r-h); }
    if(i<3){
      float cut=gap.w;
      if(i<2) cut=min(cut,gap.z);
      if(i<1) cut=min(cut,gap.y);
      float keep=smoothstep(-1.,1.,cut);
      slit=max(slit,cov*(1.-keep));
      cov*=keep;
    }
    if(cov<=0.) continue;
    vec3 c=tone(i);
    /* 上一层投下的影子 */
    if(i<3){
      float zu=pick(capZ,i+1);
      float lift=max(zu-z,0.);
      vec2 sp=p - light*(4.*s+lift*.22);
      float sd=length(sp)-edgeR(i+1,atan(sp.y,sp.x));
      float blur=9.*s+lift*.35;
      float sh=1.-smoothstep(-blur,blur,sd);
      if(iris>0.) sh*=smoothstep(-blur,blur,length(sp)-iris);
      c=mix(c,shade,sh*(.46+.06*float(i))*(1.-.45*hover*step(.5,lift)*0.));
    }
    /* 花边内侧一圈纸厚 */
    c=mix(c,white,(1.-smoothstep(0.,2.6*s,abs(d+2.*s)))*(.34-.16*dark));
    if(i==3){ /* 旋钮面：同心压纹 */
      float ridge=smoothstep(.75,1.,cos(r/s*.62));
      c+=ridge*.045*step(74.*s,r);
      c+=.13*clamp(-(p.x*.35+p.y)/(pick(capR,3)),0.,1.);
    }
    c*=1.+.065*grain;
    c=mix(c,c*mix(vec3(.38,.50,1.),vec3(.07,.11,.40),smoothstep(.35,1.,dark)),smoothstep(0.,.8,dark)*(.92-.16*step(2.5,float(i))));
    if(iris>0.){ float rim=max(r-iris,0.); c+=(white*exp(-rim/(5.*s))+ray*exp(-rim/(30.*s)))*smoothstep(0.,60.*s,iris+8.*s); }
    c+=ray*lk*(.35+.35*dark)*(1.+.7*pulse);
    c+=white*pow(clamp(lk-.45,0.,1.),2.)*.45;
    acc+=c*cov*(1.-a); a+=cov*(1.-a);
    if(a>.996) break;
  }

  /* ---- 纸页本身（带纸带） ---- */
  if(a<.996 && camZ>24.){
    float k=camZ/1400.;
    vec2 p=q*k;
    float r=length(p), th=atan(p.y,p.x);
    float aa=1.1*k/dpr+.01;
    float cov=smoothstep(-1.,1.,min(min(gap.x,gap.y),min(gap.z,gap.w)));
    slit=max(slit,1.-cov);
    if(iris>0.){ float h=iris*(1.+.045*cos(8.*(th-irisA))); cov*=smoothstep(-aa,aa,r-h); }
    if(cov>0.){
      vec3 c=bg;
      c=mix(c,white,.10*exp(-length(p-vec2(-520.,-300.)*s)/(420.*s)));
      c=mix(c,paper1,.42*smoothstep(240.*s,820.*s,r));
      vec4 rb=ribbonPaper(p,grain);
      c=c*(1.-rb.a)+rb.rgb;
      /* 盖子落在纸页上的影子 */
      float z0=pick(capZ,0);
      vec2 sp=p-light*(7.*s+z0*.45);
      float sd=length(sp)-edgeR(0,atan(sp.y,sp.x));
      float blur=16.*s+z0*.5;
      float drop=.40*(1.-smoothstep(-blur,blur,sd));
      c=mix(c,shade,drop);
      /* 静止时只留纸带和影子，其余透明露出页面底色；入夜时渐渐铺满 */
      vec3 bare=mix(rb.rgb,shade*1.,drop);
      float bareA=mix(rb.a,1.,drop);
      float night=smoothstep(0.,.25,dark);
      c*=1.+.04*grain;
      float far=smoothstep(200.*s,900.*s,r);
      vec3 tint=mix(vec3(.24,.34,.98),vec3(.035,.055,.19),smoothstep(.3,.97,dark));
      c=mix(c,mix(c*tint,night1,(.3+far*.55)*smoothstep(.5,1.,dark)),smoothstep(0.,.78,dark));
      c+=ray*lk*(.25+.55*dark)*(1.+.7*pulse);
      c+=white*pow(clamp(lk-.5,0.,1.),2.)*.4;
      float alpha=mix(bareA,1.,night);
      c=mix(bare,c,night);
      acc+=c*cov*(1.-a); clear+=(1.-alpha)*cov*(1.-a); a+=cov*(1.-a);
    }
  }

  /* ---- 洞里往下的纸环隧道 ---- */
  if(a<.996){
    for(int n=0;n<11;n++){
      float fn=float(n);
      float z=-170.-fn*215.;
      float depth=camZ-z;
      if(depth<24.) continue;
      float k=depth/1400.;
      vec2 p=q*k - tilt*(z*.12);
      float r=length(p);
      int kind=int(mod(fn,4.));
      float hole=(356.-34.*mod(fn,3.))*s;
      float aa=1.2*k/dpr+.01;
      if(r<hole-14.*s) continue;
      float th=atan(p.y,p.x);
      float spin=fn*.47 + (mod(fn,2.)<1. ? 1. : -1.)*(dive*3.4+.25*iris/(300.*s));
      float d=(hole + 13.*s*cos(petals(kind)*(th-spin))) - r;
      float cov=1.-smoothstep(-aa,aa,d);
      if(cov<=0.) continue;
      float deep=clamp(fn/10.,0.,1.);
      vec3 c=tone(kind);
      c=mix(c,night2,.34+.50*deep);
      float inward=-d;
      c=mix(c,night4,.55*smoothstep(0.,190.*s,inward));
      c+=ray*exp(-inward/(26.*s))*(.55-.25*deep);
      c+=white*exp(-inward/(3.5*s))*(.75-.35*deep);
      c*=1.+.06*grain;
      /* 贴到镜头前时淡出，避免整屏一闪 */
      cov*=smoothstep(24.,300.,depth);
      acc+=c*cov*(1.-a); a+=cov*(1.-a);
      if(a>.996) break;
    }
  }

  if(a<.996){
    float streak=smoothstep(0.,.25,dive)*(1.-smoothstep(.75,1.,dive));
    vec3 sky=starField(q - tilt*-60.,streak);
    /* 缝里是亮的：星光从底下涌上来 */
    float inSlit=slit*(1.-smoothstep(0.,.3,dive));
    float twinkle=step(.975,hash(floor(q/3.)+floor(clock*6.)*.13));
    sky=mix(sky,mix(dust,white,.55)+white*twinkle*.5,inSlit*.94);
    acc+=sky*(1.-a);
  }
  /* 离镜头近的一层薄光 */
  float open=clamp((openU.x+openU.y+openU.z+openU.w)*.25,0.,1.);
  acc+=ray*open*.10*exp(-length(q)/(380.*s))*(1.+pulse);
  acc+=dust*pulse*.10*exp(-length(q)/(260.*s));
  acc+=white*smoothstep(.10,0.,abs(dive-.04))*smoothstep(0.,.02,dive)*.18*exp(-length(q)/(500.*s));
  gl_FragColor=vec4(acc,1.-clear);
}`;

/* ---------- 图形上下文 ---------- */
let gl = null, program = null;
const loc = {};
function setupGL() {
  gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl) return;
  const make = (type, src) => {
    const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    return sh;
  };
  try {
    program = gl.createProgram();
    gl.attachShader(program, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(program, make(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'a'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['res', 'center', 'tilt', 'dpr', 's', 'camZ', 'iris', 'irisA', 'dark', 'dive', 'pulse', 'hover', 'clock', 'capR', 'capZ', 'capA', 'gapW', 'openU', 'ribW', 'ws', 'path[0]', 'paper1', 'paper2', 'paper3', 'klein', 'shade', 'bg', 'night1', 'night2', 'night4', 'ray', 'dust', 'white']) loc[n] = gl.getUniformLocation(program, n);
    for (const [n, v] of [['paper1', '--ux44-paper-1'], ['paper2', '--ux44-paper-2'], ['paper3', '--ux44-paper-3'], ['klein', '--klein'], ['shade', '--ux44-paper-shadow'], ['bg', '--bg'], ['night1', '--ux44-night-1'], ['night2', '--ux44-night-2'], ['night4', '--space'], ['ray', '--ux44-ray'], ['dust', '--ux44-dust'], ['white', '--surface']]) gl.uniform3fv(loc[n], rgb(v));
  } catch (e) { program = null; }
}
setupGL();
const live3d = () => !!program && !isStill();

/* ---------- 状态 ---------- */
let W = 0, H = 0, s = 1, cx = 0, cy = 0, dpr = 1, ribbon = null;
let mode = 'idle';            // idle | hold | auto | release | dive | landed
let p = 0, dive = 0, pulse = 0, clock = 0, returnY = 0, inView = true;
const hover = { x: 0, v: 0 }, tiltX = { x: 0, v: 0 }, tiltY = { x: 0, v: 0 };
let hoverOn = false, aimX = 0, aimY = 0, press = null, raf = 0, last = 0, done = [false, false, false, false];
let sharpTimer = 0, gaps = [], gapSum = 0;

/* 纸带从墙面最后一段接进来，两边共用同一个入口横坐标和纸带宽（backdrop-home.js 给出） */
function wallExit() { return window.ruxWallExit ? window.ruxWallExit() : null; }
const EX = () => (ribbon ? ribbon.x : W * .98) - cx;
// 宽屏：均匀 Catmull-Rom 取 41 点（与演示一致）
function catmull(pts) {
  if (W <= 860) return smoothPath(pts);
  const out = [], n = pts.length - 1;
  for (let i = 0; i < 41; i++) {
    const t = i / 40 * n, j = Math.min(n - 1, Math.floor(t)), f = t - j;
    const a = pts[Math.max(0, j - 1)], b = pts[j], c = pts[j + 1], d = pts[Math.min(n, j + 2)];
    for (let k = 0; k < 2; k++) out.push(b[k] + .5 * f * ((c[k] - a[k]) + f * ((2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) + f * (3 * b[k] - 3 * c[k] + d[k] - a[k]))));
  }
  return new Float32Array(out);
}
// 窄屏控制点疏密悬殊，均匀样条会折出尖角：改用向心样条密采样，再按弧长在画面内均分 41 点
function smoothPath(pts) {
  const dense = [], n = pts.length - 1;
  const mixP = (p, q, ta, tb, t) => [0, 1].map(k => p[k] + (q[k] - p[k]) * (t - ta) / (tb - ta));
  for (let j = 0; j < n; j++) {
    const a = pts[j - 1] || [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]], b = pts[j], c = pts[j + 1];
    const d = pts[j + 2] || [2 * c[0] - b[0], 2 * c[1] - b[1]];
    const knot = (p, q) => Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1])) || 1;
    const t1 = knot(a, b), t2 = t1 + knot(b, c), t3 = t2 + knot(c, d);
    for (let i = 0; i < 80; i++) {
      const t = t1 + (t2 - t1) * i / 80;
      const x = mixP(a, b, 0, t1, t), y = mixP(b, c, t1, t2, t), z = mixP(c, d, t2, t3, t);
      dense.push(mixP(mixP(x, y, 0, t2, t), mixP(y, z, t1, t3, t), t1, t2, t));
    }
  }
  const seen = dense.filter(([x, y]) => y > -cy - 40 && x > -cx - 40 && y < H - cy + 40);
  const along = [0];
  for (let i = 1; i < seen.length; i++) along.push(along[i - 1] + Math.hypot(seen[i][0] - seen[i - 1][0], seen[i][1] - seen[i - 1][1]));
  const out = [];
  for (let i = 0, j = 1; i < 41; i++) {
    const want = i / 40 * along[along.length - 1];
    while (j < seen.length - 1 && along[j] < want) j++;
    const f = (want - along[j - 1]) / (along[j] - along[j - 1] || 1);
    for (let k = 0; k < 2; k++) out.push(seen[j - 1][k] + (seen[j][k] - seen[j - 1][k]) * f);
  }
  return new Float32Array(out);
}
function path() {
  const ex = EX(), top = -cy, down = H - cy;
  // 顶上三个点在同一竖线上，接缝处纸带是垂直的
  const entry = [[ex, top - 80], [ex, top], [ex, top + 70]];
  const tail = [[0, 0], [-W * .18, down * .46], [-W * .38, down * .56], [-W * .66, down * .94]];
  // 窄屏：从盖子左侧出来、贴左边下行，让开下面居中的提示牌（≥24px）
  if (W <= 860) return [...entry, [ex * .9, -cy * .45], [ex * .5, -cy * .12], [0, 0], [-W * .36, down * .12], [-W * .49, down * .56], [-W * .62, down * .98]];
  return [...entry, [ex * .84, -cy * .6], [ex * .42, -cy * .34], ...tail];
}
function resize() {
  W = stage.clientWidth;
  const narrow = W <= 860;
  s = narrow ? .5 : clamp(Math.min(W / 1440, innerHeight / 860), .5, 1.25);
  if (narrow) { cy = copy.offsetTop + copy.offsetHeight + 24 + RADII[0] * s; slot.style.height = (cy + RADII[0] * s + 96) + 'px'; } else slot.style.height = '';
  H = stage.clientHeight;
  cx = narrow ? W / 2 : W * .58;
  if (!narrow) cy = Math.max(H * .54, 80 + RADII[0] * s + 16);
  ribbon = wallExit();
  setDpr(false);
}
function setDpr(busy) {
  dpr = Math.min(devicePixelRatio || 1, busy ? 1.5 : 2);
  if (program) {
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2fv(loc['path[0]'], catmull(path()));
    const half = ribbon ? ribbon.half : [58, 38, 22, 9].map(v => v * s);
    gl.uniform4fv(loc.ribW, half); gl.uniform1f(loc.ws, ribbon ? ribbon.scale : s);
  }
  paint();
}

/* 每个盖子拧开的进度：最上面的先动 */
const unscrew = i => smooth((p - (3 - i) * .19) / .34);

function frame() {
  const u = [0, 1, 2, 3].map(unscrew);
  const h = hover.x;
  const iris = smooth((p - .78) / .22);
  const d = dive * dive * (3 - 2 * dive) * .65 + Math.pow(dive, 2.2) * .35;
  const ox = mix(cx, W / 2, smooth((p - .5) / .5)), oy = mix(cy, stage.classList.contains('un-full') ? innerHeight / 2 : H / 2, smooth((p - .5) / .5));
  const capR = RADII.map((r, i) => r * s * (1 + iris * [.34, .36, .40, .46][i]));
  const capZ = [0, 1, 2, 3].map(i => [3, 6, 9, 12][i] + h * [18, 52, 90, 134][i] + u[i] * [34, 66, 100, 140][i] * (1 - .25 * h));
  const capA = [0, 1, 2, 3].map(i => -(u[i] * TURNS[i] * Math.PI * 2 + Math.sin(u[i] * Math.PI * 10) * .035 * (u[i] < 1 ? 1 : 0)) - h * [.025, .045, .07, .12][i]);
  const gap = [0, 1, 2, 3].map(i => (u[i] * [24, 21, 19, 18][i] + (i === 3 ? h * 3.5 : 0)) * s * (1 + .25 * pulse));
  const camZ = FOCAL - d * (FOCAL + 2300);
  const dark = clamp(smooth((p - .01) / .50) * .97 + d * .3);
  return { u, h, iris, d, ox, oy, capR, capZ, capA, gap, camZ, dark };
}

/* 没有 WebGL 时的静帧：同样的四层花边圆盘和纸带 */
function paintFlat() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  flat.width = Math.round(W * ratio); flat.height = Math.round(H * ratio);
  const g = flat.getContext('2d');
  if (!g) return;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  const colors = ['--ux44-paper-1', '--ux44-paper-2', '--ux44-paper-3', '--klein'].map(css);
  const half = ribbon ? ribbon.half : [58, 38, 22, 9].map(v => v * s);
  const pts = catmull(path());
  g.lineJoin = 'round';
  half.forEach((w, i) => {
    g.strokeStyle = colors[i]; g.lineWidth = w * 2; g.beginPath();
    for (let k = 0; k < pts.length; k += 2) g[k ? 'lineTo' : 'moveTo'](cx + pts[k], cy + pts[k + 1]);
    g.stroke();
  });
  g.shadowColor = 'rgba(14,28,110,.4)'; g.shadowBlur = 14 * s; g.shadowOffsetX = -3 * s; g.shadowOffsetY = 8 * s;
  RADII.forEach((r, i) => {
    g.fillStyle = colors[i]; g.beginPath();
    for (let k = 0; k <= 240; k++) {
      const a = k * Math.PI / 120, R = (r + AMP[i] * Math.cos(PETALS[i] * a)) * s;
      g[k ? 'lineTo' : 'moveTo'](cx + R * Math.cos(a), cy + R * Math.sin(a));
    }
    g.closePath(); g.fill();
  });
}

function paint() {
  const f = frame();
  const flatMode = !program;
  if (flat) flat.hidden = !flatMode;
  canvas.hidden = flatMode;
  if (!flatMode) {
    gl.uniform2f(loc.res, W, H); gl.uniform1f(loc.dpr, canvas.width / W); gl.uniform1f(loc.s, s);
    gl.uniform2f(loc.center, f.ox, f.oy); gl.uniform2f(loc.tilt, tiltX.x, tiltY.x);
    gl.uniform1f(loc.camZ, f.camZ); gl.uniform1f(loc.iris, f.iris * 318 * s); gl.uniform1f(loc.irisA, f.capA[3] * .5);
    gl.uniform1f(loc.dark, f.dark); gl.uniform1f(loc.dive, f.d); gl.uniform1f(loc.pulse, pulse); gl.uniform1f(loc.hover, f.h);
    gl.uniform1f(loc.clock, clock);
    gl.uniform4fv(loc.capR, f.capR); gl.uniform4fv(loc.capZ, f.capZ); gl.uniform4fv(loc.capA, f.capA); gl.uniform4fv(loc.gapW, f.gap);
    gl.uniform4fv(loc.openU, [0, 1, 2, 3].map(i => f.u[i] + (i === 3 ? f.h * .35 : 0)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  } else paintFlat();
  // 旋钮上的字跟着最上层走
  const depth = Math.max(1, f.camZ - f.capZ[3]), k = FOCAL / depth;
  const kx = f.ox + tiltX.x * f.capZ[3] * .55 * k, ky = f.oy + tiltY.x * f.capZ[3] * .55 * k;
  const size = 200 * s * k;
  cap.style.transform = 'translate(' + (kx - 100) + 'px,' + (ky - 100) + 'px) scale(' + (size / 200).toFixed(4) + ') rotate(' + (f.capA[3] * 180 / Math.PI).toFixed(2) + 'deg)';
  cap.lastElementChild.style.transform = 'rotate(' + (-f.capA[3] * 180 / Math.PI).toFixed(2) + 'deg)';
  cap.style.opacity = String(clamp(1 - (p - .62) / .14));
  const hit = RADII[0] * s * 2;
  Object.assign(knob.style, { width: hit + 'px', height: hit + 'px', transform: 'translate(' + (cx - hit / 2) + 'px,' + (cy - hit / 2) + 'px)' });
  knob.hidden = mode === 'dive' || mode === 'landed';
  copy.style.opacity = String(clamp(1 - p / .22));
  // 提示牌：开始拧就淡出，不再回来
  if (p > .08) hint.dataset.gone = '1';
  hint.style.opacity = hint.dataset.gone ? '0' : '1';
  hint.style.left = cx + 'px';
  hint.style.top = Math.min(H - 56, cy + RADII[0] * s + 22) + 'px';
  nav && nav.classList.toggle('un-dim', p > .35);
  skip.hidden = !(mode === 'auto' || mode === 'dive' || (mode === 'hold' && p > .2));
}

function spring(o, target, dt, k, damp) {
  const n = Math.ceil(dt / .017) || 1, h = dt / n;
  for (let i = 0; i < n; i++) { o.v += ((target - o.x) * k * k - 2 * damp * k * o.v) * h; o.x += o.v * h; }
  if (Math.abs(target - o.x) < .0008 && Math.abs(o.v) < .004) { o.x = target; o.v = 0; return false; }
  return true;
}
/* 盖子在动时，让墙和结尾的背景停下：同一时刻只有一处在动 */
function holdOthers(on) {
  const b = window.ruxBackdrop;
  if (!b || !!b.hold === on) return;
  b.hold = on;
  if (!on) b.resume?.();
}
function wake() {
  if (raf || !live3d() || document.hidden || !inView) return;
  clearTimeout(sharpTimer);
  setDpr(true); holdOthers(true);
  raf = requestAnimationFrame(tick);
}
function halt() {
  cancelAnimationFrame(raf); raf = 0; last = 0; gaps = []; gapSum = 0;
}
function rest() {
  halt(); holdOthers(false);
  clearTimeout(sharpTimer);
  sharpTimer = setTimeout(() => { if (!raf) setDpr(false); }, 100);
}
/* 连续 2 秒低于 40 帧：本次访问改静帧；屏幕本身限在 30 帧左右的不算 */
function tooSlow(gap) {
  gaps.push(gap); gapSum += gap;
  if (gapSum < 2000) return false;
  const fps = 1000 * gaps.length / gapSum, mid = gaps.slice().sort((a, b) => a - b)[gaps.length >> 1];
  const capped = fps >= 28 && gaps.filter(v => Math.abs(v - mid) <= 4).length >= .9 * gaps.length;
  gaps = []; gapSum = 0;
  return fps < 40 && !capped;
}
function goStatic() {
  slow = true; session.set('unscrew-static', '1'); mode = 'idle'; p = dive = 0; press = null; hover.x = tiltX.x = tiltY.x = 0;
  stage.classList.remove('un-full'); wording(); rest(); resize();
}
function tick(t) {
  raf = 0;
  const gap = last ? t - last : 16.7; last = t;
  const dt = Math.min(gap, 100) / 1000;   // 按真实时间走，帧少也不拖长
  clock += dt;
  if (mode === 'hold') {
    if (performance.now() - press.at > 180) p = Math.min(1, p + dt / tempo[0]);   // 轻点不算按住
  } else if (mode === 'auto') p = Math.min(1, p + dt / tempo[1]);
  else if (mode === 'release') { p = Math.max(0, p - dt / .8 * (.35 + p)); if (p === 0) mode = 'idle'; }
  else if (mode === 'dive') dive = Math.min(1, dive + dt / tempo[2]);
  for (let i = 0; i < 4; i++) {
    const full = unscrew(i) >= .999;
    if (full && !done[i] && (mode === 'hold' || mode === 'auto')) pulse = 1;
    done[i] = full;
  }
  pulse = Math.max(0, pulse - dt * 3.2);
  if (p >= 1 && (mode === 'hold' || mode === 'auto')) { mode = 'dive'; press = null; fullScreen(); }
  let moving = false;
  moving = spring(hover, (hoverOn || mode === 'hold' || mode === 'auto') && mode !== 'dive' ? 1 : 0, dt, 13, .55) || moving;
  moving = spring(tiltX, mode === 'dive' ? 0 : aimX, dt, 8, .9) || moving;
  moving = spring(tiltY, mode === 'dive' ? 0 : aimY, dt, 8, .9) || moving;
  paint();
  const busy = mode === 'hold' || mode === 'auto' || mode === 'release' || mode === 'dive';
  if (mode === 'dive' && dive >= 1) { remember(); go(false); return; }
  if (busy && tooSlow(gap)) {   // 切回标签页后的第一帧按 16.7 计（halt 清了 last），其余慢帧照算
    if (mode === 'release') goStatic(); else { slow = true; session.set('unscrew-static', '1'); go(true); }
    return;
  }
  if (busy || moving || pulse > 0) raf = requestAnimationFrame(tick); else rest();
}

/* ---------- 流程 ---------- */
function alignThen() {
  const top = slot.getBoundingClientRect().top;
  if (Math.abs(top) > 1) scrollTo({ top: scrollY + top, behavior: 'smooth' });
}
/* 切到全屏层：舞台尺寸变了，先量宽高再画（盖子中心不动） */
function fullScreen() {
  stage.classList.add('un-full');
  W = stage.clientWidth; H = stage.clientHeight;
  setDpr(true);
}
/* 离开首页进星图。跳过时先短暂淡成深色 */
function go(fade) {
  if (mode === 'landed') return;
  mode = 'landed'; press = null; halt();
  session.set('unscrew-dive', '1');
  session.set('unscrew-return', String(returnY));
  history.scrollRestoration = 'manual';
  skip.hidden = true;
  if (fade) { stage.classList.add('un-fade'); fullScreen(); }
  setTimeout(() => location.assign(knob.href), fade ? 220 : 0);
}
function announce() { live.textContent = ''; setTimeout(() => { live.textContent = '正在进入知识库星图'; }, 30); }
function start(holding, e) {
  returnY = scrollY + slot.getBoundingClientRect().top;
  mode = holding ? 'hold' : 'auto'; gaps = []; gapSum = 0;
  if (!holding) announce();
  alignThen(); wake();
}
/* 收起盖子：去掉全屏层、合上、顶栏和背景放开 */
function settle() {
  halt(); holdOthers(false);
  mode = 'idle'; p = dive = 0; press = null; hoverOn = false; aimX = aimY = 0; pulse = 0; live.textContent = '';
  hover.x = hover.v = tiltX.x = tiltX.v = tiltY.x = tiltY.v = 0;
  stage.classList.remove('un-full', 'un-fade');
  nav && nav.classList.remove('un-dim');
}
/* 回到首页。后退／前进才回原位置、盖子从拧开 90% 回弹合上；点“首页”等其他进法只清掉记录 */
function comeBack(restored) {
  const y = session.get('unscrew-return');
  session.drop('unscrew-return'); session.drop('unscrew-dive');
  const left = restored && mode === 'landed';   // 从浏览器缓存回来的离开画面：没有记录（或存不了）也要复位
  if (restored && mode !== 'idle') { settle(); resize(); }
  if (y === null && !left) return;
  history.scrollRestoration = 'auto';
  if (!restored && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') return;
  window.ruxLidBack = true;   // 缓存恢复时过场脚本在这之后才跑，别让它再挪位置
  scrollTo({ top: y === null ? returnY : Number(y), behavior: 'instant' });
  if (live3d()) { p = .9; mode = 'release'; paint(); wake(); }
  knob.blur();
}
function wording() {
  const still = isStill() || !program;
  stage.classList.toggle('is-still', still);
  hint.textContent = still ? '点一下进入星图' : '按住拧开　·　点一下自动开';
  copy.querySelector('p').innerHTML = still ? '点一下中间的旋钮，<br>进入知识库。' : '按住中间的旋钮，<br>一层层拧开它。';
}

const angleAt = e => { const r = stage.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - cy, e.clientX - r.left - cx); };
const inside = e => { const r = stage.getBoundingClientRect(); return Math.hypot(e.clientX - r.left - cx, e.clientY - r.top - cy) <= RADII[0] * s; };
const modified = e => e.ctrlKey || e.metaKey || e.shiftKey || e.altKey;   // 带修饰键：只按链接默认方式打开
knob.addEventListener('pointerdown', e => {
  if (!live3d() || e.button !== 0 || modified(e) || !inside(e) || mode === 'landed') return;
  e.preventDefault();
  try { knob.setPointerCapture(e.pointerId); } catch (err) {}
  press = { at: performance.now(), angle: angleAt(e), x: e.clientX, y: e.clientY, moved: false };
  start(true);
});
knob.addEventListener('pointermove', e => {
  if (!live3d()) return;
  const r = stage.getBoundingClientRect();
  aimX = clamp((e.clientX - r.left - cx) / (RADII[0] * s), -1, 1) * .9;
  aimY = clamp((e.clientY - r.top - cy) / (RADII[0] * s), -1, 1) * .9;
  hoverOn = inside(e);
  if (!hoverOn && mode !== 'hold') aimX = aimY = 0;
  if (mode === 'hold' && press) {
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) press.moved = true;
    const a = angleAt(e); let d = a - press.angle;
    if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    press.angle = a;
    if (d < 0) p = Math.min(1, p - d / (Math.PI * 3.2));   // 逆时针画圈＝往外拧，拧得比干按住快
  }
  wake();
});
knob.addEventListener('pointerleave', () => { if (mode !== 'hold') { hoverOn = false; aimX = aimY = 0; wake(); } });
function release(e) {
  if (mode !== 'hold' || !press) return;
  const quick = performance.now() - press.at < 260 && !press.moved;
  press = null;
  mode = quick || p > .62 ? 'auto' : 'release';
  if (mode === 'auto') announce();
  if (e && e.clientX !== undefined && !inside(e)) { hoverOn = false; aimX = aimY = 0; }
  wake();
}
knob.addEventListener('pointerup', release);
knob.addEventListener('pointercancel', release);
knob.addEventListener('lostpointercapture', release);
knob.addEventListener('click', e => {
  if (modified(e)) return;
  if (!live3d()) { history.scrollRestoration = 'manual'; session.set('unscrew-return', String(scrollY)); return; }   // 静帧：就是一个链接
  e.preventDefault();
  if (e.detail === 0 && (mode === 'idle' || mode === 'release')) start(false);   // 键盘回车
});
knob.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); knob.click(); } });
knob.addEventListener('focus', () => { if (live3d() && knob.matches(':focus-visible')) { hoverOn = true; wake(); } });
knob.addEventListener('blur', () => { hoverOn = false; release(); wake(); });
knob.addEventListener('contextmenu', e => { if (live3d()) e.preventDefault(); });
skip.addEventListener('click', () => go(true));
addEventListener('keydown', e => { if (e.key === 'Escape' && (mode === 'hold' || mode === 'auto' || mode === 'dive')) go(true); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (mode === 'dive') { go(false); return; } release(); halt(); holdOthers(false); } else wake();
});
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  if (inView) { resize(); if (mode !== 'idle') wake(); return; }
  if (mode === 'landed') return;
  if (mode === 'dive') { go(false); return; }   // 坠入中滚走：和切走标签页一样，直接落星图
  if (mode !== 'idle') { settle(); paint(); } else { halt(); holdOthers(false); }   // 拧到一半滚走：取消，顶栏回来
}).observe(section);
addEventListener('resize', resize);
const areas = $('areas');
if (areas) new ResizeObserver(() => resize()).observe(areas);
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); program = null; halt(); holdOthers(false); wording(); paint(); });
for (const media of [reduced, coarse]) media.addEventListener('change', () => { mode = 'idle'; p = dive = 0; rest(); wording(); resize(); });

stage.classList.add('is-live');
wording();
resize();
document.fonts?.ready.then(resize);
addEventListener('pageshow', e => { comeBack(e.persisted); if (e.persisted) resize(); });
})();
