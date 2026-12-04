import * as THREE from 'three';
import { TAU, seeded as random } from '../math.js';

/** Author the approved low-poly mesh once; triangles are transformed during rendering. */
export function createLaunchpad(assets) {
  const view = {};

  view.ground = new THREE.Group();
  view.ground.position.y = -4.5;
  assets.part(new THREE.BoxGeometry(65, 0.5, 60), '#283d46', view.ground, [0, -0.55, 0]);
  assets.part(new THREE.BoxGeometry(17, 0.16, 16), '#697a80', view.ground, [0, -0.22, 0]);
  assets.part(new THREE.BoxGeometry(5.6, 0.7, 5.3), '#75878d', view.ground, [0, 0.19, 0]);
  assets.part(new THREE.BoxGeometry(1.8, 0.08, 8), '#26353e', view.ground, [0, 0.59, 1.5]);
  const r = random(42);
  for (let i = 0; i < 7; i++) {
    const angle = r() * TAU,
      dist = 13 + r() * 16;
    assets.part(
      new THREE.BoxGeometry(2 + r() * 4, 1 + r() * 1.5, 2 + r() * 3),
      '#526976',
      view.ground,
      [Math.cos(angle) * dist, 0.2, Math.sin(angle) * dist],
    );
  }
  view.towerLines = [];
  const add = (a, b) =>
    view.towerLines.push([
      new THREE.Vector3(a[0] - 3.9, a[1], a[2] - 0.8),
      new THREE.Vector3(b[0] - 3.9, b[1], b[2] - 0.8),
    ]);
  for (const x of [-0.6, 0.6]) {
    for (const z of [-0.6, 0.6]) {
      add([x, 0, z], [x, 9, z]);
    }
  }
  for (let y = 0; y <= 9; y += 1.5) {
    add([-0.6, y, -0.6], [0.6, y, -0.6]);
    add([-0.6, y, 0.6], [0.6, y, 0.6]);
    add([-0.6, y, -0.6], [-0.6, y, 0.6]);
    add([0.6, y, -0.6], [0.6, y, 0.6]);
    if (y < 9) {
      add([-0.6, y, 0.6], [0.6, y + 1.5, 0.6]);
      add([0.6, y, -0.6], [-0.6, y + 1.5, -0.6]);
    }
  }
  assets.part(new THREE.BoxGeometry(1.8, 0.6, 1.8), '#b69c79', view.ground, [-3.9, 9.1, -0.8]);
  for (const y of [3.5, 6.2]) {
    assets.part(new THREE.BoxGeometry(2.5, 0.2, 0.65), '#89979b', view.ground, [-2.6, y, -0.8]);
  }

  return view;
}
