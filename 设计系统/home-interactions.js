/* 首页物件交互。运行时的指针坐标属于演示数据；视觉/物理常量来自 tokens.css。 */
(function () {
  'use strict';
  document.addEventListener('DOMContentLoaded', () => {
    const styles = getComputedStyle(document.documentElement);
    const number = key => parseFloat(styles.getPropertyValue(key));
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const cards=[...document.querySelectorAll('[data-wall-card]')];
    cards.forEach((card, i) => {
      const panel=card.querySelector('.wall-assembly'), front=card.querySelector('[data-wall-front]'), back=card.querySelector('[data-wall-back]');
      const rest=(Math.random()*2-1)*number('--wall-rest-range');
      card.style.setProperty('--wall-rest',rest+'deg');
      let target=0, position=0, velocity=0, frame=0, active=false;
      const flip=open=>{
        card.classList.toggle('is-flipped',open);front.setAttribute('aria-expanded',String(open));front.inert=open;back.inert=!open;
      };
      const render=()=>{
        frame=0;
        if(reduce.matches||!fine.matches){panel.style.setProperty('--wall-angle',(reduce.matches?0:rest)+'deg');panel.style.setProperty('--wall-swing',0);return;}
        velocity=(velocity+(target-position)*number('--wall-stiffness'))*number('--wall-damping');position+=velocity;
        panel.style.setProperty('--wall-angle',(rest+position)+'deg');panel.style.setProperty('--wall-swing',position);
        if(Math.abs(target-position)+Math.abs(velocity)>number('--wall-snap'))frame=requestAnimationFrame(render);
      };
      const wake=()=>{if(!frame)frame=requestAnimationFrame(render);};
      card.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&fine.matches){active=true;flip(true);}});
      card.addEventListener('pointermove',e=>{
        if(!active||reduce.matches||!fine.matches)return;
        const box=card.getBoundingClientRect();target=((e.clientX-box.left)/box.width-.5)*2*number('--wall-tilt-range');wake();
      });
      card.addEventListener('pointerleave',e=>{if(e.pointerType==='touch')return;active=false;target=0;wake();if(!card.contains(document.activeElement))flip(false);});
      card.addEventListener('focusout',e=>{if(card.contains(e.relatedTarget))return;queueMicrotask(()=>{if(!active&&!card.contains(document.activeElement))flip(false);});});
      // 翻开后正面按钮失效，焦点要同步交给背面，否则触屏点开会立刻翻回。
      front.addEventListener('click',e=>{flip(true);back.querySelector(e.detail===0?'a':'.wall-close').focus({preventScroll:true});});
      const close=()=>{flip(false);front.focus({preventScroll:true});};
      card.querySelector('.wall-close').addEventListener('click',close);
      card.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();}});
      reduce.addEventListener('change',()=>{target=position=velocity=0;wake();});
      render();
    });
    // 首次进入时挂上；默认可见，脚本或减少动态效果不应留下空白卡片。
    const hanging=new Set();
    const observer=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        if(!entry.isIntersecting)return;
        const card=entry.target, i=cards.indexOf(card);observer.unobserve(card);card.dataset.hung='true';
        if(reduce.matches||!fine.matches||card.matches(':hover,:focus-within'))return;
        const panel=card.querySelector('.wall-assembly'),rest=parseFloat(card.style.getPropertyValue('--wall-rest'));
        const swing=number('--wall-entry-swing');
        const animation=panel.animate([
          {transform:`translateY(${styles.getPropertyValue('--wall-entry-rise').trim()}) rotateZ(${rest-swing}deg)`},
          {transform:`translateY(0) rotateZ(${rest+swing}deg)`,offset:.28},
          {transform:`translateY(0) rotateZ(${rest-swing*.45}deg)`,offset:.53},
          {transform:`translateY(0) rotateZ(${rest+swing*.18}deg)`,offset:.76},
          {transform:`translateY(0) rotateZ(${rest}deg)`}
        ],{duration:number('--wall-entry-duration'),delay:i*number('--wall-entry-stagger'),easing:styles.getPropertyValue('--ease-out').trim(),fill:'backwards'});
        hanging.add(animation);animation.onfinish=()=>hanging.delete(animation);
        card.addEventListener('pointerenter',()=>{animation.cancel();hanging.delete(animation);},{once:true});
        card.addEventListener('focusin',()=>{animation.cancel();hanging.delete(animation);},{once:true});
      });
    },{rootMargin:'0px 0px 10% 0px',threshold:0});
    cards.forEach(card=>observer.observe(card));
    reduce.addEventListener('change',()=>{if(reduce.matches){hanging.forEach(a=>a.cancel());hanging.clear();}});
    document.querySelectorAll('[data-mini-demo]').forEach(card => {
      const knob=card.querySelector('[data-knob]'), preview=card.querySelector('[data-mini-preview]'), link=card.querySelector('.mini-open');
      const render=()=>{
        const value=+knob.dataset.value;
        if(card.dataset.miniDemo==='hierarchy')preview.style.setProperty('--mini-title-size',value+'px');
        if(card.dataset.miniDemo==='fitts')preview.style.setProperty('--mini-target-size',value+'px');
        if(card.dataset.miniDemo==='groups')preview.style.setProperty('--mini-group-gap',value+'px');
      };
      card.addEventListener('input',render); render();
      let start=null, moved=false;
      knob.addEventListener('pointerdown',e=>{if(e.button===0){start=[e.clientX,e.clientY];moved=false;}});
      knob.addEventListener('pointermove',e=>{if(start && Math.hypot(e.clientX-start[0],e.clientY-start[1])>number('--knob-click-slop'))moved=true;});
      knob.addEventListener('pointerup',()=>{if(start && !moved)link.click();start=null;});
      knob.addEventListener('pointercancel',()=>{start=null;});
      knob.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();link.click();}});
    });
    const caption=document.querySelector('.caption');
    if (caption) {
      const counter=document.getElementById('step'), title=document.getElementById('capTitle'), body=document.getElementById('capBody');
      const progress=document.createElement('i'); progress.className='caption-progress'; progress.setAttribute('aria-hidden','true'); caption.prepend(progress);
      caption.setAttribute('aria-atomic','true');
      counter.setAttribute('role','progressbar'); counter.setAttribute('aria-label','开场步骤'); counter.setAttribute('aria-valuemin','0'); counter.setAttribute('aria-valuemax','5');
      let previous=Number(counter.textContent.split('/')[0])||0, animations=[], serial=0;
      let payload=[previous,5,title.textContent,body.textContent];
      const stop=()=>{animations.forEach(a=>a.cancel());animations=[];};
      const animate=(el,frames,options={})=>{const a=el.animate(frames,{duration:number('--caption-duration'),easing:styles.getPropertyValue('--ease-out').trim(),...options});animations.push(a);return a;};
      const lines=(el,text)=>{
        el.textContent=text;
        const node=el.firstChild, range=document.createRange(), groups=[];
        let offset=0, top=null;
        for (const character of text) {
          range.setStart(node,offset); offset+=character.length; range.setEnd(node,offset);
          const y=range.getBoundingClientRect().top;
          if(top===null||Math.abs(y-top)>1){groups.push(character);top=y;}else groups[groups.length-1]+=character;
        }
        el.replaceChildren();
        return groups.map(text=>{const clip=document.createElement('span'),line=document.createElement('span');clip.className='caption-line';line.textContent=text;clip.append(line);el.append(clip);return line;});
      };
      const update=(step,max,heading,text)=>{
        const old=previous, changed=step!==old, version=++serial;previous=step;payload=[step,max,heading,text];stop();
        counter.setAttribute('aria-valuenow',step);counter.setAttribute('aria-valuemax',max);counter.setAttribute('aria-valuetext',step+' / '+max);
        if(reduce.matches||!changed){counter.textContent=step+' / '+max;title.textContent=heading;body.textContent=text;return;}
        caption.setAttribute('aria-busy','true');
        const windowEl=document.createElement('span'), roll=document.createElement('span');windowEl.className='counter-window';roll.className='counter-roll';windowEl.setAttribute('aria-hidden','true');
        [old,step].forEach(n=>{const cell=document.createElement('span');cell.textContent=n+' / '+max;roll.append(cell);});windowEl.append(roll);counter.replaceChildren(windowEl);
        const count=animate(roll,[{transform:'translateY(0)'},{transform:'translateY(-50%)'}]);
        count.onfinish=()=>{if(serial===version)counter.textContent=step+' / '+max;};
        const parts=[...lines(title,heading),...lines(body,text)];
        parts.forEach((line,i)=>animate(line,[{opacity:0,transform:'translateY('+styles.getPropertyValue('--caption-line-shift').trim()+')'},{opacity:1,transform:'translateY(0)'}],{delay:i*number('--caption-line-stagger'),fill:'backwards'}));
        animate(progress,[{transform:'scaleX(0)',opacity:1},{transform:'scaleX(1)',opacity:1,offset:.8},{transform:'scaleX(1)',opacity:0}],{duration:number('--journey-duration')});
        caption.setAttribute('aria-busy','false');
      };
      update(...payload);
      window.RUXCaption={update};
      reduce.addEventListener('change',()=>{if(reduce.matches){stop();previous=-1;update(...payload);}});
    }
  });
})();
