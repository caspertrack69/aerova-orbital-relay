import * as THREE from 'three';
import { createCanvas as canvas, requireContext2D } from '../canvas-utils.js';

/** Build immutable scene geometry once; runtime animation owns the returned object transforms. */
export function createSpacecraft(assets, scene) {
  const view = {};

  view.craft = new THREE.Group();
  view.craft.position.set(3.1, -0.1, 2);
  scene.add(view.craft);
  view.orbiter = new THREE.Group();
  view.craft.add(view.orbiter);
  const ivory = assets.standard('#e4e8e5', { roughness: 0.45, metalness: 0.22 });
  const black = assets.standard('#182431', { roughness: 0.7, metalness: 0.35 });
  const trim = assets.standard('#707d83', { roughness: 0.46, metalness: 0.6 });
  const glass = assets.standard('#112738', {
    roughness: 0.12,
    metalness: 0.75,
    emissive: '#163947',
    emissiveIntensity: 0.3,
  });
  const points = [
    new THREE.Vector2(0.035, -3.03),
    new THREE.Vector2(0.18, -2.88),
    new THREE.Vector2(0.36, -2.5),
    new THREE.Vector2(0.49, -1.95),
    new THREE.Vector2(0.57, -1.2),
    new THREE.Vector2(0.59, 0.75),
    new THREE.Vector2(0.51, 1.5),
    new THREE.Vector2(0.43, 1.8),
  ];
  const bodyGeo = new THREE.LatheGeometry(points, 24);
  bodyGeo.rotateX(Math.PI / 2);
  bodyGeo.scale(1, 0.84, 1);
  view.body = assets.mesh(bodyGeo, ivory, view.orbiter);
  const belly = assets.mesh(new THREE.SphereGeometry(1, 24, 14), black, view.orbiter);
  belly.scale.set(0.55, 0.18, 2.04);
  belly.position.set(0, -0.26, -0.3);
  const nose = assets.mesh(new THREE.SphereGeometry(1, 20, 12), black, view.orbiter);
  nose.scale.set(0.19, 0.135, 0.26);
  nose.position.set(0, -0.015, -2.86);
  const wings = new THREE.Shape();
  wings.moveTo(0.44, -1.25);
  wings.lineTo(0.84, -0.28);
  wings.lineTo(2.67, 1.37);
  wings.lineTo(2.56, 1.66);
  wings.lineTo(0.45, 1.45);
  wings.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wings, {
    depth: 0.095,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
  });
  wingGeo.rotateX(Math.PI / 2);
  const right = assets.mesh(wingGeo, ivory, view.orbiter);
  right.position.y = -0.11;
  const left = new THREE.Mesh(wingGeo, ivory);
  left.scale.x = -1;
  left.position.y = -0.11;
  view.orbiter.add(left);
  const stripe = new THREE.Shape();
  stripe.moveTo(0.45, -1.28);
  stripe.lineTo(0.55, -1.17);
  stripe.lineTo(2.68, 1.36);
  stripe.lineTo(2.56, 1.43);
  stripe.lineTo(0.74, -0.25);
  stripe.closePath();
  const stripeGeo = new THREE.ShapeGeometry(stripe);
  stripeGeo.rotateX(Math.PI / 2);
  const rs = assets.mesh(stripeGeo, black, view.orbiter);
  rs.position.y = -0.073;
  const ls = new THREE.Mesh(stripeGeo, black);
  ls.scale.x = -1;
  ls.position.y = -0.073;
  view.orbiter.add(ls);
  for (const side of [-1, 1]) {
    const tip = assets.mesh(new THREE.BoxGeometry(0.12, 0.08, 0.6), trim, view.orbiter);
    tip.position.set(side * 2.4, -0.1, 1.3);
    tip.rotation.y = side * 0.1;
    const elev = assets.mesh(new THREE.BoxGeometry(1.3, 0.022, 0.065), black, view.orbiter);
    elev.position.set(side * 1.52, -0.07, 1.4);
    elev.rotation.y = side * -0.03;
    const p = [
      side * 0.045,
      0.495,
      -1.9,
      side * 0.29,
      0.385,
      -2.23,
      side * 0.43,
      0.38,
      -1.82,
      side * 0.075,
      0.507,
      -1.51,
    ];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(side === 1 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
    g.computeVertexNormals();
    const cockpitWindow = assets.mesh(g, glass, view.orbiter);
    cockpitWindow.material.side = THREE.DoubleSide;
    const windowSide = assets.mesh(new THREE.BoxGeometry(0.018, 0.16, 0.46), glass, view.orbiter);
    windowSide.position.set(side * 0.455, 0.21, -1.7);
    windowSide.rotation.z = side * -0.35;
  }
  const finShape = new THREE.Shape();
  finShape.moveTo(0.33, 0.28);
  finShape.lineTo(1.55, 1.8);
  finShape.lineTo(1.8, 1.76);
  finShape.lineTo(1.6, 0.27);
  finShape.closePath();
  // Shape x is longitudinal z and shape y is height.
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.085,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 1,
    steps: 1,
  });
  finGeo.rotateY(-Math.PI / 2);
  finGeo.translate(0.04, 0, 0);
  assets.mesh(finGeo, ivory, view.orbiter);
  const finCap = assets.mesh(new THREE.BoxGeometry(0.1, 0.13, 0.4), black, view.orbiter);
  finCap.position.set(0, 1.68, 1.49);
  finCap.rotation.x = 0.12;
  const hatch = assets.mesh(new THREE.BoxGeometry(0.67, 0.025, 1.52), trim, view.orbiter);
  hatch.position.set(0, 0.493, -0.33);
  const hatchTop = assets.mesh(new THREE.BoxGeometry(0.62, 0.027, 1.46), ivory, view.orbiter);
  hatchTop.position.set(0, 0.51, -0.33);
  const linePositions = [];
  for (let z = -1.0; z <= 0.6; z += 0.32) {
    linePositions.push(-0.3, 0.53, z, 0.3, 0.53, z);
  }
  linePositions.push(0, 0.533, -1.04, 0, 0.533, 0.36);
  const lineGeo = assets.geometry(new THREE.BufferGeometry());
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
  view.orbiter.add(
    new THREE.LineSegments(
      lineGeo,
      assets.material(
        new THREE.LineBasicMaterial({ color: '#66757c', transparent: true, opacity: 0.48 }),
      ),
    ),
  );
  const label = canvas(512, 128),
    lc = requireContext2D(label);
  lc.fillStyle = '#e4e8e5';
  lc.fillRect(0, 0, 512, 128);
  lc.fillStyle = '#253645';
  lc.font = 'bold 48px Arial';
  lc.fillText('AEROVA', 18, 61);
  lc.font = '20px monospace';
  lc.fillStyle = '#5a6a72';
  lc.fillText('ORBITAL RELAY   /   01', 20, 97);
  const labelTexture = assets.texture(new THREE.CanvasTexture(label));
  labelTexture.colorSpace = THREE.SRGBColorSpace;
  const decalMat = assets.standard('#fff', {
    map: labelTexture,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    roughness: 0.8,
  });
  const decal = assets.mesh(new THREE.PlaneGeometry(1.06, 0.265), decalMat, view.orbiter);
  decal.rotation.x = -Math.PI / 2;
  decal.rotation.z = Math.PI / 2;
  decal.position.set(0.012, 0.53, -0.25);
  view.nozzles = [];
  view.plumes = [];
  view.glows = [];
  view.plumeMaterial = assets.material(
    new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, power: { value: 1 }, launch: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `varying vec2 vUv;uniform float time;uniform float power;uniform float launch;void main(){float axial=1.0-vUv.y;float rings=.75+.25*sin(vUv.y*62.0-time*33.0);float flicker=.84+.16*sin(time*43.0+vUv.y*29.0+vUv.x*19.0);vec3 cold=mix(vec3(.11,.49,1.0),vec3(.55,.91,1.0),pow(axial,4.0));vec3 hot=mix(vec3(1.0,.24,.025),vec3(1.0,.86,.5),axial);vec3 color=mix(cold,hot,launch);float alpha=pow(axial,.7)*rings*flicker*.82*power;gl_FragColor=vec4(color,alpha);}`,
    }),
  );
  const glowCanvas = canvas(64, 64),
    gc = requireContext2D(glowCanvas),
    grad = gc.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(232,251,255,1)');
  grad.addColorStop(0.2, 'rgba(102,204,255,.85)');
  grad.addColorStop(0.48, 'rgba(55,154,250,.3)');
  grad.addColorStop(1, 'rgba(10,80,220,0)');
  gc.fillStyle = grad;
  gc.fillRect(0, 0, 64, 64);
  view.glowTexture = assets.texture(new THREE.CanvasTexture(glowCanvas));
  const nozzleGeo = assets.geometry(new THREE.CylinderGeometry(0.21, 0.32, 0.4, 16, 1, true));
  nozzleGeo.rotateX(Math.PI / 2);
  const flameGeo = assets.geometry(new THREE.ConeGeometry(0.23, 2.4, 20, 1, true));
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 1.2);
  for (const [x, y] of [
    [-0.31, -0.18],
    [0.31, -0.18],
    [0, 0.21],
  ]) {
    const nozzle = new THREE.Mesh(nozzleGeo, black);
    nozzle.position.set(x, y, 1.99);
    view.orbiter.add(nozzle);
    view.nozzles.push(nozzle);
    const ring = assets.mesh(new THREE.TorusGeometry(0.224, 0.035, 6, 20), trim, view.orbiter);
    ring.position.set(x, y, 2.19);
    const plume = new THREE.Mesh(flameGeo, view.plumeMaterial);
    plume.position.set(x, y, 2.19);
    view.orbiter.add(plume);
    view.plumes.push(plume);
    const glow = new THREE.Sprite(
      assets.material(
        new THREE.SpriteMaterial({
          map: view.glowTexture,
          color: '#83dfff',
          transparent: true,
          opacity: 0.7,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    glow.position.set(x, y, 2.24);
    glow.scale.set(0.92, 0.92, 1);
    view.orbiter.add(glow);
    view.glows.push(glow);
  }
  view.damageShell = assets.mesh(
    new THREE.SphereGeometry(1, 24, 16),
    assets.material(
      new THREE.MeshBasicMaterial({
        color: '#78d8ff',
        wireframe: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    ),
    view.orbiter,
  );
  view.damageShell.scale.set(2.85, 1.35, 3.2);
  view.damageShell.visible = false;
  view.launchStack = new THREE.Group();
  view.craft.add(view.launchStack);
  const orange = assets.standard('#d47d40', { roughness: 0.94, metalness: 0 });
  const tankGeo = new THREE.CapsuleGeometry(0.69, 3.85, 7, 24);
  tankGeo.rotateX(Math.PI / 2);
  view.externalTank = assets.mesh(tankGeo, orange, view.launchStack);
  view.externalTank.position.set(0, -0.88, 0.1);
  view.boosters = [];
  for (const sign of [-1, 1]) {
    const booster = new THREE.Group();
    booster.position.set(sign * 1.19, -0.81, 0.28);
    view.launchStack.add(booster);
    view.boosters.push(booster);
    const body = assets.mesh(new THREE.CylinderGeometry(0.26, 0.28, 4.55, 16), ivory, booster);
    body.rotation.x = Math.PI / 2;
    const cone = assets.mesh(new THREE.ConeGeometry(0.265, 0.75, 16), ivory, booster);
    cone.rotation.x = -Math.PI / 2;
    cone.position.z = -2.62;
    for (const z of [-1.55, -0.45, 0.65, 1.68]) {
      const band = assets.mesh(new THREE.TorusGeometry(0.275, 0.025, 5, 16), black, booster);
      band.position.z = z;
    }
    const motor = new THREE.Mesh(nozzleGeo, black);
    motor.scale.set(1.32, 1.32, 1.3);
    motor.position.z = 2.4;
    booster.add(motor);
    const flame = new THREE.Mesh(flameGeo, view.plumeMaterial);
    flame.scale.set(1.5, 1.5, 2.0);
    flame.position.z = 2.6;
    booster.add(flame);
  }
  view.launchStack.visible = false;

  return view;
}
