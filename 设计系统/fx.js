/* 动手试·原则动效库（只进 lab.html） */
(()=>{
if(!document.querySelector('.fx-page'))return;
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const MQ=matchMedia('(prefers-reduced-motion:reduce)');let RM=MQ.matches;const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;

/* 弹簧：只在有东西在动时跑，停了就停帧 */
const live=new Set();let raf=0,last=0;
function tick(t){const dt=Math.min(.034,(t-last)/1000||.016);last=t;
  live.forEach(s=>{const n=4,h=dt/n;for(let i=0;i<n;i++){s.v+=(s.k*(s.t-s.x)-s.c*s.v)*h;s.x+=s.v*h}
    if(Math.abs(s.t-s.x)<s.e&&Math.abs(s.v)<s.e*12){s.x=s.t;s.v=0;live.delete(s)}s.f(s.x,s.v)});
  raf=live.size?requestAnimationFrame(tick):0}
class Sp{constructor(x,f,k=230,c=22,e=.004){Object.assign(this,{x,t:x,v:0,f,k,c,e});f(x,0)}
  to(t,v){this.t=t;if(v!=null)this.v=v;if(RM)return this.set(t);live.add(this);if(!raf){last=performance.now();raf=requestAnimationFrame(tick)}return this}
  set(x){this.x=this.t=x;this.v=0;live.delete(this);this.f(x,0);return this}}
/* 页面开着时切到“减少动态”：正在动的直接到位，之后读到的都是新设置 */
MQ.addEventListener('change',()=>{RM=MQ.matches;if(RM)[...live].forEach(s=>s.set(s.t))});
/* 同一根弹簧的 CSS 版，给悬停组用 */
(()=>{let x=0,v=0,o=[];const k=190,c=17,T=.8,n=40;for(let i=0;i<=n;i++){o.push(+x.toFixed(4));for(let j=0;j<20;j++){const h=T/n/20;v+=(k*(1-x)-c*v)*h;x+=v*h}}o[n]=1;$('.fx-page').style.setProperty('--fx-spr','linear('+o.join(',')+')')})();

/* 卡面：一张白卡，中间一个干净的圆角凹槽 */
$$('.fx-cd').forEach(cd=>{
  const inn=$('.fx-in',cd);
  /* 光标像一盏灯：卡微倾、纸层拉开、影子往反方向走 */
  const st=inn.style,mx=new Sp(0,v=>st.setProperty('--mx',v.toFixed(3)),130,17),my=new Sp(0,v=>st.setProperty('--my',v.toFixed(3)),130,17),hh=new Sp(0,v=>st.setProperty('--h',Math.max(0,v).toFixed(3)),120,20);
  cd.addEventListener('pointermove',e=>{if(RM||e.pointerType==='touch'||$('.fx-dn',cd))return;const r=cd.getBoundingClientRect();hh.to(1);mx.to(clamp((e.clientX-r.left)/r.width*2-1,-1,1));my.to(clamp((e.clientY-r.top)/r.height*2-1,-1,1))});
  const off=()=>{if($('.fx-dn',cd))return;hh.to(0);mx.to(0);my.to(0)};cd.addEventListener('pointerleave',off);cd.addEventListener('lostpointercapture',()=>setTimeout(()=>{if(!cd.matches(':hover'))off()},0));
});

function drag(el,o){let on=0,sx,sy,lx,ly,lt,vx=0,vy=0;
  el.addEventListener('pointerdown',e=>{if(e.button)return;on=1;sx=lx=e.clientX;sy=ly=e.clientY;lt=e.timeStamp;vx=vy=0;el.setPointerCapture(e.pointerId);el.classList.add('fx-dn');o.start&&o.start(e)});
  el.addEventListener('pointermove',e=>{if(!on)return;const dt=Math.max(1,e.timeStamp-lt)/1000;vx=mix(vx,(e.clientX-lx)/dt,.45);vy=mix(vy,(e.clientY-ly)/dt,.45);lx=e.clientX;ly=e.clientY;lt=e.timeStamp;o.move(e.clientX-sx,e.clientY-sy,vx,vy)});
  const up=e=>{if(!on)return;on=0;el.classList.remove('fx-dn');if(e.timeStamp-lt>80)vx=vy=0;o.end&&o.end(vx,vy)};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up)}

/* 1 拖动排序让位：拿起来会浮、会随速度偏，其余两行让位 */
(()=>{const S=40,R=$$('#fx-ro .fx-rw').map((el,i)=>{const o={el,p:i};const d=()=>{el.style.transform='translateY('+o.y.x.toFixed(2)+'px) rotate('+o.r.x.toFixed(2)+'deg) scale('+(1+o.l.x*.05).toFixed(4)+')';el.style.setProperty('--l',Math.max(0,o.l.x).toFixed(3))};
    o.y={x:i*S};o.r=o.l={x:0};o.y=new Sp(i*S,()=>o.go&&d(),260,24,.02);o.r=new Sp(0,()=>o.go&&d(),200,14,.01);o.l=new Sp(0,()=>o.go&&d(),300,22);o.go=1;d();return o});
  const say=()=>R.forEach(o=>o.el.setAttribute('aria-label',o.name+'，第 '+(o.p+1)+' 项，共 3 项，按上下键移动'));
  const move1=(o,d)=>{const n=clamp(o.p+d,0,2);if(n===o.p)return;const q=R.find(b=>b!==o&&b.p===n);q.p=o.p;o.p=n;q.y.to(q.p*S);o.y.to(o.p*S);say()};
  R.forEach(o=>{o.name=o.el.textContent.trim();o.el.tabIndex=0;o.el.setAttribute('role','button');o.el.addEventListener('keydown',e=>{const d={ArrowUp:-1,ArrowDown:1}[e.key];if(d){e.preventDefault();move1(o,d)}})});say();
  R.forEach(o=>{let y0;drag(o.el,{start(){y0=o.y.x;o.el.style.zIndex=3;o.l.to(1)},move(dx,dy,vx,vy){let y=y0+dy;const m=2*S;y=y<0?-14*(1-1/(-y/30+1)):y>m?m+14*(1-1/((y-m)/30+1)):y;o.y.set(y);o.r.to(clamp(vy*.006,-4,4));
      const np=clamp(Math.round(y/S),0,2);while(np!==o.p){const n=o.p+Math.sign(np-o.p),q=R.find(b=>b!==o&&b.p===n);q.p=o.p;o.p=n;q.y.to(q.p*S)}},
    end(vx,vy){say();o.l.to(0);o.r.to(0);o.y.to(o.p*S,clamp(vy,-900,900));setTimeout(()=>o.el.style.zIndex='',260)}})})})();

/* 2 拉过头弹回：带子越拉越细，过了蓝线阻力变大，松手带余振 */
(()=>{const tb=$('#fx-tb'),bd=$('#fx-bd'),bs=$('#fx-bs'),X0=58,Y0=37;let x={x:0},y={x:0},w={x:0},ok=0;
  const d=()=>{if(!ok)return;const ex=X0+x.x,ey=60+y.x,len=Math.hypot(ex-14,ey-60),th=clamp(11*Math.pow(44/len,.75),3.2,14),cx=(14+ex)/2,cy=(60+ey)/2+w.x+3;
    const p='M14 60Q'+cx.toFixed(1)+' '+cy.toFixed(1)+' '+(ex+4).toFixed(1)+' '+ey.toFixed(1);bd.setAttribute('d',p);bs.setAttribute('d',p);bs.setAttribute('transform','translate(0 5)');bd.setAttribute('stroke-width',th.toFixed(2));bs.setAttribute('stroke-width',th.toFixed(2));
    const st=clamp(x.x/420,-.05,.12);tb.style.transform='translate('+(X0+x.x).toFixed(2)+'px,'+(Y0+y.x).toFixed(2)+'px) rotate('+(y.x*.28).toFixed(2)+'deg) scale('+(1+st).toFixed(3)+','+(1-st*.7).toFixed(3)+')'};
  x=new Sp(0,d,300,11,.03);y=new Sp(0,d,300,11,.03);w=new Sp(0,d,900,9,.03);ok=1;d();
  drag(tb,{move(dx,dy){const L=44;x.set(dx<0?-16*(1-1/(-dx/30+1)):dx<L?dx:L+46*(1-1/((dx-L)/60+1)));y.set(Math.sign(dy)*24*(1-1/(Math.abs(dy)/50+1)))},end(){const a=x.x;x.to(0);y.to(0);w.to(0,a*9)}});
  const back=()=>{const a=x.x;x.to(0);y.to(0);w.to(0,a*9)};
  tb.addEventListener('keydown',e=>{const to={ArrowRight:66,ArrowLeft:-12}[e.key];if(to!==undefined){e.preventDefault();x.to(to)}});
  tb.addEventListener('keyup',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft')back()});tb.addEventListener('blur',()=>{if(x.t)back()})})();

/* 3 两端调光：从月牙到太阳，天色跟着变 */
(()=>{const sky=$('#fx-sky'),mn=$('#fx-mn'),ry=$('#fx-ry'),sts=$('#fx-sts'),rl=$('#fx-rl'),th=$('.fx-th',rl),bar=$('b',rl);
  ry.innerHTML=Array.from({length:12},(_,i)=>'<rect x="47.2" y="'+(i%2?14:10)+'" width="3.6" height="'+(i%2?10:14)+'" rx="1.8" style="fill:var(--surface)" transform="rotate('+i*30+' 49 49)"/>').join('');
  const css=getComputedStyle(document.documentElement),SKY=['--ink','--fx-sky-dusk','--fx-sky-day'].map(n=>{const h=css.getPropertyValue(n).trim();return[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))});
  const s=new Sp(.22,v=>{const u=clamp(v,0,1),c=SKY,k=u<.5?0:1,t=(u-k*.5)*2,col='rgb('+c[k].map((a,i)=>Math.round(mix(a,c[k+1][i],t)))+')';
    sky.style.background=col;mn.setAttribute('fill',col);mn.setAttribute('transform','translate('+(9+u*92)+' '+(-6-u*34)+')');sts.setAttribute('opacity',clamp(1-u*2.6,0,1));
    const r=clamp((u-.42)/.58,0,1);ry.setAttribute('opacity',clamp(r*3,0,1));ry.setAttribute('transform','translate(49 49) rotate('+(r*50-20)+') scale('+(.55+r*.5)+') translate(-49 -49)');
    th.style.left=bar.style.width=u*100+'%';th.setAttribute('aria-valuenow',Math.round(u*100))},260,24,.001);
  let p0;const go=v=>s.to(clamp(v,0,1));drag(th,{start(){p0=s.x},move(dx){go(p0+dx/76)}});
  rl.addEventListener('pointerdown',e=>{if(e.target!==th){const r=rl.getBoundingClientRect();go((e.clientX-r.left)/r.width)}});
  th.addEventListener('keydown',e=>{const k={ArrowLeft:-.1,ArrowRight:.1,ArrowDown:-.1,ArrowUp:.1,Home:-1,End:1}[e.key];if(k){e.preventDefault();go(s.t+k)}})})();

/* 4 拖进框就亮：靠近会被吸过去，落进去就贴平 */
(()=>{const tl=$('#fx-tl'),so=$('#fx-so'),TX=106,TY=0;let x={x:0},y={x:0},l={x:0},r={x:0},ok=0,hot=0,x0,y0;
  const d=()=>{if(!ok)return;tl.style.transform='translate('+x.x.toFixed(2)+'px,'+y.x.toFixed(2)+'px) rotate('+r.x.toFixed(2)+'deg) scale('+(1+l.x*.06).toFixed(4)+')';tl.style.setProperty('--l',clamp(l.x,-.6,1.2).toFixed(3))};
  x=new Sp(0,d,280,21,.02);y=new Sp(0,d,280,21,.02);l=new Sp(0,d,320,17);r=new Sp(0,d,170,13,.01);const o=new Sp(0,v=>so.style.setProperty('--o',Math.max(0,v).toFixed(3)),380,20);ok=1;d();
  drag(tl,{start(){x0=x.x;y0=y.x;hot=placed;l.to(1)},move(dx,dy,vx){const px=x0+dx,py=y0+dy,ds=Math.hypot(px-TX,py-TY),m=clamp(1-(ds-10)/46,0,1)*.72;hot=ds<48;o.to(hot?1:0);x.to(mix(px,TX,m));y.to(mix(py,TY,m));if(!hot){x.set(px);y.set(py)}r.to(hot?0:clamp(vx*.012,-9,9))},
    end(vx,vy){l.to(hot?-.55:0);r.to(0);o.to(0);x.to(hot?TX:0,hot?0:clamp(vx,-700,700));y.to(hot?TY:0,hot?0:clamp(vy,-700,700));placed=hot;name()}});
  let placed=false;const name=()=>tl.setAttribute('aria-label',placed?'图片卡，已放进框，按回车或向左键拿回':'图片卡，按回车或向右键放进框');
  const put=v=>{placed=v;x.to(v?TX:0);y.to(v?TY:0);l.to(v?-.55:0);name()};
  tl.addEventListener('keydown',e=>{const k=e.key;if(k==='Enter'||k===' '){e.preventDefault();put(!placed)}else if(k==='ArrowRight'){e.preventDefault();put(true)}else if(k==='ArrowLeft'){e.preventDefault();put(false)}})})();

/* 按键：按下去陷、松手回弹 */
const press=b=>{const s=new Sp(0,v=>b.style.setProperty('--p',v.toFixed(3)),520,20);b.addEventListener('pointerdown',()=>s.to(1));['pointerup','pointerleave','pointercancel','blur'].forEach(n=>b.addEventListener(n,()=>s.to(0)));b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')s.to(1)});b.addEventListener('keyup',()=>s.to(0));return s};
$$('button.fx-key').forEach(press);

/* 5 按下有回应：星星填色落定，按钮写“已收藏”，安静回应 */
(()=>{const b=$('#fx-fv'),sv=$('.fx-star',b),pt=$('path',sv),tx=$('span',b);let on=0;const s=new Sp(1,v=>sv.style.transform='scale('+v.toFixed(3)+') rotate('+((v-1)*-60).toFixed(1)+'deg)',300,12);
  b.onclick=()=>{on=!on;b.setAttribute('aria-pressed',on);tx.textContent=on?'已收藏':'收藏';pt.style.transition='fill-opacity .12s';pt.style.fillOpacity=on?1:0;s.x=on?.3:.8;s.to(1)}})();

/* 6 提交打勾：进度不知道，就转圈并写“正在提交”；完成后打勾 */
(()=>{const b=$('#fx-sb'),ck=$('#fx-ck');let busy=0;const wait=t=>new Promise(r=>setTimeout(r,t)),say=(n,t)=>{b.dataset.s=n;b.setAttribute('aria-label',t)};
  b.onclick=async()=>{if(busy)return;busy=1;say(1,'正在提交');await wait(1700);say(2,'已提交');const k=ck.animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:RM?1:340,delay:RM?0:120,easing:'cubic-bezier(.3,.6,.3,1)',fill:'forwards'});$('.fx-dot',b).animate([{transform:'scale(.3)'},{transform:'scale(1)'}],{duration:RM?1:520,easing:getComputedStyle($('.fx-page')).getPropertyValue('--fx-spr')});await wait(2100);say(0,'提交');await wait(200);k.cancel();busy=0}})();

/* 7 按住才删除：按满才掉进细缝，提前松手就退回 */
(()=>{const b=$('#fx-hp'),cv=$('.fx-cv',b);let hold=0,t0=0,done=0,j=0;const draw=()=>{const p=clamp(f.x,0,1);cv.style.clipPath='inset(0 '+((1-p)*100).toFixed(1)+'% 0 0 round 22px)'};
  let f={x:0};f=new Sp(0,()=>f.f&&draw(),200,24);let y={x:0},q={x:1};const put=()=>b.style.transform='translate('+j.toFixed(2)+'px,'+y.x.toFixed(2)+'px) scale('+q.x.toFixed(4)+')';y=new Sp(0,put,190,18,.02);q=new Sp(1,put,420,20);
  const step=()=>{if(!hold)return;const p=clamp((performance.now()-t0)/900,0,1);f.x=f.t=p;draw();j=RM?0:Math.sin(performance.now()/14)*p*p*1.5;put();if(p<1)return requestAnimationFrame(step);
    hold=0;done=1;j=0;q.to(1);if(RM){put();setTimeout(()=>{f.set(0);draw();done=0},1400);return}b.animate([{transform:'translateY(0)'},{transform:'translateY(-9px)',offset:.32,easing:'cubic-bezier(.6,0,.9,.5)'},{transform:'translateY(78px)'}],{duration:RM?1:460,easing:'cubic-bezier(.2,.7,.4,1)'}).onfinish=()=>{y.set(78);setTimeout(()=>{f.set(0);draw();y.to(0);done=0},900)}};
  const dn=()=>{if(done||hold)return;hold=1;t0=performance.now()-clamp(f.x,0,1)*900;live.delete(f);q.to(.96);requestAnimationFrame(step)},up=()=>{if(!hold)return;hold=0;j=0;q.to(1);put();f.to(0)};
  b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);dn()});['pointerup','pointercancel','blur'].forEach(n=>b.addEventListener(n,up));b.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();dn()}});b.addEventListener('keyup',up);b.addEventListener('contextmenu',e=>e.preventDefault())})();

/* 8 删了能撤销：滑走、合拢；撤销一直留着，不点就不还原（复位靠点撤销） */
(()=>{const S=34,box=$('#fx-un'),ts=$('#fx-ts'),em=$('em',ts);let ok=0;
  const R=$$('.fx-rw',box).map((el,i)=>{const o={el,i,gone:0,x:{x:0},y:{x:i*S}};const d=()=>{if(!o.go)return;el.style.transform='translate('+o.x.x.toFixed(2)+'px,'+o.y.x.toFixed(2)+'px) rotate('+(o.x.x*.05).toFixed(2)+'deg)';el.style.opacity=clamp(1-o.x.x/120,0,1)};
    o.x=new Sp(0,d,170,20,.05);o.y=new Sp(i*S,d,230,20,.02);o.go=1;d();return o});
  const t=new Sp(0,v=>{ts.style.transform='translateY('+((1-v)*26).toFixed(2)+'px) scale('+(.86+v*.14).toFixed(3)+')';ts.style.opacity=clamp(v*1.6,0,1);ts.style.pointerEvents=v>.5?'auto':'none';ts.style.visibility=v>.01||ts.dataset.open?'visible':'hidden'},300,20);
  const lay=()=>{let n=0;R.forEach(o=>{if(!o.gone)o.y.to(n++*S)})};
  const back=()=>{const first=R.find(o=>o.gone);R.forEach(o=>{if(o.gone){o.gone=0;o.el.inert=false;o.el.style.pointerEvents='';o.y.set(o.i*S);o.x.to(0)}});lay();delete ts.dataset.open;t.to(0);if(first&&keys)$('.fx-x',first.el).focus()};
  let keys=false;
  R.forEach(o=>$('.fx-x',o.el).onclick=e=>{keys=e.detail===0;o.gone=1;o.el.inert=true;o.el.style.pointerEvents='none';o.x.to(150,260);setTimeout(lay,90);const n=R.filter(a=>a.gone).length;em.textContent=n>1?'已删除 '+n+' 条':'已删除';ts.dataset.open='1';t.to(1);if(keys){ts.style.visibility='visible';$('button',ts).focus({preventScroll:true})}});
  $('button',ts).onclick=e=>{keys=e.detail===0;back()}})();

/* 悬停组：进来播一遍，离开收回；触屏点一下播 */
$$('.fx-hv .fx-cd').forEach(c=>{c.tabIndex=0;const on=()=>c.classList.add('fx-on'),off=()=>c.classList.remove('fx-on');c.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')on()});c.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')off()});c.addEventListener('click',e=>{if(e.pointerType==='touch')c.classList.toggle('fx-on')});c.addEventListener('focus',()=>{if(c.matches(':focus-visible'))on()});c.addEventListener('blur',off)});
/* 页头复制：剪贴板接口不可用时退回旧式复制 */
(()=>{const b=$('#fx-cpall'),code=JSON.parse($('#fx-copy').textContent);let timer=0;
  const say=t=>{b.textContent=t;clearTimeout(timer);timer=setTimeout(()=>b.textContent='复制全部代码',1500)};
  const old=()=>{const a=document.createElement('textarea');a.value=code;a.style.position='fixed';a.style.opacity='0';document.body.append(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}a.remove();b.focus({preventScroll:true});return ok};
  b.addEventListener('click',()=>{const fail=()=>say(old()?'已复制':'复制失败');if(navigator.clipboard?.writeText)navigator.clipboard.writeText(code).then(()=>say('已复制'),fail);else fail()})})();
})();
