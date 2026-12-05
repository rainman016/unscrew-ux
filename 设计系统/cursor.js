/* UX14：位置直接使用 clientX/clientY；三态只改变外形，不改变命中坐标。 */
(function () {
  'use strict';
  document.addEventListener('DOMContentLoaded',()=>{
    const body=document.body,hero=document.getElementById('hero'),stage=document.getElementById('stage');
    const ring=document.getElementById('ring'),wrap=document.getElementById('curRing'),dot=document.getElementById('curDot');
    if(!ring||!wrap)return;
    const label=document.getElementById('curTip'),tip=document.getElementById('tip'),value=document.getElementById('cursorValue');
    const crossH=document.getElementById('crossH'),crossV=document.getElementById('crossV');
    const theme=getComputedStyle(document.documentElement),token=k=>parseFloat(theme.getPropertyValue(k));
    const reduce=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover: hover) and (pointer: fine)');
    const zones='#hero,#areas,#try,#outro,[data-demo]:not([data-cursor-scope="children"]),[data-cursor-demo]';
    let x=0,y=0,shown=false,dragging=null,knob=null,activeZone=null,step=+(stage?.dataset.step||0);
    const enabled=()=>fine.matches&&!reduce.matches&&!document.hidden;
    const hide=()=>{activeZone?.classList.remove('cursor-zone');activeZone=null;body.classList.remove('cursor-in','cursor-text','cursor-grip','cursor-dragging');body.dataset.cursorMode='';crossH?.classList.remove('on');crossV?.classList.remove('on');};
    const place=(px,py)=>{
      wrap.style.transform=`translate(${px}px,${py}px) translate(-50%,-50%)`;
      if(dot)dot.style.transform=`translate(${px}px,${py}px)`;
      if(label)label.style.transform=`translate(${px}px,${py}px)`;
    };
    const position=e=>{
      x=e.clientX;y=e.clientY;
      // 同一事件中写入，不经过 rAF、弹簧或插值；落在旋钮上时由 render() 改为锁定到旋钮中心。
      place(x,y);
      if(crossH)crossH.style.top=y+'px';if(crossV)crossV.style.left=x+'px';
    };
    function render(){
      if(!enabled()||!shown){hide();return;}
      const over=document.elementFromPoint(x,y),zone=dragging?.closest(zones)||over?.closest(zones);
      if(!zone){knob=null;hide();return;}
      if(activeZone!==zone){activeZone?.classList.remove('cursor-zone');activeZone=zone;zone.classList.add('cursor-zone');}
      const demo=zone.matches('#try,[data-demo],[data-cursor-demo]');
      const hit=over?.closest('[data-knob]');
      knob=demo?(dragging||(hit&&zone.contains(hit)?hit:null)):null;
      // 吸附：落在旋钮上或正在拖动时，光标外形锁在旋钮中心，鼠标移动只改数值；命中判断仍用真实指针坐标。
      if(knob){const r=knob.getBoundingClientRect();place(r.left+r.width/2,r.top+r.height/2);}else place(x,y);
      let near=false;
      if(demo&&!knob)zone.querySelectorAll('[data-knob]').forEach(el=>{
        const r=el.getBoundingClientRect(),distance=Math.hypot(x-r.left-r.width/2,y-r.top-r.height/2)-Math.min(r.width,r.height)/2;
        if(distance<=token('--cursor-knob-near'))near=true;
      });
      const mode=demo?(knob?'knob':near?'near':'point'):zone.id==='hero'?'hero':zone.id==='areas'?'areas':'outro';
      body.dataset.cursorMode=mode;
      const interactive=over?.closest('a,button,input,[data-knob],[role="button"]');
      const selecting=!dragging&&!!over?.closest('p,h1,h2,h3,.name,.desc,.preview-title,.cap-text,label,.control-label')&&!interactive;
      body.classList.toggle('cursor-in',!selecting);body.classList.toggle('cursor-text',selecting);
      body.classList.toggle('cursor-grip',!!knob);body.classList.toggle('cursor-dragging',!!dragging);
      body.classList.toggle('cursor-lens',mode==='hero'&&step===4);body.classList.toggle('cursor-cross',mode==='hero'&&step===5);
      ring.style.setProperty('--cursor-knob-scale',token('--cursor-knob-size')/token('--knob-size'));
      ring.style.setProperty('--cursor-knob-angle',(knob?parseFloat(knob.style.getPropertyValue('--angle'))||0:0)+'deg');
      value.textContent=knob?knob.getAttribute('aria-valuetext')||knob.dataset.value+(knob.dataset.unit||''):'';value.classList.toggle('on',!!knob);
      let hx=x,hy=y;
      if(hero){const r=hero.getBoundingClientRect();hx-=r.left;hy-=r.top;hero.style.setProperty('--lx',hx+'px');hero.style.setProperty('--ly',hy+'px');hero.style.setProperty('--gx',hx+'px');hero.style.setProperty('--gy',hy+'px');}
      tip.textContent=mode==='areas'?'转过来看':mode==='hero'?(step===5?`x ${Math.round(hx)} · y ${Math.round(hy)} · 点击打散`:step===4?'X 光 · 设计读数':'点击 · 下一步原理'):'';
      tip.classList.toggle('hide',!!interactive||!tip.textContent);tip.classList.toggle('lens-tip',mode==='hero'&&step>=4);
      const cross=mode==='hero'&&step===5&&!selecting;crossH?.classList.toggle('on',cross);crossV?.classList.toggle('on',cross);
    }
    document.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'){shown=false;hide();return;}position(e);shown=true;render();},{passive:true,capture:true});
    document.addEventListener('pointerdown',e=>{
      if(e.button!==0||e.pointerType!=='mouse'||!enabled())return;
      position(e);shown=true;const hit=e.target.closest('[data-knob]');dragging=hit?.closest(zones)?hit:null;ring.classList.add('pressed');render();
    },true);
    const release=e=>{dragging=null;ring.classList.remove('pressed');if(e.pointerType!=='mouse'){shown=false;hide();return;}position(e);render();};
    document.addEventListener('pointerup',release,true);
    document.addEventListener('pointercancel',()=>{dragging=null;shown=false;ring.classList.remove('pressed');hide();},true);
    document.addEventListener('input',e=>{if(e.target===dragging||e.target===knob)render();});
    document.documentElement.addEventListener('pointerleave',()=>{if(!dragging){shown=false;hide();}});
    addEventListener('scroll',render,{passive:true});addEventListener('resize',render);
    const configure=()=>{
      body.classList.toggle('custom-cursor',fine.matches&&!reduce.matches);
      if(hero){const radius=step===5?Math.hypot(hero.offsetWidth,hero.offsetHeight):step===4&&fine.matches&&!reduce.matches?token('--cursor-lens-radius'):0;hero.style.setProperty('--lr',radius+'px');ring.style.setProperty('--cursor-lens-diameter',radius*2+'px');}
      render();
    };
    reduce.addEventListener('change',configure);fine.addEventListener('change',configure);window.RUXCursor={step:s=>{step=s;configure();}};
    document.addEventListener('visibilitychange',()=>{if(document.hidden){dragging=null;hide();}else configure();});
    addEventListener('blur',()=>{dragging=null;shown=false;hide();});addEventListener('pagehide',hide);addEventListener('pageshow',configure);configure();
  });
})();
