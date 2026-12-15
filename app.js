(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const scene = $('scene'), viewer = $('viewer'), original = $('original');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v,lo,hi) => Math.max(lo, Math.min(hi,v));
  const wrap = v => Math.atan2(Math.sin(v),Math.cos(v));
  const file = (i, preview=false) =>
    (preview ? 'img/preview/' : 'img/')+'memory-'+String(i+1).padStart(2,'0')+'.webp';
  const pitch = .105;
  let width, height, unit, center, axis, ratio, portrait, lastFrame=0, elapsed=0;
  let lastAngle, lastUnit;
  let tree;
  const treeCanvas=$('tree');
  try {
    tree = createTree(treeCanvas);
    treeCanvas.addEventListener('webglcontextlost', () => scene.classList.add('fallback'));
    treeCanvas.addEventListener('webglcontextrestored', () => {
      scene.classList.remove('fallback');
      lastUnit=undefined;
    });
  } catch (e) {
    console.warn('3D 场景无法启动', e);
    scene.classList.add('fallback');
  }

  // Desired front-view positions. Each photo is mounted on the surface of the fir.
  // A frame turns to face the viewer as it comes around the other side.
  const layout = [
    [-1.35, 20.65,-8, '海边看晚霞'],
    [-10.5, 6.25,-10, '阳光下的棕榈树'],
    [-18.5,-12.1,-9, '黄墙边的留影'],
    [ 9.4,  9.2,9, '怀抱蓝色花束'],
    [ -.9, -5.3,6, '咖啡店里的饮品'],
    [ 3, -22.55,-7, '晚餐时光'],
    [17.8, -10.1,10, '窗边的午后']
  ];
  const photos = layout.map(([x,y,tilt,alt],i)=>{
    const btn = document.createElement('button');
    btn.className = 'photo';
    btn.setAttribute('aria-label','查看照片 ' + (i+1) + '，' + alt);
    const frame = document.createElement('span');
    frame.className='print';
    const im = new Image();
    im.src = file(i,true);
    im.alt = alt;
    im.draggable = false;
    const bow = document.createElement('span');
    bow.className = 'bow';
    frame.append(im,bow);
    btn.append(frame);
    $('photos').append(btn);
    btn.addEventListener('click',e => {
      if(e.detail && travelled>5) return;
      showPhoto(i);
    });
    const radius = (35-y)*.445+1.8;
    const a = Math.asin(x/radius);
    return {btn,a,radius,y,tilt};
  });

  function placePhotos(angle) {
    for(const p of photos) {
      const a = p.a+angle;
      const cos = Math.cos(a), front = Math.abs(cos);
      const s = Math.sign(cos);
      const x = p.radius * Math.sin(a) * s;
      const y = p.y + p.radius * (Math.cos(p.a)-front) * Math.sin(pitch);
      const size = .8+.2*front;
      const style = p.btn.style;
      style.transform = 'translate3d('+(axis+x*unit)+'px,'+(center-y*unit)+'px,0) rotate('+p.tilt+'deg) scale('+size+')';
      style.zIndex = String(Math.round(front*100));
      style.opacity = clamp((front-.04)*6,0,1);
      style.pointerEvents = front<.14 ? 'none':'auto';
      p.btn.tabIndex = front<.14 ? -1:0;
    }
  }

  let current=0, swipeStart;
  function showPhoto(index) {
    current = (index + photos.length) % photos.length;
    // Keep the cached thumbnail visible until the full photo has decoded.
    const selected = current;
    original.src=file(selected,true);
    const fullPhoto=new Image();
    fullPhoto.src=file(selected);
    fullPhoto.decode().then(()=>{
      if(viewer.open && current===selected) original.src=fullPhoto.src;
    }).catch(()=>{ /* The preview remains usable on a slow or interrupted connection. */ });
    original.alt=layout[current][3];
    viewer.querySelector('figcaption').textContent=String(current+1).padStart(2,'0')+'  /  '+String(photos.length).padStart(2,'0');
    if(!viewer.open) {
      viewer.showModal();
      $('close').focus({preventScroll:true});
    }
    if(!reduced.matches) original.animate([{opacity:.25,transform:'scale(.95)'},{opacity:1,transform:'scale(1)'}],{duration:260,easing:'ease-out'});
  }
  $('prev').onclick = () => showPhoto(current-1);
  $('next').onclick = () => showPhoto(current+1);
  $('close').onclick = () => viewer.close();
  viewer.addEventListener('click',e => { if(e.target===viewer) viewer.close(); });
  original.addEventListener('pointerdown',e=>{ swipeStart=e.clientX; original.setPointerCapture(e.pointerId); });
  original.addEventListener('pointerup',e=>{
    if(Math.abs(e.clientX-swipeStart)>40) showPhoto(current+(e.clientX<swipeStart?1:-1));
    swipeStart=undefined;
  });

  const room = createRoom($('atmosphere'));
  let snowfall = !reduced.matches;
  let angle=0, speed=0, zoom=1, targetZoom=1, returning=false, spinning=false;
  const spin=$('spin');
  function setSpin(on) {
    if(on===spinning) return;
    spinning=on;
    returning=false;
    speed=0;
    buttonState(spin,on,['自动旋转','暂停旋转']);
    spin.querySelector('span').textContent=spin.title;
    lastAngle=undefined;
  }
  spin.onclick=()=>setSpin(!spinning);
  let travelled=0, lastMove=0, pinch=0;
  const pointers = new Map();
  const distance = () => {
    const [a,b]=pointers.values();
    return Math.hypot(b.x-a.x,b.y-a.y);
  };
  function updateView() {
    const base = Math.min(width/(portrait ? 72 : 83),height/(portrait ? 128 : 100));
    center = height*(portrait ? .565 : .5);
    axis = width*(portrait ? .525 : .5);
    unit = base*zoom;
    scene.style.setProperty('--axis',axis+'px');
    scene.style.setProperty('--center',center+'px');
    scene.style.setProperty('--unit',unit+'px');
    for(const p of photos) p.btn.style.fontSize=(unit*9.45)+'px';
    tree?.resize(width,height,unit,center,ratio,axis);
  }
  function resize() {
    width=scene.clientWidth;
    height=scene.clientHeight;
    portrait=matchMedia('(max-aspect-ratio: 4/5)').matches;
    ratio=Math.min(2,devicePixelRatio,Math.sqrt(3400000/(width*height)));
    room.resize(width,height,portrait);
    updateView();
    placePhotos(angle);
    lastUnit=undefined;
  }
  window.addEventListener('resize',resize);
  resize();

  scene.addEventListener('pointerdown',e=>{
    if(e.button!==0 || e.target.closest('nav, .foot')) return;
    if(!pointers.size) travelled=0;
    lastMove=performance.now();
    returning=false;
    speed=0;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2) { pinch=distance(); travelled=20; }
    e.target.setPointerCapture(e.pointerId);
  });
  scene.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);
    if(!p) return;
    const dx=e.clientX-p.x, dy=e.clientY-p.y, now=performance.now();
    p.x=e.clientX;
    p.y=e.clientY;
    travelled+=Math.hypot(dx,dy);
    if(pointers.size===2){
      const next=distance();
      if(pinch>5) targetZoom=clamp(targetZoom*next/pinch,.76,1.7);
      pinch=next;
    } else if(travelled>4) {
      setSpin(false);
      scene.classList.add('dragging');
      const delta=dx/(unit*29);
      angle=wrap(angle+delta);
      speed=clamp(delta*1000/Math.max(12,now-lastMove),-3,3);
    }
    lastMove=now;
  });
  function release(e) {
    if(!pointers.delete(e.pointerId)) return;
    if(!pointers.size) {
      scene.classList.remove('dragging');
      if(performance.now()-lastMove>80 || reduced.matches) speed=0;
    }
  }
  scene.addEventListener('lostpointercapture',release);
  scene.addEventListener('pointerup',release);
  scene.addEventListener('pointercancel',release);
  scene.addEventListener('wheel',e=>{
    e.preventDefault();
    returning=false;
    targetZoom=clamp(targetZoom*Math.exp(-e.deltaY*.001),.76,1.7);
  },{passive:false});
  function reset() {
    setSpin(false);
    returning=true;
    speed=0;
    targetZoom=1;
    if(reduced.matches) angle=0;
  }
  $('reset').onclick = reset;
  window.addEventListener('keydown', e=>{
    if(viewer.open){
      if(e.key==='ArrowRight') showPhoto(current+1);
      if(e.key==='ArrowLeft') showPhoto(current-1);
    } else if(e.key==='ArrowRight'||e.key==='ArrowLeft') {
      setSpin(false);
      returning=false;
      angle=wrap(angle+(e.key==='ArrowRight'?1:-1)*.2);
    } else if(e.key==='Escape'||e.key==='Home') reset();
  });
  function render(now) {
    requestAnimationFrame(render);
    if(document.hidden || viewer.open) { lastFrame=now; return; }
    // Keep input at the display refresh rate. Slow down idle light and snow updates.
    if(!pointers.size && !speed && !returning && zoom===targetZoom && now-lastFrame<32) return;
    const dt=Math.min(.065,(now-lastFrame)/1000);
    lastFrame=now;
    if(!reduced.matches || snowfall) elapsed+=dt;
    if(!pointers.size) {
      if(spinning) {
        angle=wrap(angle+dt*Math.PI/18);
      } else if(returning) {
        angle*=Math.exp(-dt*9);
        if(Math.abs(angle)<.001) { angle=0; returning=false; }
      } else {
        angle=wrap(angle+speed*dt);
        speed*=Math.exp(-dt*5);
        if(Math.abs(speed)<.002) speed=0;
      }
    }
    if(zoom!==targetZoom) {
      zoom+=(targetZoom-zoom)*(1-Math.exp(-dt*13));
      if(Math.abs(zoom-targetZoom)<.0005||reduced.matches) zoom=targetZoom;
      updateView();
    }
    const changed = angle!==lastAngle || unit!==lastUnit;
    if(changed) {
      const moved=spinning || Math.abs(angle)>.075 || Math.abs(1-zoom)>.025;
      $('hint').hidden=moved;
      $('reset').hidden=!moved;
      placePhotos(angle);
      lastAngle=angle;
      lastUnit=unit;
    }
    const firelight=room.draw(elapsed,snowfall);
    if(changed || !reduced.matches) tree?.draw(elapsed,angle,firelight);
  }
  requestAnimationFrame(render);

  function buttonState(btn,on,labels) {
    btn.setAttribute('aria-pressed',String(on));
    btn.title=labels[Number(on)];
    btn.setAttribute('aria-label',btn.title);
  }
  const snowState=()=>buttonState($('flakes'),snowfall,['开启窗外飘雪','关闭窗外飘雪']);
  snowState();
  $('flakes').onclick=()=>{snowfall=!snowfall; snowState();};
  const full=$('fullscreen');
  full.hidden=!document.fullscreenEnabled;
  full.onclick=async()=>{
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  };
  document.addEventListener('fullscreenchange',()=>buttonState(full,!!document.fullscreenElement,['进入全屏','退出全屏']));

  // Play a quiet music-box arrangement using only Web Audio.
  let audio, timer;
  function musicBox() {
    const ac=new AudioContext();
    const out=ac.createGain();
    out.gain.value=.15;
    out.connect(ac.destination);
    const melody=[76,79,83,81,79,76,74,71,67,71,74,79, 76,79,84,83,79,76, 78,74,71,69,71,74,
                  76,79,83,86,83,79, 81,76,72,76,79,81, 79,76,74,71,69,66, 67,71,74,79,0,0];
    const bass=[48,55,52,50,43,60,50,43];
    let i=0, next=ac.currentTime+.03;
    function note(key,at,volume) {
      for(const [multiple,power] of [[1,1],[2.01,.14],[3.99,.045]]){
        const oscillator=ac.createOscillator(), gain=ac.createGain();
        oscillator.frequency.value=440*2**((key-69)/12)*multiple;
        gain.gain.setValueAtTime(0,at);
        gain.gain.linearRampToValueAtTime(volume*power,at+.012);
        gain.gain.exponentialRampToValueAtTime(.0001,at+2.45/multiple);
        oscillator.connect(gain).connect(out);
        oscillator.start(at);
        oscillator.stop(at+2.5);
      }
    }
    function schedule() {
      if(next<ac.currentTime) next=ac.currentTime+.02;
      while(next<ac.currentTime+.5) {
        if(melody[i]) note(melody[i],next,.48);
        if(i%3===0) note(bass[Math.floor(i/6)]+(i%6?7:0),next,.34);
        i=(i+1)%melody.length;
        next+=.42;
      }
    }
    schedule();
    timer=setInterval(schedule,180);
    return ac;
  }
  $('music').onclick=()=>{
    if(audio) { clearInterval(timer); audio.close(); audio=null; }
    else audio=musicBox();
    buttonState($('music'),!!audio,['播放音乐','暂停音乐']);
  };
})();
