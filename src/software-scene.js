import * as THREE from 'three';

// A perspective, depth-sorted software 3D renderer for devices without WebGL.
// It shares the game's world coordinates and creates every surface in code.
const TAU=Math.PI*2;
const clamp=THREE.MathUtils.clamp,lerp=THREE.MathUtils.lerp;
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
function random(seed=1){let s=seed>>>0;return()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);}
function hash(x,y){let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;}
function noise(x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);return lerp(lerp(hash(ix,iy),hash(ix+1,iy),u),lerp(hash(ix,iy+1),hash(ix+1,iy+1),u),v);}
function fbm(x,y){return noise(x,y)*.55+noise(x*2.07+9,y*2.07)*.29+noise(x*4.1,y*4.1+13)*.16;}
function makeCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function rgb(hex){const n=parseInt(hex.replace('#',''),16);return[(n>>16)&255,(n>>8)&255,n&255];}

function landMask(w,h){
 const c=makeCanvas(w,h),ctx=c.getContext('2d',{willReadFrequently:true});
 const polygons=[
  [[-168,70],[-150,71],[-130,70],[-115,72],[-102,76],[-89,72],[-82,66],[-65,60],[-55,51],[-59,47],[-69,44],[-78,34],[-81,25],[-85,30],[-96,26],[-98,20],[-89,16],[-80,9],[-84,9],[-96,17],[-109,27],[-116,32],[-125,46],[-135,57],[-153,59],[-165,61]],
  [[-81,12],[-71,11],[-59,7],[-51,2],[-39,-4],[-35,-8],[-40,-20],[-50,-29],[-58,-39],[-68,-55],[-73,-52],[-75,-35],[-78,-16],[-81,-5],[-77,4]],
  [[-17,34],[-7,36],[9,37],[20,33],[33,31],[36,22],[43,12],[51,11],[46,1],[40,-4],[37,-18],[30,-29],[20,-35],[14,-25],[10,-8],[8,4],[-1,5],[-8,5],[-16,14]],
  [[-10,36],[-9,43],[0,48],[8,55],[18,61],[23,70],[30,71],[45,68],[64,72],[86,75],[108,76],[127,71],[145,67],[169,64],[180,68],[180,59],[164,55],[152,49],[143,45],[136,35],[130,40],[124,40],[121,30],[121,23],[111,21],[108,13],[103,2],[99,6],[98,18],[91,22],[87,20],[81,9],[77,8],[72,20],[64,24],[57,26],[53,17],[44,13],[41,24],[36,30],[30,37],[25,40],[23,36],[19,40],[14,44],[8,45],[1,42],[1,37]],
  [[112,-22],[115,-15],[123,-14],[131,-12],[138,-17],[144,-15],[151,-24],[153,-29],[147,-38],[139,-37],[131,-33],[122,-34],[115,-34]],
  [[-73,60],[-61,60],[-44,63],[-23,71],[-19,78],[-34,83],[-51,84],[-65,77]],
  [[-10,51],[-5,50],[-2,55],[-5,59],[-8,57]],
  [[-24,64],[-13,64],[-17,67],[-24,66]],
  [[47,-13],[51,-17],[48,-25],[45,-25],[44,-20]],
  [[130,31],[136,34],[142,40],[145,44],[144,37],[136,32]],
  [[96,5],[101,1],[105,-5],[102,-6],[98,0]],
  [[109,7],[117,7],[120,1],[115,-4],[110,-1]],
  [[108,-6],[116,-7],[124,-8],[124,-10],[112,-9]],
  [[130,-3],[141,-2],[150,-7],[145,-10],[137,-8]],
  [[166,-35],[175,-39],[179,-43],[172,-47],[167,-44],[172,-40]],
  [[-180,-72],[-150,-76],[-120,-74],[-90,-76],[-60,-65],[-55,-69],[-65,-77],[-25,-80],[15,-71],[45,-67],[80,-67],[110,-66],[140,-70],[180,-73],[180,-90],[-180,-90]],
 ];ctx.fillStyle='#fff';
 for(const p of polygons){ctx.beginPath();p.forEach(([lon,lat],i)=>{const x=(lon+180)/360*w,y=(90-lat)/180*h;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();ctx.fill();}
 return ctx.getImageData(0,0,w,h).data;
}

function moonSurface(w,h){
 const c=makeCanvas(w,h),ctx=c.getContext('2d',{willReadFrequently:true}),im=ctx.createImageData(w,h),r=random(711);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const n=fbm(x/45,y/45),m=smooth(.43,.67,fbm(x/130+11,y/80)),g=139+n*51+noise(x/3,y/3)*12-m*43,i=(y*w+x)*4;im.data[i]=g;im.data[i+1]=g*.99;im.data[i+2]=g*.96;im.data[i+3]=255;}ctx.putImageData(im,0,0);
 for(let i=0;i<190;i++){const x=r()*w,y=r()*h,rr=2+Math.pow(r(),3)*34;ctx.save();ctx.translate(x,y);ctx.scale(1,Math.max(.38,Math.sin(y/h*Math.PI)));const g=ctx.createRadialGradient(-rr*.3,-rr*.22,0,0,0,rr);g.addColorStop(0,'rgba(45,46,49,.7)');g.addColorStop(.64,'rgba(72,72,76,.35)');g.addColorStop(.84,'rgba(244,241,225,.48)');g.addColorStop(1,'rgba(160,159,154,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,rr,0,TAU);ctx.fill();ctx.restore();}
 return ctx.getImageData(0,0,w,h).data;
}

function makePlanet(kind){
 const size=kind==='earth'?800:640,pad=28,radius=size/2-pad,c=makeCanvas(size,size),ctx=c.getContext('2d'),image=ctx.createImageData(size,size),tw=1024,th=512;
 const land=kind==='earth'?landMask(tw,th):null,moon=kind==='moon'?moonSurface(tw,th):null;
 const sun=new THREE.Vector3(-.65,.5,.62).normalize(),rotation=kind==='earth'?.38:.2;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const nx=(x-size/2)/radius,ny=-(y-size/2)/radius,rr=nx*nx+ny*ny,i=(y*size+x)*4;if(rr>1)continue;
  const nz=Math.sqrt(1-rr),lat=Math.asin(ny),lon=Math.atan2(nx,nz)+rotation;
  const tx=((Math.floor((lon/TAU+.5)*tw)%tw)+tw)%tw,ty=clamp(Math.floor((.5-lat/Math.PI)*th),0,th-1),ti=(ty*tw+tx)*4;
  const day=Math.max(0,nx*sun.x+ny*sun.y+nz*sun.z),shade=.035+Math.pow(day,.8)*.96;
  let red,green,blue;
  if(kind==='earth'){
   const n=fbm(tx/43,ty/43),fine=noise(tx/5,ty/5),degrees=lat*180/Math.PI;
   if(land[ti+3]>125){const desert=Math.max(smooth(8,22,Math.abs(degrees))*(1-smooth(35,48,Math.abs(degrees)))*.6,(lon>-.28&&lon<.96&&degrees>13&&degrees<33)?.88:0);red=lerp(37,154,desert)+n*23+fine*9;green=lerp(73,135,desert)+n*25+fine*12;blue=lerp(53,102,desert)+n*18;const snow=smooth(60,78,Math.abs(degrees));red=lerp(red,225,snow);green=lerp(green,233,snow);blue=lerp(blue,232,snow);}
   else{red=8+n*10;green=43+n*21;blue=79+n*34;const ice=smooth(78,88,Math.abs(degrees));red=lerp(red,223,ice);green=lerp(green,232,ice);blue=lerp(blue,231,ice);}
   const cloud=clamp((fbm((tx+Math.sin(ty/29)*12)/35,ty/20)+Math.sin(ty/15+tx/73)*.065-.50)*3.7,0,.85)*Math.cos(lat);
   red=lerp(red,241,cloud);green=lerp(green,247,cloud);blue=lerp(blue,252,cloud);
   const rim=Math.pow(1-nz,3)*(.25+day*.75);red=red*shade+rim*22;green=green*shade+rim*94;blue=blue*shade+rim*185;
  }else{red=moon[ti]*shade;green=moon[ti+1]*shade;blue=moon[ti+2]*shade;}
  image.data[i]=red;image.data[i+1]=green;image.data[i+2]=blue;image.data[i+3]=255;
 }
 ctx.putImageData(image,0,0);
 if(kind==='earth'){
  ctx.save();ctx.globalCompositeOperation='destination-over';const halo=ctx.createRadialGradient(size/2,size/2,radius*.975,size/2,size/2,radius+pad);halo.addColorStop(0,'rgba(50,142,223,0)');halo.addColorStop(.23,'rgba(55,141,229,.7)');halo.addColorStop(.54,'rgba(32,94,170,.24)');halo.addColorStop(1,'rgba(14,59,121,0)');ctx.fillStyle=halo;ctx.fillRect(0,0,size,size);ctx.restore();
 }
 return {canvas:c,radiusFactor:radius/(size/2)};
}

export class CanvasSpaceScene {
 constructor(canvas,{onContextLost=()=>{},onContextRestored=()=>{}}={}){
  this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});if(!this.ctx)throw new Error('Canvas 2D rendering is unavailable.');
  this.camera=new THREE.PerspectiveCamera(47,1,.1,400);this.camera.position.set(0,1.6,16);this.look=new THREE.Vector3(0,.15,0);this.camera.lookAt(this.look);this.camera.updateMatrixWorld();
  this.targetCamera=new THREE.Vector3();this.targetLook=new THREE.Vector3();this.temp=new THREE.Vector3();this.tmp2=new THREE.Vector3();this.quaternion=new THREE.Quaternion();this.euler=new THREE.Euler();this.light=new THREE.Vector3(-.65,.72,.65).normalize();this.fill=new THREE.Vector3(.7,-.3,.5).normalize();
  this.quality='balanced';this.resources=[];this.commands=[];this.particles=[];this.triangleCount=0;this.calls=0;this.time=0;this.ready=false;
  this.earth=makePlanet('earth');this.moon=makePlanet('moon');this.earthPosition=new THREE.Vector3(10,-1.8,-29);this.earthRadius=15.8;this.earthOpacity=1;this.moonPosition=new THREE.Vector3(-25,11,-110);
  const rnd=random(614);this.stars=Array.from({length:530},()=>({x:rnd(),y:rnd(),r:.35+rnd()*.8,a:.15+Math.pow(rnd(),3)*.7}));
  this._buildShip();this._buildGround();this.rockGeometry=this._geometry(new THREE.IcosahedronGeometry(.6,1));
  this.contextLost=e=>{e.preventDefault?.();onContextLost(e);};this.contextRestored=e=>onContextRestored(e);canvas.addEventListener('contextlost',this.contextLost);canvas.addEventListener('contextrestored',this.contextRestored);this.resize();
 }

 _geometry(geometry){
  const g=geometry.index?geometry.toNonIndexed():geometry;const p=g.attributes.position.array,triangles=[];
  for(let i=0;i<p.length;i+=9)triangles.push([new THREE.Vector3(p[i],p[i+1],p[i+2]),new THREE.Vector3(p[i+3],p[i+4],p[i+5]),new THREE.Vector3(p[i+6],p[i+7],p[i+8])]);
  this.resources.push(geometry);if(g!==geometry)this.resources.push(g);return triangles;
 }
 _part(geometry,color,parent,position=[0,0,0],options={}){
  const obj=new THREE.Object3D();obj.position.set(...position);obj.userData={triangles:this._geometry(geometry),color:rgb(color),...options};parent.add(obj);return obj;
 }
 _buildShip(){
  this.ship=new THREE.Group();this.ship.position.set(3.5,0,1);this.orbiter=new THREE.Group();this.ship.add(this.orbiter);
  const pts=[new THREE.Vector2(.025,-3.03),new THREE.Vector2(.18,-2.85),new THREE.Vector2(.37,-2.45),new THREE.Vector2(.5,-1.85),new THREE.Vector2(.57,-1.1),new THREE.Vector2(.59,.72),new THREE.Vector2(.50,1.5),new THREE.Vector2(.42,1.8)];
  const body=new THREE.LatheGeometry(pts,16);body.rotateX(Math.PI/2);body.scale(1,.84,1);this._part(body,'#e5e9e6',this.orbiter);
  const belly=this._part(new THREE.SphereGeometry(1,12,7),'#172431',this.orbiter,[0,-.26,-.3]);belly.scale.set(.55,.18,2.04);
  const nose=this._part(new THREE.SphereGeometry(1,10,6),'#172330',this.orbiter,[0,-.015,-2.87]);nose.scale.set(.19,.13,.25);
  const wingShape=new THREE.Shape();wingShape.moveTo(.44,-1.25);wingShape.lineTo(.85,-.28);wingShape.lineTo(2.67,1.36);wingShape.lineTo(2.56,1.66);wingShape.lineTo(.45,1.45);wingShape.closePath();
  for(const side of [-1,1]){
   const wg=new THREE.ExtrudeGeometry(wingShape,{depth:.09,bevelEnabled:false,steps:1});wg.rotateX(Math.PI/2);const wing=this._part(wg,'#e3e7e5',this.orbiter,[0,-.11,0]);wing.scale.x=side;
   const leading=new THREE.Shape();leading.moveTo(.44,-1.26);leading.lineTo(.56,-1.15);leading.lineTo(2.67,1.36);leading.lineTo(2.55,1.43);leading.lineTo(.75,-.26);leading.closePath();const lg=new THREE.ShapeGeometry(leading);lg.rotateX(Math.PI/2);const edge=this._part(lg,'#263644',this.orbiter,[0,-.075,0],{double:true});edge.scale.x=side;
   const elev=this._part(new THREE.BoxGeometry(1.3,.025,.055),'#40515c',this.orbiter,[side*1.5,-.066,1.4]);elev.rotation.y=side*-.03;
   const p=[side*.045,.495,-1.9,side*.29,.385,-2.23,side*.43,.38,-1.82,side*.075,.507,-1.51];const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex([0,1,2,0,2,3]);const window=this._part(g,'#14364b',this.orbiter,[0,0,0],{double:true,glass:true});
   const sideWindow=this._part(new THREE.BoxGeometry(.02,.15,.43),'#102a3c',this.orbiter,[side*.455,.21,-1.7],{glass:true});sideWindow.rotation.z=-side*.35;
  }
  const finShape=new THREE.Shape();finShape.moveTo(.33,.28);finShape.lineTo(1.55,1.8);finShape.lineTo(1.8,1.76);finShape.lineTo(1.60,.27);finShape.closePath();const fg=new THREE.ExtrudeGeometry(finShape,{depth:.085,bevelEnabled:false});fg.rotateY(-Math.PI/2);fg.translate(.04,0,0);this._part(fg,'#dbe2e2',this.orbiter);
  const cap=this._part(new THREE.BoxGeometry(.11,.12,.38),'#233541',this.orbiter,[0,1.7,1.48]);cap.rotation.x=.12;
  this._part(new THREE.BoxGeometry(.66,.025,1.52),'#829299',this.orbiter,[0,.495,-.33]);this._part(new THREE.BoxGeometry(.60,.03,1.45),'#e9ece7',this.orbiter,[0,.512,-.33]);
  this.shipLines=[];for(let z=-1;z<=.55;z+=.31)this.shipLines.push([new THREE.Vector3(-.29,.534,z),new THREE.Vector3(.29,.534,z)]);this.shipLines.push([new THREE.Vector3(0,.538,-1.03),new THREE.Vector3(0,.538,.35)]);
  this.nozzlePositions=[[-.31,-.18,2.14],[.31,-.18,2.14],[0,.21,2.14]];
  for(const pos of this.nozzlePositions){const ng=new THREE.CylinderGeometry(.30,.20,.42,10,1,true);ng.rotateX(Math.PI/2);this._part(ng,'#253643',this.orbiter,[pos[0],pos[1],pos[2]-.17],{double:true});}
  this.stack=new THREE.Group();this.ship.add(this.stack);
  const tankGeo=new THREE.CapsuleGeometry(.69,3.8,4,12);tankGeo.rotateX(Math.PI/2);this.tank=this._part(tankGeo,'#d47c41',this.stack,[0,-.88,.1]);
  this.boosters=[];for(const side of [-1,1]){const booster=new THREE.Group();booster.position.set(side*1.19,-.81,.28);this.stack.add(booster);this.boosters.push(booster);const g=new THREE.CylinderGeometry(.26,.28,4.5,10);g.rotateX(Math.PI/2);this._part(g,'#e9e8e1',booster);const cone=new THREE.ConeGeometry(.26,.7,10);cone.rotateX(-Math.PI/2);this._part(cone,'#e5e6df',booster,[0,0,-2.6]);for(const z of [-1.4,-.3,.8,1.7]){const band=new THREE.CylinderGeometry(.282,.282,.09,10,1,true);band.rotateX(Math.PI/2);this._part(band,'#35434b',booster,[0,0,z],{double:true});}}
 }
 _buildGround(){
  this.ground=new THREE.Group();this.ground.position.y=-4.5;
  this._part(new THREE.BoxGeometry(65,.5,60),'#283d46',this.ground,[0,-.55,0]);this._part(new THREE.BoxGeometry(17,.16,16),'#697a80',this.ground,[0,-.22,0]);this._part(new THREE.BoxGeometry(5.6,.7,5.3),'#75878d',this.ground,[0,.19,0]);this._part(new THREE.BoxGeometry(1.8,.08,8),'#26353e',this.ground,[0,.59,1.5]);
  const r=random(42);for(let i=0;i<7;i++){const angle=r()*TAU,dist=13+r()*16;this._part(new THREE.BoxGeometry(2+r()*4,1+r()*1.5,2+r()*3),'#526976',this.ground,[Math.cos(angle)*dist,.2,Math.sin(angle)*dist]);}
  this.towerLines=[];const add=(a,b)=>this.towerLines.push([new THREE.Vector3(a[0]-3.9,a[1],a[2]-.8),new THREE.Vector3(b[0]-3.9,b[1],b[2]-.8)]);
  for(const x of [-.6,.6])for(const z of [-.6,.6])add([x,0,z],[x,9,z]);
  for(let y=0;y<=9;y+=1.5){add([-.6,y,-.6],[.6,y,-.6]);add([-.6,y,.6],[.6,y,.6]);add([-.6,y,-.6],[-.6,y,.6]);add([.6,y,-.6],[.6,y,.6]);if(y<9){add([-.6,y,.6],[.6,y+1.5,.6]);add([.6,y,-.6],[-.6,y+1.5,-.6]);}}
  this._part(new THREE.BoxGeometry(1.8,.6,1.8),'#b69c79',this.ground,[-3.9,9.1,-.8]);for(const y of [3.5,6.2])this._part(new THREE.BoxGeometry(2.5,.2,.65),'#89979b',this.ground,[-2.6,y,-.8]);
 }

 resize(){const r=this.canvas.getBoundingClientRect();this.width=Math.max(1,Math.round(r.width||window.innerWidth));this.height=Math.max(1,Math.round(r.height||window.innerHeight));this.dpr=Math.min(window.devicePixelRatio||1,this.quality==='low'?1:1.25);this.canvas.width=Math.round(this.width*this.dpr);this.canvas.height=Math.round(this.height*this.dpr);this.ctx.setTransform(this.dpr,0,0,this.dpr,0,0);this.camera.aspect=this.width/this.height;this.camera.fov=this.width<768?55:47;this.camera.updateProjectionMatrix();this.focal=this.height/(2*Math.tan(this.camera.fov*Math.PI/360));}
 setQuality(q){this.quality=q==='low'?'low':'balanced';this.resize();}
 project(vector){const v=vector.clone().applyMatrix4(this.camera.matrixWorldInverse);const depth=-v.z;if(depth<.12)return null;return{x:this.width/2+v.x*this.focal/depth,y:this.height/2-v.y*this.focal/depth,depth,scale:this.focal/depth};}
 _enqueueGroup(root){
  root.updateMatrixWorld(true);root.traverse(obj=>{if(!obj.visible||!obj.userData.triangles)return;let parent=obj.parent;while(parent){if(!parent.visible)return;parent=parent.parent;}this._enqueueTriangles(obj.userData.triangles,obj.matrixWorld,obj.userData);});
 }
 _enqueueTriangles(triangles,matrix,style){
  const determinant=matrix.determinant()<0?-1:1;
  for(const tri of triangles){const a=tri[0].clone().applyMatrix4(matrix),b=tri[1].clone().applyMatrix4(matrix),c=tri[2].clone().applyMatrix4(matrix);const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize().multiplyScalar(determinant);const center=a.clone().add(b).add(c).multiplyScalar(1/3);const view=this.camera.position.clone().sub(center).normalize();if(!style.double&&normal.dot(view)<0)continue;if(style.double&&normal.dot(view)<0)normal.negate();const pa=this.project(a),pb=this.project(b),pc=this.project(c);if(!pa||!pb||!pc)continue;if((pa.x<0&&pb.x<0&&pc.x<0)||(pa.x>this.width&&pb.x>this.width&&pc.x>this.width)||(pa.y<0&&pb.y<0&&pc.y<0)||(pa.y>this.height&&pb.y>this.height&&pc.y>this.height))continue;
   const light=.26+Math.max(0,normal.dot(this.light))*.70+Math.max(0,normal.dot(this.fill))*.14;const spec=style.glass?Math.pow(Math.max(0,normal.dot(this.light.clone().add(view).normalize())),20)*90:0;const col=style.color||[220,225,223];const color=`rgb(${Math.min(255,col[0]*light+spec)|0},${Math.min(255,col[1]*light+spec)|0},${Math.min(255,col[2]*light+spec*1.15)|0})`;
   this.commands.push({type:'tri',depth:(pa.depth+pb.depth+pc.depth)/3,a:pa,b:pb,c:pc,color});this.triangleCount++;
  }
 }
 _enqueueLine(a,b,matrix,color,width=1){const pa=this.project(a.clone().applyMatrix4(matrix)),pb=this.project(b.clone().applyMatrix4(matrix));if(pa&&pb)this.commands.push({type:'line',depth:(pa.depth+pb.depth)/2,a:pa,b:pb,color,width});}
 _drawPlanet(planet,position,radius,opacity=1){const p=this.project(position);if(!p||opacity<=.001)return;const r=radius*p.scale/planet.radiusFactor;this.ctx.save();this.ctx.globalAlpha=opacity;this.ctx.drawImage(planet.canvas,p.x-r,p.y-r,r*2,r*2);this.ctx.restore();this.calls++;}
 _drawBackground(menu,launch,transition,lunar,elapsed,time){
  const c=this.ctx,w=this.width,h=this.height;c.fillStyle='#040914';c.fillRect(0,0,w,h);
  if(launch){const sky=c.createLinearGradient(0,0,0,h);const a=1-transition;sky.addColorStop(0,`rgba(13,32,48,${a})`);sky.addColorStop(.65,`rgba(42,76,92,${a})`);sky.addColorStop(1,`rgba(105,132,142,${a})`);c.fillStyle=sky;c.fillRect(0,0,w,h);}
  const starAlpha=launch?lerp(.04,.9,transition):.9;const limit=this.quality==='low'?300:this.stars.length;
  for(let i=0;i<limit;i++){const s=this.stars[i];c.fillStyle=`rgba(${i%7===0?'163,192,220':'220,231,240'},${s.a*starAlpha})`;c.beginPath();c.arc(s.x*w,s.y*h,s.r,0,TAU);c.fill();}
  this._drawPlanet(this.earth,this.earthPosition,this.earthRadius,this.earthOpacity);
  if(!launch||transition>.5)this._drawPlanet(this.moon,this.moonPosition,lerp(2.5,22,lunar),launch?transition:1);
  // Dim broad ambient light connects the rendered world to the instrument UI.
  const glow=c.createRadialGradient(w*.68,h*.55,0,w*.68,h*.55,w*.5);glow.addColorStop(0,'rgba(32,85,124,.05)');glow.addColorStop(1,'rgba(4,9,20,0)');c.fillStyle=glow;c.fillRect(0,0,w,h);
 }
 _enqueueGate(entity,time){
  const center=new THREE.Vector3(entity.x*4,entity.y*2.6,entity.z),p=this.project(center);if(!p)return;
  const points=[],outer=[];for(let i=0;i<=40;i++){const a=i/40*TAU;points.push(this.project(new THREE.Vector3(center.x+Math.cos(a)*1.05,center.y+Math.sin(a)*1.05,center.z)));outer.push(this.project(new THREE.Vector3(center.x+Math.cos(a)*1.2,center.y+Math.sin(a)*1.2,center.z)));}this.commands.push({type:'gate',depth:p.depth,points,outer,scale:p.scale,phase:time*.3});
 }
 _enqueueFlame(position,length,power,launch,matrix,time){
  const local=new THREE.Vector3(...position),start=this.project(local.clone().applyMatrix4(matrix)),end=this.project(local.clone().add(new THREE.Vector3(0,0,length)).applyMatrix4(matrix)),edge=this.project(local.clone().add(new THREE.Vector3(.24,0,0)).applyMatrix4(matrix));if(!start||!end||!edge)return;this.commands.push({type:'flame',depth:(start.depth+end.depth)/2,start,end,r:Math.max(1,Math.hypot(edge.x-start.x,edge.y-start.y)),power,launch,time});
 }
 _paintCommand(cmd){
  const c=this.ctx;this.calls++;
  if(cmd.type==='tri'){c.fillStyle=cmd.color;c.beginPath();c.moveTo(cmd.a.x,cmd.a.y);c.lineTo(cmd.b.x,cmd.b.y);c.lineTo(cmd.c.x,cmd.c.y);c.closePath();c.fill();c.strokeStyle=cmd.color;c.lineWidth=.45;c.stroke();}
  else if(cmd.type==='line'){c.strokeStyle=cmd.color;c.lineWidth=cmd.width;c.beginPath();c.moveTo(cmd.a.x,cmd.a.y);c.lineTo(cmd.b.x,cmd.b.y);c.stroke();}
  else if(cmd.type==='gate'){
   c.save();c.strokeStyle='#87eafa';c.lineWidth=Math.max(1.4,cmd.scale*.05);c.shadowColor='#48dbec';c.shadowBlur=Math.min(13,cmd.scale*.25);c.beginPath();cmd.points.forEach((p,i)=>{if(p)i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y);});c.stroke();c.shadowBlur=0;c.strokeStyle='rgba(113,214,235,.55)';c.lineWidth=Math.max(.8,cmd.scale*.017);for(let k=0;k<3;k++){c.beginPath();for(let j=0;j<8;j++){const i=(Math.round(k*40/3)+j)%40,p=cmd.outer[i];if(p)j?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y);}c.stroke();}c.restore();
  }else if(cmd.type==='flame'){
   const dx=cmd.end.x-cmd.start.x,dy=cmd.end.y-cmd.start.y,length=Math.hypot(dx,dy),nx=length>.001?-dy/length:1,ny=length>.001?dx/length:0,r=cmd.r;
   c.save();c.globalCompositeOperation='screen';const flame=c.createLinearGradient(cmd.start.x,cmd.start.y,cmd.end.x+.001,cmd.end.y+.001);flame.addColorStop(0,cmd.launch?'rgba(255,245,215,.96)':'rgba(202,248,255,.97)');flame.addColorStop(.18,cmd.launch?'rgba(255,178,70,.9)':'rgba(81,205,255,.9)');flame.addColorStop(.6,cmd.launch?'rgba(251,98,28,.6)':'rgba(42,124,247,.48)');flame.addColorStop(1,'rgba(47,122,240,0)');c.fillStyle=flame;c.globalAlpha=Math.min(1,cmd.power);c.beginPath();c.moveTo(cmd.start.x+nx*r,cmd.start.y+ny*r);c.quadraticCurveTo(cmd.start.x+dx*.55+nx*r*.8,cmd.start.y+dy*.55+ny*r*.8,cmd.end.x,cmd.end.y);c.quadraticCurveTo(cmd.start.x+dx*.55-nx*r*.8,cmd.start.y+dy*.55-ny*r*.8,cmd.start.x-nx*r,cmd.start.y-ny*r);c.closePath();c.fill();
   const glow=c.createRadialGradient(cmd.start.x,cmd.start.y,0,cmd.start.x,cmd.start.y,r*3.6);glow.addColorStop(0,'rgba(226,252,255,.97)');glow.addColorStop(.18,cmd.launch?'rgba(255,211,121,.7)':'rgba(107,215,255,.7)');glow.addColorStop(.5,cmd.launch?'rgba(246,146,62,.2)':'rgba(49,148,239,.2)');glow.addColorStop(1,'rgba(25,83,188,0)');c.fillStyle=glow;c.beginPath();c.arc(cmd.start.x,cmd.start.y,r*3.6,0,TAU);c.fill();c.restore();
  }else if(cmd.type==='particle'){c.globalAlpha=cmd.alpha;c.fillStyle=cmd.color;c.beginPath();c.arc(cmd.p.x,cmd.p.y,cmd.size,0,TAU);c.fill();c.globalAlpha=1;}
 }
 burst(kind,x=0,y=0){const r=random((this.time*1000)|0),color=kind==='hit'||kind==='damage'?'#f8997a':'#91eaf5',count=this.quality==='low'?10:22;for(let i=0;i<count;i++){const a=r()*TAU,s=1+r()*3;this.particles.push({x:x*4,y:y*2.6,z:.05,vx:Math.cos(a)*s,vy:Math.sin(a)*s,vz:(r()-.2)*3.5,life:.45+r()*.3,max:.75,color});}if(this.particles.length>120)this.particles.splice(0,this.particles.length-120);}

 update(state,dt=0,entities=[]){
  dt=clamp(Number.isFinite(dt)?dt:0,0,.1);this.time=Number.isFinite(state.visualTime)?state.visualTime:this.time+dt;this.commands.length=0;this.calls=0;this.triangleCount=0;
  const t=clamp(state.elapsed||0,0,75),menu=state.mode==='menu'||state.mode==='boot',launch=!menu&&t<8&&state.mode!=='results',transition=smooth(5.5,8,t),lunar=menu?0:smooth(39,49,t),damp=this.ready?1-Math.exp(-dt*6):1,small=this.width<768,time=state.reducedMotion?0:this.time;
  const px=(state.x||0)*4,py=(state.y||0)*2.6;
  if(menu){this.ship.position.lerp(this.temp.set(small?1.0:3.65,small?.7:-.1,small?-1:1.25),damp);this.euler.set(.20+Math.sin(time*.24)*.025,-.68+Math.sin(time*.13)*.04,-.12);this.targetCamera.set(small?-1.2:0,small?2.3:1.65,small?18:16);this.targetLook.set(small?.7:0,.15,0);}
  else if(launch){this.ship.position.lerp(this.temp.set(px*transition,py*transition,0),damp);this.euler.set(lerp(Math.PI/2,0,transition),lerp(-.18,0,transition),-.015);this.targetCamera.set(lerp(small?7.3:9.6,0,transition),lerp(3.1,3.7,transition),lerp(small?21:17,small?14.3:11.4,transition));this.targetLook.set(0,lerp(0,.55+py*.12,transition),lerp(0,-11,transition));}
  else{this.ship.position.set(px,py,0);this.euler.set(clamp((state.vy||0)*.028,-.08,.08),clamp(-(state.vx||0)*.018,-.08,.08),clamp(-(state.vx||0)*.095,-.28,.28)*(state.reducedMotion?.3:1));const wide=state.cameraMode==='wide';this.targetCamera.set(px*.15,3.7+py*.13,(small?14.3:11.4)+(wide?3.5:0));this.targetLook.set(px*.09,.55+py*.12,-11);}
  this.quaternion.setFromEuler(this.euler);this.ship.quaternion.slerp(this.quaternion,Math.min(1,damp*1.6));const scale=menu?1:launch?lerp(1,.36,transition):.36;this.ship.scale.lerp(this.temp.setScalar(scale),Math.min(1,damp*1.7));this.camera.position.lerp(this.targetCamera,Math.min(1,damp*1.25));this.look.lerp(this.targetLook,Math.min(1,damp*1.25));this.camera.lookAt(this.look);this.camera.updateMatrixWorld(true);
  this.earthPosition.lerp(menu?this.temp.set(10,-1.8,-29):this.temp.set(lerp(16,48,lunar),lerp(-20,-30,lunar),lerp(-40,-76,lunar)),damp);this.earthRadius=lerp(this.earthRadius,menu?15.8:lerp(26,25,lunar),damp);this.earthOpacity=lerp(this.earthOpacity,launch?transition:1,damp);this.moonPosition.lerp(this.temp.set(lerp(-25,-7,lunar),lerp(11,-1,lunar),lerp(-110,-58,lunar)),damp);
  this._drawBackground(menu,launch,transition,lunar,t,time);
  if(launch){this.ground.position.y=-4.5-Math.pow(t,1.8)*.7;this._enqueueGroup(this.ground);for(const [a,b]of this.towerLines)this._enqueueLine(a,b,this.ground.matrixWorld,'#9aaeb8',Math.max(1,this.width/800));this._smoke(t,time);}
  this.stack.visible=launch&&t<7.7;const sep=smooth(4.4,6.4,t);for(let i=0;i<2;i++){const s=i===0?-1:1;this.boosters[i].position.set(s*(1.19+sep*3.9),-.81-sep*2.5,.28+sep*6.5);this.boosters[i].rotation.y=s*sep*.4;}const ts=smooth(6,7.8,t);this.tank.position.set(0,-.88-ts*5,.1+ts*5);this.orbiter.position.y=menu&&!state.reducedMotion?Math.sin(time*.7)*.075:0;
  this._enqueueGroup(this.ship);for(const [a,b]of this.shipLines)this._enqueueLine(a,b,this.orbiter.matrixWorld,'#73838b',menu?.7:.4);
  const power=menu?.65:launch?lerp(.6,1.4,smooth(0,2,t)):state.boost?1.4:1,flameLength=(menu?1.4:launch?4:state.boost?4.7:2.5)*(1+Math.sin(time*27)*.035);for(const p of this.nozzlePositions)this._enqueueFlame(p,flameLength,power,launch,this.orbiter.matrixWorld,time);
  if(launch&&t<7.7)for(const b of this.boosters)this._enqueueFlame([0,0,2.3],4.7,power,true,b.matrixWorld,time);
  if(!menu&&!launch&&['playing','paused','countdown','results'].includes(state.mode))for(const e of entities){if(e.resolved||e.z>6||e.z<-110)continue;if(e.kind==='gate')this._enqueueGate(e,t);else if(e.kind==='rock'){const m=new THREE.Matrix4().compose(new THREE.Vector3(e.x*4,e.y*2.6,e.z),new THREE.Quaternion().setFromEuler(new THREE.Euler(t*.17,t*.25,t*.08)),new THREE.Vector3(1,1,1));this._enqueueTriangles(this.rockGeometry,m,{color:[118,130,138]});}else if(e.kind==='fuel')this._enqueueGate({...e},t);}
  const step=state.mode==='paused'?0:dt;for(const p of this.particles){p.life-=step;p.x+=p.vx*step;p.y+=p.vy*step;p.z+=p.vz*step;const point=this.project(new THREE.Vector3(p.x,p.y,p.z));if(point&&p.life>0)this.commands.push({type:'particle',depth:point.depth,p:point,alpha:clamp(p.life/p.max,0,1),size:Math.max(1,point.scale*.04),color:p.color});}this.particles=this.particles.filter(p=>p.life>0);
  this.commands.sort((a,b)=>b.depth-a.depth);for(const cmd of this.commands)this._paintCommand(cmd);
  if((state.hitFlash||0)>.01){const p=this.project(this.ship.position);if(p){const c=this.ctx;c.save();c.strokeStyle=`rgba(129,220,249,${state.hitFlash*.7})`;c.lineWidth=1.5;c.beginPath();c.ellipse(p.x,p.y,p.scale*1.05,p.scale*.62,0,0,TAU);c.stroke();c.restore();}}
  this.ready=true;
 }
 _smoke(t,time){
  if(t>.1&&t<6){const c=this.ctx;for(let i=0;i<18;i++){const a=i*2.399,r=.5+((time*.6+i*.2)%3.5),p=this.project(new THREE.Vector3(Math.cos(a)*r*2,-4.3-Math.pow(t,1.8)*.7+Math.sin(i)*.3,Math.sin(a)*r+1));if(!p)continue;const rr=p.scale*(.45+r*.3),g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,rr);g.addColorStop(0,'rgba(180,194,197,.18)');g.addColorStop(1,'rgba(151,175,185,0)');c.fillStyle=g;c.beginPath();c.arc(p.x,p.y,rr,0,TAU);c.fill();}}
 }
 getStats(){return{renderer:'canvas-3d',webgl:false,calls:this.calls,drawCalls:this.calls,triangles:this.triangleCount,points:this.stars.length,lines:this.commands.filter(c=>c.type==='line').length,geometries:this.resources.length,textures:2,width:this.width,height:this.height,pixelRatio:this.dpr,quality:this.quality};}
 dispose(){this.canvas.removeEventListener('contextlost',this.contextLost);this.canvas.removeEventListener('contextrestored',this.contextRestored);for(const g of this.resources)g.dispose();this.earth.canvas.width=1;this.moon.canvas.width=1;this.particles.length=0;this.commands.length=0;}
}
