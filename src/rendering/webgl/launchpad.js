import * as THREE from 'three';
import { TAU, seeded } from '../math.js';

/** Build immutable scene geometry once; runtime animation owns the returned object transforms. */
export function createLaunchpad(assets, scene) {
  const view = {};

  view.ground = new THREE.Group();
  scene.add(view.ground);
  view.ground.position.y = -4.5;
  view.groundMaterials = [];
  const mat = (color, options = {}) => {
    const m = assets.standard(color, { transparent: true, ...options });
    view.groundMaterials.push(m);
    return m;
  };
  const concrete = mat('#637581', { roughness: 1 }),
    metal = mat('#6b7c86', { roughness: 0.73, metalness: 0.5 }),
    dark = mat('#263946', { roughness: 1 }),
    warm = mat('#dba262', { roughness: 0.9 });
  const surface = assets.mesh(new THREE.CylinderGeometry(36, 40, 0.8, 48), dark, view.ground);
  surface.position.y = -0.65;
  const apron = assets.mesh(new THREE.CylinderGeometry(8.4, 8.7, 0.36, 40), concrete, view.ground);
  apron.position.y = -0.12;
  const platform = assets.mesh(new THREE.BoxGeometry(5.4, 0.75, 5.2), metal, view.ground);
  platform.position.y = 0.25;
  const trench = assets.mesh(new THREE.BoxGeometry(1.9, 0.08, 7), dark, view.ground);
  trench.position.set(0, 0.66, 1.5);
  const tower = new THREE.Group();
  tower.position.set(-3.9, 0, -0.8);
  view.ground.add(tower);
  const beamGeo = assets.geometry(new THREE.BoxGeometry(0.16, 1, 0.16));
  const beam = (a, b) => {
    const start = new THREE.Vector3(...a),
      end = new THREE.Vector3(...b),
      mid = start.clone().add(end).multiplyScalar(0.5),
      v = end.clone().sub(start);
    const m = new THREE.Mesh(beamGeo, metal);
    m.position.copy(mid);
    m.scale.y = v.length();
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
    tower.add(m);
  };
  for (const x of [-0.6, 0.6]) {
    for (const z of [-0.6, 0.6]) {
      beam([x, 0, z], [x, 9, z]);
    }
  }
  for (let y = 0; y <= 9; y += 1.5) {
    beam([-0.6, y, -0.6], [0.6, y, -0.6]);
    beam([-0.6, y, 0.6], [0.6, y, 0.6]);
    beam([-0.6, y, -0.6], [-0.6, y, 0.6]);
    beam([0.6, y, -0.6], [0.6, y, 0.6]);
    if (y < 9) {
      beam([-0.6, y, 0.6], [0.6, y + 1.5, 0.6]);
      beam([0.6, y, -0.6], [-0.6, y + 1.5, -0.6]);
    }
  }
  for (const y of [3.5, 6.2]) {
    const gantry = assets.mesh(new THREE.BoxGeometry(2.6, 0.22, 0.65), metal, tower);
    gantry.position.set(1.3, y, 0);
  }
  const cap = assets.mesh(new THREE.BoxGeometry(1.8, 0.65, 1.8), warm, tower);
  cap.position.y = 9.15;
  const rnd = seeded(535);
  for (let i = 0; i < 10; i++) {
    const b = assets.mesh(
      new THREE.BoxGeometry(2 + rnd() * 4, 1 + rnd() * 1.5, 2 + rnd() * 3),
      i % 2 ? concrete : metal,
      view.ground,
    );
    const angle = rnd() * TAU,
      dist = 12 + rnd() * 18;
    b.position.set(Math.cos(angle) * dist, 0.4, Math.sin(angle) * dist);
    b.rotation.y = rnd() * Math.PI;
  }
  const lineGeo = assets.geometry(new THREE.RingGeometry(6.4, 6.47, 64));
  lineGeo.rotateX(-Math.PI / 2);
  const padRing = new THREE.Mesh(lineGeo, warm);
  padRing.position.y = 0.08;
  view.ground.add(padRing);
  // Truss pieces are merged into a single draw call per material on construction.
  mergeStaticGround(view, assets);
  view.ground.visible = false;

  return view;
}

/** Merge static truss meshes by material to keep launch draw calls bounded. */
function mergeStaticGround(view, assets) {
  view.ground.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(view.ground.matrixWorld).invert(),
    batches = new Map();
  view.ground.traverse((obj) => {
    if (!obj.isMesh) {
      return;
    }
    const key = obj.material;
    if (!batches.has(key)) {
      batches.set(key, []);
    }
    batches.get(key).push(obj);
  });
  for (const [material, meshes] of batches) {
    const positions = [],
      normals = [];
    for (const mesh of meshes) {
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      const m = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
      g.applyMatrix4(m);
      positions.push(...g.attributes.position.array);
      normals.push(...g.attributes.normal.array);
      g.dispose();
    }
    const g = assets.geometry(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    for (const mesh of meshes) {
      mesh.removeFromParent();
    }
    const merged = new THREE.Mesh(g, material);
    view.ground.add(merged);
  }
}
