// Tree space is measured in hundredths of the initial landscape viewport height.
// All the maps used by WebGL are drawn locally so file:// works as well as HTTP.
function createTree(canvas) {
  const T = THREE;
  const { sin, cos, PI, max, min } = Math;
  const tau = PI * 2;
  let seed = 122524;
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const range = (a, b) => a + (b-a) * random();
  const pick = values => values[Math.floor(random() * values.length)];
  const xyz = (a, r, y) => new T.Vector3(r * sin(a), y, r * cos(a));
  const radius = y => max(0, (35-y) * .465 + .6);
  const scene = new T.Scene();
  const renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'low-power'});
  T.ColorManagement.enabled = false;
  renderer.outputColorSpace = T.LinearSRGBColorSpace;
  const camera = new T.OrthographicCamera(-50,50,50,-50,1,300);
  const pitch = .105;
  camera.position.set(0, 150*sin(pitch), 150*cos(pitch));
  camera.lookAt(0,0,0);
  const fir = new T.Group();
  scene.add(fir);
  function mesh(geo, mat, parent = fir) {
    const m = new T.Mesh(geo, mat);
    parent.add(m);
    return m;
  }

  function texture(w,h,draw) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'),w,h);
    const tex = new T.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  // Each frond contains a woody stem, pairs of smaller shoots, and tapered needles.
  const frond = texture(512, 512, ctx => {
    function stroke(x,y,X,Y,w,col) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(X,Y);
      ctx.stroke();
    }
    function spray(x,y,angle,len,size) {
      const dx = sin(angle), dy = -cos(angle);
      stroke(x,y,x+dx*len,y+dy*len,5,'#365354');
      for (let k=0; k<85; k++) {
        const u = k/86;
        const l = range(.5,1.22)*size*(1-.28*u);
        const a = angle + (k%2?-1:1)*range(.18,1.32)*(1-u*.4);
        const px = x + dx*len*u, py = y + dy*len*u;
        const b = Math.round(range(70,180)+u*65);
        stroke(px,py,px+l*sin(a),py-l*cos(a),range(2.2,5.6),'rgb('+b+','+b+','+b+')');
      }
    }
    ctx.lineCap = 'round';
    stroke(256,512,254,60,9,'#585343');
    for(let i=0; i<9; i++) {
      const u = i / 9;
      const y = 500 - u * 365;
      for(const s of [-1,1]) {
        const len = (1-.7*u)*range(172,228);
        const a = s * range(.65,1.1);
        spray(256,y+range(-12,12),a,len,range(17,23));
        if (i%2===0) spray(256+sin(a)*len*.62,y-cos(a)*len*.62,a*.35,len*.49,17);
      }
      spray(256,y,range(-.28,.28),100,29);
    }
    spray(256,120,0,91,27);
  });

  // Arrange fronds in radial tiers. Each strip bends independently at its tip.
  function greenery() {
    const pos = [], uv = [], col = [], indices = [];
    function bough(angle, r, y, length, width, slope, curl, bank, value) {
      const start = pos.length/3;
      const dir = xyz(angle,1,0);
      const across = xyz(angle + PI/2,cos(bank),sin(bank));
      const tip = xyz(angle,r,y);
      const cold = random();
      const frosted = random() < .12;
      for(let j=0;j<=4;j++) {
        const t = j*.25;
        const q = 1-t;
        const mid = tip.clone().addScaledVector(dir,-q*length);
        mid.y += q*slope - sin(q * PI) * curl;
        const brightness = (.42 + .91*t) * value;
        const frost = (frosted ? .55 : .24) * t**4;
        for(const side of [-1,1]) {
          const p = mid.clone().addScaledVector(across,side * width*.5);
          pos.push(p.x,p.y,p.z);
          uv.push((side+1)/2,t);
          col.push((.02+cold*.06+frost*.55)*brightness,
                   (.23+cold*.18+frost*.74)*brightness,
                   (.14+cold*.15+frost*.91)*brightness);
        }
        const i = start+j*2;
        if(j) indices.push(i-2,i-1,i, i,i-1,i+1);
      }
    }
    for(let tier=0; tier<18; tier++) {
      const y = -31.3 + 3.7*tier;
      const r = radius(y);
      const n = Math.round(6+r*1.25);
      const offset = random()*tau;
      const scale = min(1,.26+r*.063);
      for(let i=0;i<n;i++) {
        const a = offset + tau*(i+random()*.58)/n;
        const reach = r+range(-1.6,1.2)*scale;
        const h = y + range(-1.2,1.1);
        bough(a,reach,h,8*scale,range(6,10)*scale,range(3.6,7)*scale,range(.5,1.9),range(-.5,.5),range(.78,1.42));
        for(const side of [-1,1]) {
          bough(a+side*2.15*scale/r,reach-.6,h+range(.7,2.7)*scale,6.5*scale,6*scale,range(1,4),range(.3,1.4),side*range(.24,1),range(.59,1.19));
        }
        bough(a+.2/r, reach-1, h+2.3*scale, 4.5*scale, 4*scale, -2.6*scale, 1.3, range(-.9,.9), range(.8,1.45));
        bough(a, reach-1.6, h-1, 6.5*scale, 6*scale, 7*scale, 1, range(-1,1), .68);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
    mesh(geo,new T.MeshBasicMaterial({map:frond,alphaTest:.50,side:T.DoubleSide,vertexColors:true,alphaToCoverage:true}));
    const interior = mesh(new T.ConeGeometry(27.7,63,36),new T.MeshBasicMaterial({color:0x071c21}));
    interior.position.y=.35;
    const trunk = mesh(new T.CylinderGeometry(1.6,2,12,16),new T.MeshBasicMaterial({color:0x291617}));
    trunk.position.y=-29;
  }

  // Layer soft halos and pinpoints on the same positions as the bulbs.
  const lights = [];
  function glow(p, size, color, power = 1, type = 0, pulse = .25) {
    lights.push({p, size, color: new T.Color(color).multiplyScalar(power), type, pulse});
  }
  function lightCloud() {
    const pos=[], sizes=[], rgb=[], style=[];
    for (const {p, size, color, type, pulse} of lights) {
      pos.push(...p.toArray());
      sizes.push(size);
      rgb.push(...color.toArray());
      style.push(type, random()*tau, pulse);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('diameter',new T.Float32BufferAttribute(sizes,1));
    geo.setAttribute('light',new T.Float32BufferAttribute(rgb,3));
    geo.setAttribute('style',new T.Float32BufferAttribute(style,3));
    const material = new T.ShaderMaterial({
      uniforms:{time:{value:0}, unit:{value:1}},
      transparent:true, depthWrite:false, blending:T.CustomBlending,
      blendSrc:T.OneFactor, blendDst:T.OneFactor,
      blendSrcAlpha:T.OneFactor, blendDstAlpha:T.OneMinusSrcAlphaFactor,
      vertexShader: `
        uniform float time, unit;
        attribute float diameter;
        attribute vec3 light, style;
        varying vec3 tint;
        varying float kind;
        void main(){
          float pulse = 1.0 + style.z * sin(time * (1.6 + style.y*.23) + style.y);
          vec3 pos = (modelMatrix * vec4(position,1.)).xyz;
          float facing = smoothstep(-.35,.81,pos.z / max(1.,length(pos.xz)));
          float intensity = .24 + .76*facing;
          if (diameter>12.5 || style.x>.5) intensity = 1.;
          tint = light * pulse * intensity;
          kind = style.x;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_PointSize = diameter * unit * (.83 + pulse*.17);
        }`,
      fragmentShader: `
        varying vec3 tint;
        varying float kind;
        void main(){
          vec2 v = abs(gl_PointCoord - .5)*2.;
          float r = length(v);
          if(r>1.) discard;
          float brightness = pow(1.-r, 3.);
          if(kind>.5) {
            brightness = 1. - smoothstep(.38,1.,r);
            if (kind>1.5) {
              brightness = pow(1. - min(1.,sqrt(v.x*v.y)*4.5), 2.)*(1.-r);
              brightness += pow(1.-r,8.);
            }
          }
          gl_FragColor=vec4(tint * brightness, min(1.,tint.r*brightness));
        }`
    });
    const points = new T.Points(geo,material);
    points.renderOrder = 4;
    fir.add(points);
    return material.uniforms;
  }

  function fairyLights() {
    const wire = new T.LineBasicMaterial({color:0xda9743});
    const bulb = (p, scale) => {
      const c = pick([0xffa139,0xff8827,0xffcf63,0xffb644,0xff8c35]);
      glow(p, 9.4*scale, c, .45);
      glow(p, 3.2*scale, c, .99);
      glow(p, .84*scale, 0xfff5bd, 1.4, 1);
      if(random()<.14) glow(p, 4.5*scale, 0xffedaf, 1.45, 2, .8);
    };
    const turns = 7.2;
    const path = t => {
      const a = t*tau*turns + 1.4;
      const base = 33 - t * 63.4;
      const y = base + 1.15*sin(a*3.2 + .7) + .57*cos(a*5);
      return xyz(a, radius(base)+1.15+.35*cos(a*4),y);
    };
    let prev = path(0);
    const cord=[];
    for(let i=0;i<=1500;i++) {
      const p = path(i/1500);
      cord.push(p);
      if(p.distanceTo(prev)>1.52) {
        bulb(p,range(.68,1.32));
        prev=p;
      }
      if(i%2===0) {
        const q = p.clone().add(xyz(random()*tau,range(.12,1),range(-.94,.94)));
        glow(q,range(.11,.35),0xffd786,1.45,1,.5);
        glow(q,1.35,0xffb13d,.41);
      }
    }
    fir.add(new T.Line(new T.BufferGeometry().setFromPoints(cord),wire));
    for(let i=0;i<440;i++) {
      const y = range(-31,33);
      const p = xyz(random()*tau, radius(y)+range(-1.24,1.65), y);
      bulb(p, range(.37,.94));
    }
    for(let i=0;i<440;i++) {
      const y = range(-31,35);
      const p = xyz(random()*tau, radius(y)+range(1,8), y);
      glow(p,range(.08,.33),0xffdfa0,1.4,1,.75);
      glow(p,1.35,0xffb954,.6,0,.7);
    }
  }

  function ornaments() {
    const balls = [], colors = [];
    for(let row=0;row<12;row++) {
      const y=29.1-5.17*row, r=radius(y);
      const n = Math.floor(1+r*.77);
      for(let i=0;i<n;i++) {
        const a = (i+range(-.27,.27)+row*.46)*tau/n;
        const h = y + range(-2.1,2.1);
        const pos = xyz(a, radius(h)+.54,h);
        const size = range(.64,1.56)*min(1,r/8+.3);
        balls.push({pos, size});
        colors.push(pick([0xdf0d21,0xff2433,0xb90b29,0xfdb549,0xf9ce7a,0xff4953,0xe8d7ad]));
      }
    }
    const shiny = new T.ShaderMaterial({
      vertexShader:`
        varying vec3 N, tint;
        void main(){
          N = normalMatrix * normal;
          tint = instanceColor;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 N, tint;
        float spec(vec3 n, vec3 dir, float sharpness){
          return pow(max(0.,dot(n,normalize(dir))),sharpness);
        }
        void main(){
          vec3 n = normalize(N);
          float rim = pow(1. - abs(n.z),2.5);
          float l = spec(n,vec3(-.45,.6,1.),3.);
          vec3 base = tint * (.24 + .5*l + .33*smoothstep(-.1,.58,n.y) + .3*smoothstep(.4,.96,-n.y));
          base *= 1. - .32*exp(-pow(abs(n.y+.24)*7.,2.));
          base += .25*tint*spec(n,vec3(.35,-.83,.5),14.);
          base += vec3(1.,.78,.47)*(.7*rim + 1.8*spec(n,vec3(.72,.12,.68),155.));
          base += vec3(1.,.95,.85)*(1.65*spec(n,vec3(-.42,.5,.86),92.)+.3*spec(n,vec3(-.42,.5,.86),17.)+.76*spec(n,vec3(-.23,.62,.8),370.));
          gl_FragColor=vec4(base,1.);
        }`
    });
    const spheres = new T.InstancedMesh(new T.SphereGeometry(1,24,16),shiny,balls.length);
    const caps = new T.InstancedMesh(new T.CylinderGeometry(.22,.28,.32,12),new T.MeshBasicMaterial({color:0xf6b858}),balls.length);
    balls.forEach(({pos,size},i) => {
      const transform = new T.Matrix4().makeScale(size,size,size).setPosition(pos);
      spheres.setMatrixAt(i,transform);
      spheres.setColorAt(i,new T.Color(colors[i]));
      transform.elements[13]+=size*1.05;
      caps.setMatrixAt(i,transform);
    });
    fir.add(spheres,caps);
  }

  function star() {
    const vertices=[], colors=[], border=[];
    for(let i=0;i<10;i++) {
      const a=i*PI/5, r=i%2===0 ? 5.55 : 2.53;
      border.push(new T.Vector3(sin(a)*r,cos(a)*r,0));
    }
    for(let i=0;i<10;i++){
      const a=border[i], b=border[(i+1)%10];
      vertices.push(0,0,2, ...b.toArray(), ...a.toArray());
      const sunny = i%2===0;
      colors.push(1,1,.87, 1,sunny ? .97 : .68,sunny ? .54 : .13, 1,sunny ? 1 : .83,sunny ? .85 : .3);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const topper = mesh(geo, new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),scene);
    topper.position.y = 39.55;
    const outline = new T.LineLoop(new T.BufferGeometry().setFromPoints(border),new T.LineBasicMaterial({color:0xfff9c9}));
    topper.add(outline);
    glow(topper.position,36,0xff9835,.65,0,.12);
    glow(topper.position,20,0xffad30,1.35,0,.16);
    glow(topper.position,13,0xffd548,1.6,0,.1);
    glow(topper.position,33,0xffcc75,1.55,2,.22);
    for(let k=0;k<10;k++) glow(xyz(k*.628,1.66,35.8),6,0xffaa36,.48);
    for(let i=0;i<90;i++){
      const point = xyz(random()*tau,range(1,8),39.5+range(-7,7));
      glow(point, range(.06,.31),0xffe59a,1.08,1,.7);
    }
    return topper;
  }

  // Satin ribbon loops are curved strips, with two crossed bands around each parcel.
  function parcels() {
    scene.add(new T.AmbientLight(0xffe8cf,1.06));
    const moon = new T.DirectionalLight(0xfff2ec,2.16);
    moon.position.set(5,8,3);
    const warm = new T.DirectionalLight(0xffc071,2.56);
    warm.position.set(-4,3,2.2);
    scene.add(moon,warm);
    const paper = texture(256,256,ctx=>{
      const light = ctx.createLinearGradient(80,0,105,256);
      light.addColorStop(0,'#fff');
      light.addColorStop(.23,'#fbede6');
      light.addColorStop(.24,'#cfb9b8');
      light.addColorStop(.34,'#fbeedd');
      light.addColorStop(.79,'#e4d9e6');
      light.addColorStop(1,'#afa9c9');
      ctx.fillStyle=light;
      ctx.fillRect(0,0,256,256);
      ctx.strokeStyle='#fff6da';
      ctx.lineWidth=1.5;
      for(let i=0;i<256;i+=32) for(let j=0;j<256;j+=32) {
        const x=i+16,y=j+16;
        ctx.beginPath();
        ctx.moveTo(x-6,y);ctx.lineTo(x+6,y);ctx.moveTo(x,y-6);ctx.lineTo(x,y+6);
        ctx.stroke();
      }
    });
    const shade = texture(128,128,ctx=>{
      const shadow = ctx.createRadialGradient(64,64,5,64,64,64);
      shadow.addColorStop(0,'#120301e0');
      shadow.addColorStop(.58,'#1f050196');
      shadow.addColorStop(1,'#28070200');
      ctx.fillStyle=shadow;
      ctx.fillRect(0,0,128,128);
    });
    const contact = new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false});
    const plane = new T.PlaneGeometry();
    const box = new T.BoxGeometry();
    const satin = new T.MeshPhongMaterial({color:0xf6bb51,specular:0xffefbe,shininess:15,side:T.DoubleSide});
    const crimson = new T.MeshPhongMaterial({color:0xcd1024,specular:0xffb592,shininess:25,side:T.DoubleSide});
    const loop=[];
    for(let k=0;k<=30;k++){
      const t=k*tau/30;
      const x=(1-cos(t))*.13;
      const y=x*.52+.061*sin(t);
      loop.push(x,y,-.059, x,y,.059);
    }
    const indices=[];
    for(let i=0;i<60;i+=2) indices.push(i,i+1,i+2,i+1,i+3,i+2);
    const curve = new T.BufferGeometry();
    curve.setAttribute('position',new T.Float32BufferAttribute(loop,3));
    curve.setIndex(indices);
    curve.computeVertexNormals();
    function gift(x,z,w,h,a,color,tie) {
      const group = new T.Group();
      scene.add(group);
      group.position.set(x,-35.5,z);
      group.rotation.y=a;
      const shadow = mesh(plane,contact,scene);
      shadow.position.set(x,-35.65,z);
      shadow.scale.set(2.12*w,.46*w,1);
      shadow.rotation.x=-.105;
      const wrap = new T.MeshPhongMaterial({color, map: paper, specular:0x99726d, shininess:32});
      function block(width,height,depth,y,material) {
        const piece=mesh(box,material,group);
        piece.scale.set(width,height,depth);
        piece.position.y=y;
      }
      block(w,h,w*.9,h*.5,wrap);
      block(w*1.045,h*.22,w*.94,h*.91,wrap);
      block(w*.135,h*1.03,w*.95,h*.515,tie);
      block(w*1.05,h*1.035,w*.135,h*.517,tie);
      for(let k=0;k<6;k++) {
        const bow=mesh(curve,tie,group);
        bow.rotation.y=k*PI/3+.3;
        bow.scale.setScalar(w);
        bow.position.y=h*1.05;
      }
      const knot = mesh(new T.SphereGeometry(w*.08,12,8),tie,group);
      knot.position.y=h*1.09;
    }
    gift(-22.5,22,7.1,5.7,.4,0xa70c25,satin);
    gift(-16.2,24,5.4,4.2,-.25,0xffdea3,crimson);
    gift(-9.6,29,8.3,3.8,.22,0xb61527,satin);
    gift(20.3,21,8.1,6.5,-.31,0xd31c29,satin);
    gift(26.4,23,4.9,3.9,.5,0xffd897,crimson);
    gift(14.8,25,6.3,4.9,.36,0xffcb77,crimson);
    gift(9.5,30,5.6,3.9,-.28,0x950723,satin);
    return warm;
  }

  greenery();
  ornaments();
  fairyLights();
  const topper = star();
  const hearthLight=parcels();
  const shaders=lightCloud();

  return {
    resize(w,h,unit,center,ratio,axis=w/2) {
      if (renderer.getPixelRatio()!==ratio) renderer.setPixelRatio(ratio);
      if (canvas.width!==Math.floor(w*ratio) || canvas.height!==Math.floor(h*ratio)) renderer.setSize(w,h);
      camera.left=-axis/unit;
      camera.right=(w-axis)/unit;
      camera.top=center/unit;
      camera.bottom=(center-h)/unit;
      camera.updateProjectionMatrix();
      shaders.unit.value=unit*ratio;
    },
    draw(time,angle,firelight=1) {
      hearthLight.intensity=2.56*firelight;
      fir.rotation.y=angle;
      topper.rotation.y=sin(angle)*.42;
      shaders.time.value=time;
      renderer.render(scene,camera);
    }
  };
}
