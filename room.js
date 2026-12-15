// Positions refer to the window panes, hearth and candles in each room illustration.
// Draw in the illustration's own coordinates, then scale with the background.
function createRoom(canvas) {
  const ctx = canvas.getContext('2d');
  const wide = {
    width:1672, height:941,
    fire:[260,618,145,148],
    candles:[[68,238],[100,199],[430,234],[456,224],[75,674]],
    panes:[
      [1218,95,1261,80,1261,169,1209,175],
      [1270,77,1364,48,1364,159,1270,168],
      [1390,43,1489,42,1489,146,1390,155],
      [1498,42,1537,42,1550,139,1498,145],
      [1208,187,1261,181,1261,294,1188,297],
      [1270,179,1364,170,1364,288,1270,293],
      [1390,168,1489,156,1489,280,1390,285],
      [1498,155,1552,149,1576,274,1498,279],
      [1187,310,1261,306,1261,436,1183,438],
      [1270,305,1364,301,1364,435,1270,436],
      [1390,298,1489,292,1489,433,1390,435],
      [1498,291,1576,287,1596,431,1498,432],
      [1183,448,1261,447,1261,554,1182,552],
      [1270,447,1364,446,1364,534,1270,523],
      [1390,446,1470,445,1431,475,1425,550,1390,555]
    ],
    snow:[1180,25,420,535]
  };
  const tall = {
    width:941, height:1672,
    fire:[63,1017,141,154],
    candles:[[20,581],[52,557],[236,610],[269,586],[224,1063]],
    panes:[
      [638,488,660,474,660,582,630,584],
      [671,471,747,456,747,576,671,580],
      [772,451,850,450,850,568,772,573],
      [628,596,660,594,660,698,614,700],
      [671,593,747,588,747,694,671,697],
      [772,586,850,580,850,691,772,694],
      [861,580,868,580,880,690,861,691],
      [612,713,660,711,660,829,611,827],
      [671,711,747,708,747,829,671,829],
      [772,706,850,704,850,829,772,829],
      [861,704,883,704,890,828,861,828],
      [611,842,660,842,660,954,611,953],
      [671,842,747,842,747,958,671,956],
      [772,842,850,842,850,961,772,959],
      [861,842,891,842,885,962,861,962]
    ],
    snow:[610,444,285,522]
  };
  let room, windowMask, flakes;
  function resize(width,height,portrait) {
    room = portrait ? tall : wide;
    canvas.width=width;
    canvas.height=height;
    ctx.setTransform(width/room.width,0,0,height/room.height,0,0);
    windowMask = new Path2D();
    for (const points of room.panes) {
      windowMask.moveTo(points[0],points[1]);
      for (let i=2; i<points.length; i+=2) windowMask.lineTo(points[i],points[i+1]);
      windowMask.closePath();
    }
    flakes=Array.from({length:150},()=>({
      x:Math.random(), y:Math.random(), speed:20+Math.random()*42,
      radius:.45+Math.random()**2*2, phase:Math.random()*6.28
    }));
  }

  function drawSnow(time) {
    const [left,top,w,h] = room.snow;
    ctx.save();
    ctx.clip(windowMask);
    ctx.fillStyle='#f4faff';
    for (const flake of flakes) {
      const x=left+(w+flake.x*w+Math.sin(flake.phase+time*.86)*12-time*5%w)%w;
      const y=top+(flake.y*h+time*flake.speed)%h;
      ctx.globalAlpha=.6+.25*Math.cos(time*.93+flake.phase);
      ctx.beginPath();
      ctx.arc(x,y,flake.radius,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
  }

  function halo(x,y,r,alpha) {
    ctx.globalAlpha=alpha;
    const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,'#ffb637');
    gradient.addColorStop(.36,'#ff711875');
    gradient.addColorStop(1,'#ff4a0000');
    ctx.fillStyle=gradient;
    ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function fire(time,brightness) {
    const [x,y,w,h]=room.fire;
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    halo(x,y,w*1.98,brightness*.16);
    halo(x,y+h*1.25,w*1.25,brightness*.072);
    for (const [cx,cy] of room.candles) {
      const pulse = .83+.16*Math.sin(time*5.2+cx)+.09*Math.sin(time*9.7+cy);
      halo(cx+Math.sin(cx+time*4),cy,40,pulse*.36);
    }

    // Tapered highlights, changing independently along the burning logs.
    ctx.translate(x,y);
    ctx.scale(w,h);
    const light=ctx.createLinearGradient(0,0,0,-1);
    light.addColorStop(0,'#ffb11800');
    light.addColorStop(.32,'#ff9d15');
    light.addColorStop(1,'#ff3e0600');
    ctx.fillStyle=light;
    for(let i=0;i<8;i++) {
      const p=time*(4+i*.43)+i*16;
      const base=(i-3.5)*.108;
      const high=(1-Math.abs(base))*(.88+.19*Math.sin(p)+.14*Math.sin(p*1.7));
      const sway=.055*Math.sin(.65*p);
      ctx.globalAlpha=.39+.12*Math.cos(p*.78);
      ctx.beginPath();
      ctx.moveTo(base-.11,0);
      ctx.bezierCurveTo(base-.16,-.43*high,base+sway+.055,-.54*high,base+sway,-high);
      ctx.bezierCurveTo(base+sway+.13,-.56*high,base+.036,-.49*high,base+.1,0);
      ctx.fill();
    }
    for(let i=0;i<23;i++) {
      const t=(time*(.38+.14*Math.cos(i))+i*.618)%1;
      const ex=.41*Math.sin(i*42)+.053*Math.sin(i+time*3.7);
      ctx.globalAlpha=.86*Math.sin(t*Math.PI);
      ctx.fillStyle='#ffad42';
      ctx.fillRect(ex,-.05-t*(.92-.4*Math.abs(ex)),.009,.009+t*.01);
    }
    ctx.restore();
  }

  return {resize, draw(time,snowfall) {
    ctx.clearRect(0,0,room.width,room.height);
    if(snowfall) drawSnow(time);
    const glow=1+.085*Math.sin(time*8)+.064*Math.sin(time*11.6)+.045*Math.cos(time*17);
    fire(time,glow);
    return glow;
  }};
}
