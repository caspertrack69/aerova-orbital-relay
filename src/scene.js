import * as THREE from 'three';

// All imagery in this scene is produced from geometry, shaders, and canvases.
// Coordinates shared with the simulation: x * 4, y * 2.6, and literal world z.
const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function seeded(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
function hash(x, y) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967295;
}
function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), u), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u), v);
}
function fbm(x, y) { return noise(x, y) * .55 + noise(x * 2.03 + 7, y * 2.03) * .28 + noise(x * 4.07, y * 4.07 + 13) * .17; }
function canvas(w, h) { const el = document.createElement('canvas'); el.width = w; el.height = h; return el; }

function makeEarthTexture() {
  const w = 1536, h = 768, map = canvas(w, h), ctx = map.getContext('2d', { willReadFrequently: true });
  const mask = canvas(w, h), mc = mask.getContext('2d', { willReadFrequently: true });
  const continents = [
    [[-168,70],[-153,71],[-140,69],[-130,71],[-115,70],[-101,75],[-90,72],[-84,66],[-69,61],[-60,54],[-54,51],[-58,47],[-68,45],[-72,40],[-77,35],[-81,26],[-84,30],[-89,29],[-97,25],[-97,20],[-89,16],[-84,14],[-79,9],[-83,8],[-90,15],[-97,16],[-105,23],[-111,29],[-117,32],[-123,42],[-128,50],[-134,57],[-145,60],[-153,58],[-166,60],[-164,65]],
    [[-81,12],[-72,11],[-65,10],[-59,7],[-52,3],[-49,0],[-39,-4],[-35,-8],[-39,-18],[-43,-24],[-50,-29],[-55,-36],[-61,-41],[-67,-55],[-72,-54],[-75,-45],[-74,-29],[-79,-15],[-81,-5],[-78,4]],
    [[-17,34],[-7,36],[2,36],[11,37],[18,33],[25,32],[33,31],[35,23],[43,12],[51,11],[47,3],[41,-3],[39,-13],[34,-25],[28,-31],[20,-35],[16,-28],[12,-18],[10,-5],[8,4],[0,5],[-8,5],[-16,13],[-17,24]],
    [[-10,36],[-9,43],[-2,44],[0,49],[7,54],[10,58],[17,60],[23,70],[30,71],[36,67],[45,69],[57,71],[71,73],[88,75],[105,77],[122,73],[136,70],[150,66],[170,65],[180,68],[180,59],[164,55],[153,48],[144,47],[140,37],[132,35],[125,41],[122,32],[121,23],[114,21],[109,17],[107,10],[103,2],[100,6],[99,17],[94,21],[90,22],[87,20],[83,10],[78,8],[74,18],[69,23],[63,24],[57,26],[53,17],[44,13],[42,20],[37,29],[30,36],[25,40],[23,38],[24,34],[19,40],[16,42],[14,45],[8,44],[3,42],[1,38]],
    [[112,-22],[115,-15],[122,-14],[130,-12],[134,-12],[139,-17],[144,-15],[151,-24],[153,-29],[147,-38],[140,-37],[134,-34],[126,-33],[116,-35],[113,-28]],
    [[-73,60],[-63,60],[-47,62],[-38,67],[-22,70],[-19,77],[-31,83],[-48,84],[-61,81],[-67,75]],
    [[-10,50],[-5,50],[-2,54],[-4,59],[-7,58],[-8,54]],
    [[-25,63],[-13,64],[-16,67],[-23,66]],
    [[47,-13],[51,-16],[49,-24],[45,-25],[44,-20]],
    [[130,31],[135,34],[140,39],[144,43],[145,38],[141,35],[136,32]],
    [[95,5],[101,2],[105,-5],[102,-6],[98,-1]],
    [[108,-6],[115,-7],[120,-8],[124,-8],[124,-10],[113,-9]],
    [[109,7],[117,7],[120,1],[116,-4],[110,-1]],
    [[130,-3],[140,-2],[150,-7],[145,-10],[137,-8]],
    [[166,-35],[175,-39],[179,-43],[173,-47],[167,-45],[172,-40]],
    [[-180,-72],[-155,-76],[-135,-74],[-110,-75],[-85,-72],[-60,-64],[-55,-68],[-65,-76],[-25,-80],[15,-71],[45,-67],[80,-67],[110,-65],[140,-69],[165,-73],[180,-72],[180,-90],[-180,-90]],
  ];
  mc.fillStyle = '#fff';
  for (const polygon of continents) {
    mc.beginPath(); polygon.forEach(([lon,lat], i) => { const x = (lon + 180) / 360 * w, y = (90 - lat) / 180 * h; i ? mc.lineTo(x,y) : mc.moveTo(x,y); }); mc.closePath(); mc.fill();
  }
  const land = mc.getImageData(0,0,w,h).data, out = ctx.createImageData(w,h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y*w+x)*4, lat = 90-y/h*180, lon = x/w*360-180;
    const broad = fbm(x/54,y/54), fine = noise(x/6,y/6), ocean = fbm(x/110,y/80);
    let r, g, b;
    if (land[i+3] > 125) {
      const arid = smooth(8, 22, Math.abs(lat)) * (1-smooth(35,48,Math.abs(lat)));
      const sahara = lon > -17 && lon < 55 && lat > 12 && lat < 33 ? .85 : 0;
      const desert = Math.max(sahara, arid * .55 + broad * .23);
      const mountain = Math.pow(Math.max(0,broad-.58)*2.4, 1.2);
      r = lerp(39,152,desert) + fine*15 + mountain*56;
      g = lerp(76,136,desert) + fine*19 + mountain*40;
      b = lerp(58,104,desert) + fine*10 + mountain*31;
      const snow = Math.max(smooth(60,76,Math.abs(lat)), mountain * smooth(28,47,Math.abs(lat))*.55);
      r=lerp(r,221,snow); g=lerp(g,232,snow); b=lerp(b,229,snow);
    } else {
      r = 7 + ocean*12; g = 35+ocean*24; b = 67+ocean*37;
      const coast = land[(y*w+Math.max(0,x-2))*4+3] || land[(y*w+Math.min(w-1,x+2))*4+3] || land[(Math.max(0,y-2)*w+x)*4+3] || land[(Math.min(h-1,y+2)*w+x)*4+3];
      if (coast) { r+=13; g+=38; b+=26; }
      const ice = smooth(78,88,Math.abs(lat)); r=lerp(r,219,ice);g=lerp(g,233,ice);b=lerp(b,232,ice);
    }
    out.data[i]=r;out.data[i+1]=g;out.data[i+2]=b;out.data[i+3]=255;
  }
  ctx.putImageData(out,0,0);
  const texture = new THREE.CanvasTexture(map); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}

function makeCloudTexture() {
  const w=1024,h=512,c=canvas(w,h),cx=c.getContext('2d'),im=cx.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
    const lat=y/h*Math.PI, warp=Math.sin(y/36)*12;
    const n=fbm((x+warp)/42,y/23), detail=noise(x/11,y/8), band=Math.sin(y/17+x/81)*.075;
    const a=clamp((n+band-.48)*4.1,0,1)*(.55+detail*.45)*Math.sin(lat);
    const i=(y*w+x)*4; im.data[i]=238;im.data[i+1]=245;im.data[i+2]=250;im.data[i+3]=a*210;
  }
  cx.putImageData(im,0,0); const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}

function makeMoonTexture() {
  const w=1024,h=512,c=canvas(w,h),cx=c.getContext('2d'),im=cx.createImageData(w,h),rnd=seeded(719);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
    const n=fbm(x/55,y/55), fine=noise(x/3,y/3), maria=smooth(.42,.65,fbm(x/140+17,y/90));
    const g=132+n*48+fine*15-maria*45,i=(y*w+x)*4;
    im.data[i]=g;im.data[i+1]=g*.99;im.data[i+2]=g*.96;im.data[i+3]=255;
  }
  cx.putImageData(im,0,0);
  for(let i=0;i<265;i++) {
    const x=rnd()*w,y=rnd()*h,r=2+Math.pow(rnd(),3)*42;
    cx.save();cx.translate(x,y);cx.scale(1,Math.max(.38,Math.sin(y/h*Math.PI)));
    let g=cx.createRadialGradient(-r*.26,-r*.23,r*.03,0,0,r);g.addColorStop(0,'rgba(48,49,53,.65)');g.addColorStop(.66,'rgba(70,72,76,.32)');g.addColorStop(.84,'rgba(231,230,215,.42)');g.addColorStop(1,'rgba(120,121,123,0)');cx.fillStyle=g;cx.beginPath();cx.arc(0,0,r,0,TAU);cx.fill();
    cx.strokeStyle='rgba(228,229,220,.25)';cx.lineWidth=Math.max(.6,r*.05);cx.beginPath();cx.arc(0,0,r*.82,Math.PI*.92,Math.PI*1.93);cx.stroke();cx.restore();
  }
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}

const atmosphereVertex = `varying vec3 vN; varying vec3 vP; void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vP=wp.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*wp; }`;
const atmosphereFragment = `uniform vec3 tint; uniform float opacity; varying vec3 vN; varying vec3 vP; void main(){vec3 viewDir=normalize(cameraPosition-vP);float rim=pow(1.0-abs(dot(normalize(vN),viewDir)),3.5);float sun=.25+.75*max(0.0,dot(normalize(vN),normalize(vec3(-.5,.7,.6))));gl_FragColor=vec4(tint,rim*sun*opacity);}`;

export class SpaceScene {
  constructor(canvasElement, {onContextLost=()=>{},onContextRestored=()=>{}}={}) {
    this.canvas=canvasElement;
    this.renderer=new THREE.WebGLRenderer({canvas:canvasElement,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color('#050914');
    this.camera=new THREE.PerspectiveCamera(47,1,.08,380);
    this.camera.position.set(0,1,16);this.lookAt=new THREE.Vector3(0,0,0);this.camera.lookAt(this.lookAt);
    this.quality='balanced';this.resources=new Set();this.textures=new Set();this.entityViews=new Map();this.entityPool={gate:[],rock:[],fuel:[]};
    this.time=0;this.lastMode='menu';this.lastElapsed=0;this.frameDt=0;this.earthAlpha=1;this.groundAlpha=0;this.flights=0;this.initialized=false;
    this.tmp=new THREE.Vector3();this.targetCamera=new THREE.Vector3();this.targetLook=new THREE.Vector3();this.targetQuat=new THREE.Quaternion();this.targetEuler=new THREE.Euler();
    this.onLost=e=>{e.preventDefault();onContextLost(e);};this.onRestored=e=>onContextRestored(e);
    canvasElement.addEventListener('webglcontextlost',this.onLost);canvasElement.addEventListener('webglcontextrestored',this.onRestored);
    this.scene.add(new THREE.AmbientLight('#9bb9d3',.32));
    this.scene.add(new THREE.HemisphereLight('#c3e1ff','#151727',1.0));
    const sun=new THREE.DirectionalLight('#fff0dc',3.8);sun.position.set(-12,18,12);this.scene.add(sun);
    const fill=new THREE.DirectionalLight('#6ba9d9',1.6);fill.position.set(10,-5,7);this.scene.add(fill);
    this._makeStars();this._makePlanets();this._makeCraft();this._makeLaunchpad();this._makeEntityAssets();this._makeParticles();this._makeSpeedLines();this.resize();
  }

  _geo(g){this.resources.add(g);return g;}
  _mat(m){this.resources.add(m);return m;}
  _tex(t){this.textures.add(t);return t;}
  _mesh(g,m,parent){const mesh=new THREE.Mesh(this._geo(g),m);if(parent)parent.add(mesh);return mesh;}
  _standard(color,extras={}){return this._mat(new THREE.MeshStandardMaterial({color,roughness:.62,metalness:.1,...extras}));}

  _makeStars(){
    const rnd=seeded(614),n=1250,pos=new Float32Array(n*3),col=new Float32Array(n*3),size=new Float32Array(n);
    for(let i=0;i<n;i++){const theta=rnd()*TAU,z=rnd()*2-1,r=135+rnd()*70,s=Math.sqrt(1-z*z);pos[i*3]=Math.cos(theta)*s*r;pos[i*3+1]=z*r;pos[i*3+2]=Math.sin(theta)*s*r;const b=.17+Math.pow(rnd(),3)*.7;col[i*3]=b*(.8+rnd()*.2);col[i*3+1]=b*(.86+rnd()*.14);col[i*3+2]=b;size[i]=.75+rnd()*1.5;}
    const geo=this._geo(new THREE.BufferGeometry());geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.setAttribute('size',new THREE.BufferAttribute(size,1));
    this.starMaterial=this._mat(new THREE.ShaderMaterial({uniforms:{opacity:{value:.9},pixelRatio:{value:1}},vertexShader:`attribute float size; varying vec3 vColor; uniform float pixelRatio; void main(){vColor=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_PointSize=size*pixelRatio;}`,fragmentShader:`varying vec3 vColor;uniform float opacity;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.08,d);gl_FragColor=vec4(vColor,a*opacity);}`,transparent:true,depthWrite:false,vertexColors:true}));
    this.stars=new THREE.Points(geo,this.starMaterial);this.scene.add(this.stars);
  }

  _makePlanets(){
    const geo=this._geo(new THREE.SphereGeometry(1,72,48));
    this.earthMaterial=this._standard('#ffffff',{map:this._tex(makeEarthTexture()),roughness:.86,metalness:.05,transparent:true});
    this.earth=new THREE.Mesh(geo,this.earthMaterial);this.earth.rotation.set(.13,-1.24,-.15);this.earth.position.set(10,-1.8,-29);this.earth.scale.setScalar(15.8);this.scene.add(this.earth);
    this.cloudMaterial=this._standard('#ffffff',{map:this._tex(makeCloudTexture()),transparent:true,opacity:.76,depthWrite:false,roughness:1,metalness:0});
    this.clouds=new THREE.Mesh(geo,this.cloudMaterial);this.clouds.scale.setScalar(1.009);this.clouds.rotation.y=.15;this.earth.add(this.clouds);
    this.atmosphereMaterial=this._mat(new THREE.ShaderMaterial({uniforms:{tint:{value:new THREE.Color('#409cf7')},opacity:{value:1.35}},vertexShader:atmosphereVertex,fragmentShader:atmosphereFragment,transparent:true,blending:THREE.AdditiveBlending,side:THREE.BackSide,depthWrite:false}));
    this.atmosphere=new THREE.Mesh(geo,this.atmosphereMaterial);this.atmosphere.scale.setScalar(1.028);this.earth.add(this.atmosphere);
    this.outerAtmosphereMaterial=this._mat(new THREE.ShaderMaterial({uniforms:{tint:{value:new THREE.Color('#377cc2')},opacity:{value:.28}},vertexShader:atmosphereVertex,fragmentShader:atmosphereFragment,transparent:true,blending:THREE.AdditiveBlending,side:THREE.BackSide,depthWrite:false}));
    this.outerAtmosphere=new THREE.Mesh(geo,this.outerAtmosphereMaterial);this.outerAtmosphere.scale.setScalar(1.09);this.earth.add(this.outerAtmosphere);
    const moonMap=this._tex(makeMoonTexture());this.moonMaterial=this._standard('#d5d6d4',{map:moonMap,bumpMap:moonMap,bumpScale:.07,roughness:1,metalness:0});
    this.moon=new THREE.Mesh(geo,this.moonMaterial);this.moon.position.set(-27,12,-110);this.moon.scale.setScalar(2.5);this.moon.rotation.set(.15,2.3,.1);this.scene.add(this.moon);
  }

  _makeCraft(){
    this.craft=new THREE.Group();this.craft.position.set(3.1,-.1,2);this.scene.add(this.craft);
    this.orbiter=new THREE.Group();this.craft.add(this.orbiter);
    const ivory=this._standard('#e4e8e5',{roughness:.45,metalness:.22});const black=this._standard('#182431',{roughness:.7,metalness:.35});
    const trim=this._standard('#707d83',{roughness:.46,metalness:.6});const glass=this._standard('#112738',{roughness:.12,metalness:.75,emissive:'#163947',emissiveIntensity:.3});
    const points=[new THREE.Vector2(.035,-3.03),new THREE.Vector2(.18,-2.88),new THREE.Vector2(.36,-2.5),new THREE.Vector2(.49,-1.95),new THREE.Vector2(.57,-1.2),new THREE.Vector2(.59,.75),new THREE.Vector2(.51,1.5),new THREE.Vector2(.43,1.8)];
    const bodyGeo=new THREE.LatheGeometry(points,24);bodyGeo.rotateX(Math.PI/2);bodyGeo.scale(1,.84,1);
    this.body=this._mesh(bodyGeo,ivory,this.orbiter);
    const belly=this._mesh(new THREE.SphereGeometry(1,24,14),black,this.orbiter);belly.scale.set(.55,.18,2.04);belly.position.set(0,-.26,-.3);
    const nose=this._mesh(new THREE.SphereGeometry(1,20,12),black,this.orbiter);nose.scale.set(.19,.135,.26);nose.position.set(0,-.015,-2.86);
    const wings=new THREE.Shape();wings.moveTo(.44,-1.25);wings.lineTo(.84,-.28);wings.lineTo(2.67,1.37);wings.lineTo(2.56,1.66);wings.lineTo(.45,1.45);wings.closePath();
    const wingGeo=new THREE.ExtrudeGeometry(wings,{depth:.095,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.025,bevelThickness:.025});wingGeo.rotateX(Math.PI/2);
    const right=this._mesh(wingGeo,ivory,this.orbiter);right.position.y=-.11;const left=new THREE.Mesh(wingGeo,ivory);left.scale.x=-1;left.position.y=-.11;this.orbiter.add(left);
    const stripe=new THREE.Shape();stripe.moveTo(.45,-1.28);stripe.lineTo(.55,-1.17);stripe.lineTo(2.68,1.36);stripe.lineTo(2.56,1.43);stripe.lineTo(.74,-.25);stripe.closePath();
    const stripeGeo=new THREE.ShapeGeometry(stripe);stripeGeo.rotateX(Math.PI/2);const rs=this._mesh(stripeGeo,black,this.orbiter);rs.position.y=-.073;const ls=new THREE.Mesh(stripeGeo,black);ls.scale.x=-1;ls.position.y=-.073;this.orbiter.add(ls);
    for(const side of [-1,1]){
      const tip=this._mesh(new THREE.BoxGeometry(.12,.08,.6),trim,this.orbiter);tip.position.set(side*2.40,-.1,1.3);tip.rotation.y=side*.1;
      const elev=this._mesh(new THREE.BoxGeometry(1.3,.022,.065),black,this.orbiter);elev.position.set(side*1.52,-.07,1.4);elev.rotation.y=side*-.03;
      const p=[side*.045,.495,-1.9,side*.29,.385,-2.23,side*.43,.38,-1.82,side*.075,.507,-1.51];
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(side===1?[0,1,2,0,2,3]:[0,2,1,0,3,2]);g.computeVertexNormals();const window=this._mesh(g,glass,this.orbiter);window.material.side=THREE.DoubleSide;
      const windowSide=this._mesh(new THREE.BoxGeometry(.018,.16,.46),glass,this.orbiter);windowSide.position.set(side*.455,.21,-1.7);windowSide.rotation.z=side*-.35;
    }
    const finShape=new THREE.Shape();finShape.moveTo(.33,.28);finShape.lineTo(1.55,1.8);finShape.lineTo(1.8,1.76);finShape.lineTo(1.6,.27);finShape.closePath();
    // Shape x is longitudinal z and shape y is height.
    const finGeo=new THREE.ExtrudeGeometry(finShape,{depth:.085,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:1,steps:1});finGeo.rotateY(-Math.PI/2);finGeo.translate(.04,0,0);this._mesh(finGeo,ivory,this.orbiter);
    const finCap=this._mesh(new THREE.BoxGeometry(.1,.13,.4),black,this.orbiter);finCap.position.set(0,1.68,1.49);finCap.rotation.x=.12;
    const hatch=this._mesh(new THREE.BoxGeometry(.67,.025,1.52),trim,this.orbiter);hatch.position.set(0,.493,-.33);
    const hatchTop=this._mesh(new THREE.BoxGeometry(.62,.027,1.46),ivory,this.orbiter);hatchTop.position.set(0,.51,-.33);
    const linePositions=[];for(let z=-1.0;z<=.6;z+=.32)linePositions.push(-.3,.53,z,.3,.53,z);linePositions.push(0,.533,-1.04,0,.533,.36);
    const lineGeo=this._geo(new THREE.BufferGeometry());lineGeo.setAttribute('position',new THREE.Float32BufferAttribute(linePositions,3));this.orbiter.add(new THREE.LineSegments(lineGeo,this._mat(new THREE.LineBasicMaterial({color:'#66757c',transparent:true,opacity:.48}))));
    const label=canvas(512,128),lc=label.getContext('2d');lc.fillStyle='#e4e8e5';lc.fillRect(0,0,512,128);lc.fillStyle='#253645';lc.font='bold 48px Arial';lc.fillText('AEROVA',18,61);lc.font='20px monospace';lc.fillStyle='#5a6a72';lc.fillText('ORBITAL RELAY   /   01',20,97);
    const labelTexture=this._tex(new THREE.CanvasTexture(label));labelTexture.colorSpace=THREE.SRGBColorSpace;
    const decalMat=this._standard('#fff',{map:labelTexture,polygonOffset:true,polygonOffsetFactor:-1,roughness:.8});const decal=this._mesh(new THREE.PlaneGeometry(1.06,.265),decalMat,this.orbiter);decal.rotation.x=-Math.PI/2;decal.rotation.z=Math.PI/2;decal.position.set(.012,.53,-.25);
    this.nozzles=[];this.plumes=[];this.glows=[];
    this.plumeMaterial=this._mat(new THREE.ShaderMaterial({uniforms:{time:{value:0},power:{value:1},launch:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,fragmentShader:`varying vec2 vUv;uniform float time;uniform float power;uniform float launch;void main(){float axial=1.0-vUv.y;float rings=.75+.25*sin(vUv.y*62.0-time*33.0);float flicker=.84+.16*sin(time*43.0+vUv.y*29.0+vUv.x*19.0);vec3 cold=mix(vec3(.11,.49,1.0),vec3(.55,.91,1.0),pow(axial,4.0));vec3 hot=mix(vec3(1.0,.24,.025),vec3(1.0,.86,.5),axial);vec3 color=mix(cold,hot,launch);float alpha=pow(axial,.7)*rings*flicker*.82*power;gl_FragColor=vec4(color,alpha);}`}));
    const glowCanvas=canvas(64,64),gc=glowCanvas.getContext('2d'),grad=gc.createRadialGradient(32,32,0,32,32,32);grad.addColorStop(0,'rgba(232,251,255,1)');grad.addColorStop(.2,'rgba(102,204,255,.85)');grad.addColorStop(.48,'rgba(55,154,250,.3)');grad.addColorStop(1,'rgba(10,80,220,0)');gc.fillStyle=grad;gc.fillRect(0,0,64,64);this.glowTexture=this._tex(new THREE.CanvasTexture(glowCanvas));
    const nozzleGeo=this._geo(new THREE.CylinderGeometry(.21,.32,.4,16,1,true));nozzleGeo.rotateX(Math.PI/2);
    const flameGeo=this._geo(new THREE.ConeGeometry(.23,2.4,20,1,true));flameGeo.rotateX(Math.PI/2);flameGeo.translate(0,0,1.2);
    for(const [x,y]of [[-.31,-.18],[.31,-.18],[0,.21]]){
      const nozzle=new THREE.Mesh(nozzleGeo,black);nozzle.position.set(x,y,1.99);this.orbiter.add(nozzle);this.nozzles.push(nozzle);
      const ring=this._mesh(new THREE.TorusGeometry(.224,.035,6,20),trim,this.orbiter);ring.position.set(x,y,2.19);
      const plume=new THREE.Mesh(flameGeo,this.plumeMaterial);plume.position.set(x,y,2.19);this.orbiter.add(plume);this.plumes.push(plume);
      const glow=new THREE.Sprite(this._mat(new THREE.SpriteMaterial({map:this.glowTexture,color:'#83dfff',transparent:true,opacity:.7,blending:THREE.AdditiveBlending,depthWrite:false})));glow.position.set(x,y,2.24);glow.scale.set(.92,.92,1);this.orbiter.add(glow);this.glows.push(glow);
    }
    this.damageShell=this._mesh(new THREE.SphereGeometry(1,24,16),this._mat(new THREE.MeshBasicMaterial({color:'#78d8ff',wireframe:true,transparent:true,opacity:0,depthWrite:false})),this.orbiter);this.damageShell.scale.set(2.85,1.35,3.2);this.damageShell.visible=false;
    this.launchStack=new THREE.Group();this.craft.add(this.launchStack);
    const orange=this._standard('#d47d40',{roughness:.94,metalness:0});
    const tankGeo=new THREE.CapsuleGeometry(.69,3.85,7,24);tankGeo.rotateX(Math.PI/2);this.externalTank=this._mesh(tankGeo,orange,this.launchStack);this.externalTank.position.set(0,-.88,.1);
    this.boosters=[];
    for(const sign of [-1,1]){
      const booster=new THREE.Group();booster.position.set(sign*1.19,-.81,.28);this.launchStack.add(booster);this.boosters.push(booster);
      const body=this._mesh(new THREE.CylinderGeometry(.26,.28,4.55,16),ivory,booster);body.rotation.x=Math.PI/2;
      const cone=this._mesh(new THREE.ConeGeometry(.265,.75,16),ivory,booster);cone.rotation.x=-Math.PI/2;cone.position.z=-2.62;
      for(const z of [-1.55,-.45,.65,1.68]){const band=this._mesh(new THREE.TorusGeometry(.275,.025,5,16),black,booster);band.position.z=z;}
      const motor=new THREE.Mesh(nozzleGeo,black);motor.scale.set(1.32,1.32,1.3);motor.position.z=2.4;booster.add(motor);
      const flame=new THREE.Mesh(flameGeo,this.plumeMaterial);flame.scale.set(1.5,1.5,2.0);flame.position.z=2.6;booster.add(flame);
    }
    this.launchStack.visible=false;
  }

  _makeLaunchpad(){
    this.ground=new THREE.Group();this.scene.add(this.ground);this.ground.position.y=-4.5;this.groundMaterials=[];
    const mat=(color,options={})=>{const m=this._standard(color,{transparent:true,...options});this.groundMaterials.push(m);return m;};
    const concrete=mat('#637581',{roughness:1}),metal=mat('#6b7c86',{roughness:.73,metalness:.5}),dark=mat('#263946',{roughness:1}),warm=mat('#dba262',{roughness:.9});
    const surface=this._mesh(new THREE.CylinderGeometry(36,40,.8,48),dark,this.ground);surface.position.y=-.65;
    const apron=this._mesh(new THREE.CylinderGeometry(8.4,8.7,.36,40),concrete,this.ground);apron.position.y=-.12;
    const platform=this._mesh(new THREE.BoxGeometry(5.4,.75,5.2),metal,this.ground);platform.position.y=.25;
    const trench=this._mesh(new THREE.BoxGeometry(1.9,.08,7),dark,this.ground);trench.position.set(0,.66,1.5);
    const tower=new THREE.Group();tower.position.set(-3.9,0,-.8);this.ground.add(tower);
    const beamGeo=this._geo(new THREE.BoxGeometry(.16,1,.16));
    const beam=(a,b)=>{const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),mid=start.clone().add(end).multiplyScalar(.5),v=end.clone().sub(start);const m=new THREE.Mesh(beamGeo,metal);m.position.copy(mid);m.scale.y=v.length();m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());tower.add(m);};
    for(const x of [-.6,.6])for(const z of [-.6,.6])beam([x,0,z],[x,9,z]);
    for(let y=0;y<=9;y+=1.5){beam([-.6,y,-.6],[.6,y,-.6]);beam([-.6,y,.6],[.6,y,.6]);beam([-.6,y,-.6],[-.6,y,.6]);beam([.6,y,-.6],[.6,y,.6]);if(y<9){beam([-.6,y,.6],[.6,y+1.5,.6]);beam([.6,y,-.6],[-.6,y+1.5,-.6]);}}
    for(const y of [3.5,6.2]){const gantry=this._mesh(new THREE.BoxGeometry(2.6,.22,.65),metal,tower);gantry.position.set(1.3,y,0);}
    const cap=this._mesh(new THREE.BoxGeometry(1.8,.65,1.8),warm,tower);cap.position.y=9.15;
    const rnd=seeded(535);for(let i=0;i<10;i++){const b=this._mesh(new THREE.BoxGeometry(2+rnd()*4,1+rnd()*1.5,2+rnd()*3),i%2?concrete:metal,this.ground);const angle=rnd()*TAU,dist=12+rnd()*18;b.position.set(Math.cos(angle)*dist,.4,Math.sin(angle)*dist);b.rotation.y=rnd()*Math.PI;}
    const lineGeo=this._geo(new THREE.RingGeometry(6.4,6.47,64));lineGeo.rotateX(-Math.PI/2);const padRing=new THREE.Mesh(lineGeo,warm);padRing.position.y=.08;this.ground.add(padRing);
    // Truss pieces are merged into a single draw call per material on construction.
    this._mergeStaticGround();
    this.ground.visible=false;
  }

  _mergeStaticGround(){
    this.ground.updateMatrixWorld(true);
    const inverse=new THREE.Matrix4().copy(this.ground.matrixWorld).invert(),batches=new Map();
    this.ground.traverse(obj=>{if(!obj.isMesh)return;const key=obj.material;if(!batches.has(key))batches.set(key,[]);batches.get(key).push(obj);});
    for(const [material,meshes] of batches){
      const positions=[],normals=[];
      for(const mesh of meshes){const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();const m=new THREE.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld);g.applyMatrix4(m);positions.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);g.dispose();}
      const g=this._geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));for(const mesh of meshes)mesh.removeFromParent();const merged=new THREE.Mesh(g,material);this.ground.add(merged);
    }
  }

  _makeEntityAssets(){
    this.entityRoot=new THREE.Group();this.scene.add(this.entityRoot);
    this.gateGeo=this._geo(new THREE.TorusGeometry(1.05,.052,8,52));this.gateTrimGeo=this._geo(new THREE.TorusGeometry(1.19,.018,5,32,Math.PI*.34));
    this.gateMat=this._standard('#a5f2ff',{emissive:'#45bfd7',emissiveIntensity:1.8,metalness:.1,roughness:.4});this.gateTrimMat=this._mat(new THREE.MeshBasicMaterial({color:'#77d9e9',transparent:true,opacity:.65}));
    this.rockMat=this._standard('#73818b',{roughness:1,metalness:.05});this.rockGeos=[];
    for(let n=0;n<4;n++){const g=new THREE.IcosahedronGeometry(.6,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=.82+noise(x*9+n*11,y*9+z*3)*.18;p.setXYZ(i,x*r,y*r,z*r);}g.computeVertexNormals();this.rockGeos.push(this._geo(g));}
    this.warnGeo=this._geo(new THREE.TorusGeometry(.76,.012,4,24,Math.PI*.4));this.warnMat=this._mat(new THREE.MeshBasicMaterial({color:'#f2a66f',transparent:true,opacity:.6}));
    this.fuelGeo=this._geo(new THREE.OctahedronGeometry(.33,0));this.fuelRingGeo=this._geo(new THREE.TorusGeometry(.47,.018,4,24));this.fuelMat=this._standard('#c7f7ff',{emissive:'#4cd4e4',emissiveIntensity:1.9,metalness:.25,roughness:.3});this.fuelRingMat=this._mat(new THREE.MeshBasicMaterial({color:'#62ddef',transparent:true,opacity:.8}));
  }

  _entity(kind,id){
    const group=this.entityPool[kind]?.pop() || new THREE.Group();
    if(!group.children.length){
      if(kind==='gate'){
        group.add(new THREE.Mesh(this.gateGeo,this.gateMat));for(let i=0;i<3;i++){const arc=new THREE.Mesh(this.gateTrimGeo,this.gateTrimMat);arc.rotation.z=i*TAU/3;group.add(arc);}
      }else if(kind==='rock'){
        const mesh=new THREE.Mesh(this.rockGeos[Math.abs(Number(id)||0)%4],this.rockMat);group.add(mesh);const warnings=new THREE.Group();for(let i=0;i<3;i++){const arc=new THREE.Mesh(this.warnGeo,this.warnMat);arc.rotation.z=i*TAU/3;warnings.add(arc);}group.add(warnings);
      }else{
        group.add(new THREE.Mesh(this.fuelGeo,this.fuelMat));const ring=new THREE.Mesh(this.fuelRingGeo,this.fuelRingMat);ring.rotation.x=.45;group.add(ring);
      }
    }
    group.userData.kind=kind;group.visible=true;this.entityRoot.add(group);return group;
  }

  _makeParticles(){
    this.particleCount=160;this.particleState=Array.from({length:this.particleCount},()=>({life:0,max:1,vx:0,vy:0,vz:0}));this.particlePositions=new Float32Array(this.particleCount*3);this.particleColors=new Float32Array(this.particleCount*3);
    for(let i=0;i<this.particleCount;i++)this.particlePositions[i*3+2]=500;
    const g=this._geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.BufferAttribute(this.particlePositions,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('color',new THREE.BufferAttribute(this.particleColors,3).setUsage(THREE.DynamicDrawUsage));
    this.particleMat=this._mat(new THREE.PointsMaterial({size:.15,map:this.glowTexture,vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,sizeAttenuation:true}));this.particles=new THREE.Points(g,this.particleMat);this.particles.frustumCulled=false;this.scene.add(this.particles);
  }

  _makeSpeedLines(){
    const rnd=seeded(334),n=30,p=new Float32Array(n*6);this.speedLineSeeds=[];
    for(let i=0;i<n;i++){const side=rnd()>.5?1:-1;this.speedLineSeeds.push({x:side*(5+rnd()*12),y:(rnd()-.5)*18,z:rnd()*65});}
    const g=this._geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.BufferAttribute(p,3).setUsage(THREE.DynamicDrawUsage));this.speedMat=this._mat(new THREE.LineBasicMaterial({color:'#7eb4cc',transparent:true,opacity:0,depthWrite:false}));this.speedLines=new THREE.LineSegments(g,this.speedMat);this.speedLines.frustumCulled=false;this.scene.add(this.speedLines);
  }

  resize(){
    const rect=this.canvas.getBoundingClientRect();const w=Math.max(1,Math.round(rect.width||window.innerWidth)),h=Math.max(1,Math.round(rect.height||window.innerHeight));this.width=w;this.height=h;
    const mobile=w<768;this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,this.quality==='low'?1:mobile?1.25:1.5));this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.fov=mobile?55:47;this.camera.updateProjectionMatrix();if(this.starMaterial)this.starMaterial.uniforms.pixelRatio.value=this.renderer.getPixelRatio();
  }

  setQuality(value){this.quality=value==='low'?'low':'balanced';this.resize();this.outerAtmosphere.visible=this.quality!=='low';this.clouds.visible=true;this.stars.geometry.setDrawRange(0,this.quality==='low'?700:1250);}

  burst(kind,x=0,y=0){
    const color=new THREE.Color(kind==='damage'||kind==='hit'?'#f67f68':kind==='fuel'?'#71e5ef':'#c5f59f'),count=this.quality==='low'?9:20;
    let made=0;for(let i=0;i<this.particleCount&&made<count;i++){const p=this.particleState[i];if(p.life>0)continue;const angle=Math.random()*TAU,speed=1+Math.random()*3;p.life=p.max=.35+Math.random()*.35;p.vx=Math.cos(angle)*speed;p.vy=Math.sin(angle)*speed;p.vz=(Math.random()-.2)*4;this.particlePositions[i*3]=x*4;this.particlePositions[i*3+1]=y*2.6;this.particlePositions[i*3+2]=.1;this.particleColors[i*3]=color.r;this.particleColors[i*3+1]=color.g;this.particleColors[i*3+2]=color.b;p.r=color.r;p.g=color.g;p.b=color.b;made++;}
  }

  update(state,dt=0,entities=[]){
    dt=clamp(Number.isFinite(dt)?dt:0,0,.1);this.frameDt=dt;
    const time=Number.isFinite(state.visualTime)?state.visualTime:this.time+dt;this.time=time;
    const elapsed=clamp(state.elapsed||0,0,75),menu=state.mode==='menu'||state.mode==='boot',launch=!menu&&elapsed<8&&state.mode!=='results';
    const paused=state.mode==='paused',small=this.width<768,transition=smooth(5.5,8,elapsed),lunar=menu?0:smooth(39,49,elapsed),damp=1-Math.exp(-dt*5.5);
    const stableTime=state.reducedMotion?0:time;
    this._updateWorld(menu,launch,transition,lunar,elapsed,stableTime,damp);
    // Hero / launch show model detail; the flight silhouette fits a 2.1-unit gate.
    const craftScale=menu?1:launch?lerp(1,.36,transition):.36;
    this.craft.scale.lerp(this.tmp.setScalar(craftScale),this.initialized?Math.min(1,damp*1.7):1);
    let px=(state.x||0)*4,py=(state.y||0)*2.6;
    if(menu){
      this.tmp.set(small?1.0:3.65,small?.8:-.1,small?-1.0:1.25);this.craft.position.lerp(this.tmp,this.initialized?damp:1);
      this.targetEuler.set(.2+Math.sin(stableTime*.24)*.025,-.68+Math.sin(stableTime*.13)*.04,-.12);this.targetQuat.setFromEuler(this.targetEuler);this.craft.quaternion.slerp(this.targetQuat,this.initialized?damp:1);
      this.targetCamera.set(small?-1.2:0,small?2.3:1.65,small?18:16);this.targetLook.set(small?.7:0,.15,0);
    }else if(launch){
      this.tmp.set(px*transition,py*transition,0);this.craft.position.lerp(this.tmp,this.initialized?damp:1);
      this.targetEuler.set(lerp(Math.PI/2,0,transition),lerp(-.18,0,transition),-.015);this.targetQuat.setFromEuler(this.targetEuler);this.craft.quaternion.slerp(this.targetQuat,damp*1.5);
      this.targetCamera.set(lerp(small?7.3:9.6,0,transition),lerp(3.1,3.6,transition),lerp(small?21:17,small?14:11.3,transition));
      this.targetLook.set(lerp(-.6,px*.12,transition),lerp(.0,py*.13+.6,transition),lerp(0,-10,transition));
    }else{
      // Position is authoritative; smoothing lives in the gameplay simulation.
      this.craft.position.set(px,py,0);
      const bank=clamp(-(state.vx||0)*.095,-.28,.28)*(state.reducedMotion?.3:1);
      const pitch=clamp((state.vy||0)*.028,-.08,.08);
      this.targetEuler.set(pitch,clamp(-(state.vx||0)*.018,-.08,.08),bank);this.targetQuat.setFromEuler(this.targetEuler);this.craft.quaternion.slerp(this.targetQuat,damp*1.6);
      const wide=state.cameraMode==='wide';this.targetCamera.set(px*.15,3.7+py*.13,(small?14.3:11.4)+(wide?3.5:0));this.targetLook.set(px*.09,.55+py*.12,-11);
    }
    const cameraBlend=this.initialized?Math.min(1,damp*1.25):1;this.camera.position.lerp(this.targetCamera,cameraBlend);this.lookAt.lerp(this.targetLook,cameraBlend);this.camera.lookAt(this.lookAt);
    this._updateCraft(state,elapsed,menu,launch,transition,stableTime);
    const showEntities=!menu&&!launch&&['playing','paused','results'].includes(state.mode);this.entityRoot.visible=showEntities;
    const seen=new Set();if(showEntities){for(const item of entities){if(item.resolved||item.z>6||item.z < -120||!this.entityPool[item.kind])continue;seen.add(item.id);let view=this.entityViews.get(item.id);if(!view){view=this._entity(item.kind,item.id);this.entityViews.set(item.id,view);}view.position.set(item.x*4,item.y*2.6,item.z);view.visible=true;
      if(item.kind==='gate'){view.rotation.z=Math.sin(elapsed*.3)*.04;}
      else if(item.kind==='rock'){view.children[0].rotation.set(elapsed*.17+(Number(item.id)||0),elapsed*.25,elapsed*.08);view.children[1].rotation.z=-elapsed*.3;view.children[1].visible=item.z>-35;}
      else{view.rotation.set(elapsed*.6,elapsed*.8,elapsed*.18);}
    }}
    for(const [id,view]of this.entityViews){if(!seen.has(id)){view.visible=false;view.removeFromParent();this.entityPool[view.userData.kind].push(view);this.entityViews.delete(id);}}
    this._updateParticles(paused?0:dt);
    const speed=state.boost&&!menu&&!launch&&!paused?.22:!menu&&!launch&&!paused?.055:0;
    this.speedMat.opacity=state.reducedMotion?0:speed;const sp=this.speedLines.geometry.attributes.position.array;
    for(let i=0;i<this.speedLineSeeds.length;i++){const p=this.speedLineSeeds[i],z=8-((p.z+elapsed*(state.boost?25:14))%70);sp[i*6]=sp[i*6+3]=p.x;sp[i*6+1]=sp[i*6+4]=p.y;sp[i*6+2]=z;sp[i*6+5]=z-(state.boost?2.2:.6);}this.speedLines.geometry.attributes.position.needsUpdate=true;
    this.renderer.render(this.scene,this.camera);this.initialized=true;this.lastMode=state.mode;this.lastElapsed=elapsed;
  }

  _updateWorld(menu,launch,transition,lunar,elapsed,time,damp){
    const alphaTarget=launch?transition:1;this.earthAlpha=lerp(this.earthAlpha,alphaTarget,this.initialized?damp:1);this.earth.visible=this.earthAlpha>.005;
    this.earthMaterial.opacity=this.earthAlpha;this.cloudMaterial.opacity=.7*this.earthAlpha;this.atmosphereMaterial.uniforms.opacity.value=1.48*this.earthAlpha;this.outerAtmosphereMaterial.uniforms.opacity.value=.27*this.earthAlpha;
    const earthTarget=menu?new THREE.Vector3(10,-1.8,-29):new THREE.Vector3(lerp(16,48,lunar),lerp(-20,-30,lunar),lerp(-40,-76,lunar));this.earth.position.lerp(earthTarget,this.initialized?damp:1);const er=menu?15.8:lerp(26,25,lunar);this.earth.scale.lerp(this.tmp.setScalar(er),this.initialized?damp:1);this.earth.rotation.y=-1.24+time*.006;this.clouds.rotation.y=.15+time*.006;
    this.moon.position.lerp(this.tmp.set(lerp(-27,-7,lunar),lerp(12,-1,lunar),lerp(-110,-58,lunar)),this.initialized?damp:1);this.moon.scale.setScalar(lerp(2.5,22,lunar));this.moon.visible=!launch||transition>.5;
    this.starMaterial.uniforms.opacity.value=launch?lerp(.04,.92,transition):.92;this.stars.rotation.y=time*.0007;
    this.ground.visible=launch;this.ground.position.y=-4.5-Math.pow(Math.max(0,elapsed),1.8)*.7;
    const ga=1-smooth(6.1,7.6,elapsed);for(const mat of this.groundMaterials)mat.opacity=ga;
    const space=new THREE.Color('#050914'),sky=new THREE.Color('#17374d');this.scene.background.copy(launch?sky.lerp(space,smooth(1.5,7.3,elapsed)):space);
  }

  _updateCraft(state,elapsed,menu,launch,transition,time){
    this.launchStack.visible=launch&&elapsed<7.7;
    const separation=smooth(4.4,6.4,elapsed);for(let i=0;i<this.boosters.length;i++){const sign=i===0?-1:1;this.boosters[i].position.set(sign*(1.19+separation*3.9),-.81-separation*2.5,.28+separation*6.5);this.boosters[i].rotation.y=sign*separation*.4;}
    const tankSeparation=smooth(6,7.8,elapsed);this.externalTank.position.set(0,-.88-tankSeparation*5,.1+tankSeparation*5);
    const idle=menu?.4:1,boost=state.boost?1.55:1,power=launch?lerp(.4,1.5,smooth(0,2,elapsed)):idle*boost;
    this.plumeMaterial.uniforms.time.value=time;this.plumeMaterial.uniforms.power.value=power;this.plumeMaterial.uniforms.launch.value=launch?1-transition:0;
    for(let i=0;i<this.plumes.length;i++){this.plumes[i].scale.z=(menu?.65:launch?1.6:state.boost?1.8:1.05)*(1+Math.sin(time*31+i)*.05);this.glows[i].material.opacity=(menu?.48:.8)*Math.min(power,1.35);this.glows[i].material.color.set(launch?'#ffbd74':'#84ddff');}
    const hit=clamp(state.hitFlash||0,0,1);this.damageShell.visible=hit>.01;this.damageShell.material.opacity=hit*.18;this.damageShell.material.color.set(state.shield<=1?'#ff927e':'#7adbff');
    this.orbiter.position.y=menu&&!state.reducedMotion?Math.sin(time*.7)*.075:0;
  }

  _updateParticles(dt){
    for(let i=0;i<this.particleCount;i++){const p=this.particleState[i];if(p.life<=0)continue;p.life-=dt;const offset=i*3;if(p.life<=0){this.particlePositions[offset+2]=500;continue;}this.particlePositions[offset]+=p.vx*dt;this.particlePositions[offset+1]+=p.vy*dt;this.particlePositions[offset+2]+=p.vz*dt;const alpha=p.life/p.max;this.particleColors[offset]=p.r*alpha;this.particleColors[offset+1]=p.g*alpha;this.particleColors[offset+2]=p.b*alpha;}
    this.particles.geometry.attributes.position.needsUpdate=true;this.particles.geometry.attributes.color.needsUpdate=true;
  }

  getStats(){const r=this.renderer.info;return {calls:r.render.calls,drawCalls:r.render.calls,triangles:r.render.triangles,points:r.render.points,lines:r.render.lines,geometries:r.memory.geometries,textures:r.memory.textures,width:this.width,height:this.height,pixelRatio:this.renderer.getPixelRatio(),quality:this.quality};}

  dispose(){this.canvas.removeEventListener('webglcontextlost',this.onLost);this.canvas.removeEventListener('webglcontextrestored',this.onRestored);for(const x of this.resources)x.dispose?.();for(const t of this.textures)t.dispose();this.renderer.dispose();this.entityViews.clear();}
}
