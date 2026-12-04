import * as THREE from 'three';

/** Author the approved low-poly mesh once; triangles are transformed during rendering. */
export function createSpacecraft(assets) {
  const view = {};

  view.ship = new THREE.Group();
  view.ship.position.set(3.5, 0, 1);
  view.orbiter = new THREE.Group();
  view.ship.add(view.orbiter);
  const pts = [
    new THREE.Vector2(0.025, -3.03),
    new THREE.Vector2(0.18, -2.85),
    new THREE.Vector2(0.37, -2.45),
    new THREE.Vector2(0.5, -1.85),
    new THREE.Vector2(0.57, -1.1),
    new THREE.Vector2(0.59, 0.72),
    new THREE.Vector2(0.5, 1.5),
    new THREE.Vector2(0.42, 1.8),
  ];
  const body = new THREE.LatheGeometry(pts, 16);
  body.rotateX(Math.PI / 2);
  body.scale(1, 0.84, 1);
  assets.part(body, '#e5e9e6', view.orbiter);
  const belly = assets.part(
    new THREE.SphereGeometry(1, 12, 7),
    '#172431',
    view.orbiter,
    [0, -0.26, -0.3],
  );
  belly.scale.set(0.55, 0.18, 2.04);
  const nose = assets.part(
    new THREE.SphereGeometry(1, 10, 6),
    '#172330',
    view.orbiter,
    [0, -0.015, -2.87],
  );
  nose.scale.set(0.19, 0.13, 0.25);
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.44, -1.25);
  wingShape.lineTo(0.85, -0.28);
  wingShape.lineTo(2.67, 1.36);
  wingShape.lineTo(2.56, 1.66);
  wingShape.lineTo(0.45, 1.45);
  wingShape.closePath();
  for (const side of [-1, 1]) {
    const wg = new THREE.ExtrudeGeometry(wingShape, { depth: 0.09, bevelEnabled: false, steps: 1 });
    wg.rotateX(Math.PI / 2);
    const wing = assets.part(wg, '#e3e7e5', view.orbiter, [0, -0.11, 0]);
    wing.scale.x = side;
    const leading = new THREE.Shape();
    leading.moveTo(0.44, -1.26);
    leading.lineTo(0.56, -1.15);
    leading.lineTo(2.67, 1.36);
    leading.lineTo(2.55, 1.43);
    leading.lineTo(0.75, -0.26);
    leading.closePath();
    const lg = new THREE.ShapeGeometry(leading);
    lg.rotateX(Math.PI / 2);
    const edge = assets.part(lg, '#263644', view.orbiter, [0, -0.075, 0], { double: true });
    edge.scale.x = side;
    const elev = assets.part(new THREE.BoxGeometry(1.3, 0.025, 0.055), '#40515c', view.orbiter, [
      side * 1.5,
      -0.066,
      1.4,
    ]);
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
    g.setIndex([0, 1, 2, 0, 2, 3]);
    assets.part(g, '#14364b', view.orbiter, [0, 0, 0], { double: true, glass: true });
    const sideWindow = assets.part(
      new THREE.BoxGeometry(0.02, 0.15, 0.43),
      '#102a3c',
      view.orbiter,
      [side * 0.455, 0.21, -1.7],
      { glass: true },
    );
    sideWindow.rotation.z = -side * 0.35;
  }
  const finShape = new THREE.Shape();
  finShape.moveTo(0.33, 0.28);
  finShape.lineTo(1.55, 1.8);
  finShape.lineTo(1.8, 1.76);
  finShape.lineTo(1.6, 0.27);
  finShape.closePath();
  const fg = new THREE.ExtrudeGeometry(finShape, { depth: 0.085, bevelEnabled: false });
  fg.rotateY(-Math.PI / 2);
  fg.translate(0.04, 0, 0);
  assets.part(fg, '#dbe2e2', view.orbiter);
  const cap = assets.part(
    new THREE.BoxGeometry(0.11, 0.12, 0.38),
    '#233541',
    view.orbiter,
    [0, 1.7, 1.48],
  );
  cap.rotation.x = 0.12;
  assets.part(new THREE.BoxGeometry(0.66, 0.025, 1.52), '#829299', view.orbiter, [0, 0.495, -0.33]);
  assets.part(new THREE.BoxGeometry(0.6, 0.03, 1.45), '#e9ece7', view.orbiter, [0, 0.512, -0.33]);
  view.shipLines = [];
  for (let z = -1; z <= 0.55; z += 0.31) {
    view.shipLines.push([new THREE.Vector3(-0.29, 0.534, z), new THREE.Vector3(0.29, 0.534, z)]);
  }
  view.shipLines.push([new THREE.Vector3(0, 0.538, -1.03), new THREE.Vector3(0, 0.538, 0.35)]);
  view.nozzlePositions = [
    [-0.31, -0.18, 2.14],
    [0.31, -0.18, 2.14],
    [0, 0.21, 2.14],
  ];
  for (const pos of view.nozzlePositions) {
    const ng = new THREE.CylinderGeometry(0.3, 0.2, 0.42, 10, 1, true);
    ng.rotateX(Math.PI / 2);
    assets.part(ng, '#253643', view.orbiter, [pos[0], pos[1], pos[2] - 0.17], { double: true });
  }
  view.stack = new THREE.Group();
  view.ship.add(view.stack);
  const tankGeo = new THREE.CapsuleGeometry(0.69, 3.8, 4, 12);
  tankGeo.rotateX(Math.PI / 2);
  view.tank = assets.part(tankGeo, '#d47c41', view.stack, [0, -0.88, 0.1]);
  view.boosters = [];
  for (const side of [-1, 1]) {
    const booster = new THREE.Group();
    booster.position.set(side * 1.19, -0.81, 0.28);
    view.stack.add(booster);
    view.boosters.push(booster);
    const g = new THREE.CylinderGeometry(0.26, 0.28, 4.5, 10);
    g.rotateX(Math.PI / 2);
    assets.part(g, '#e9e8e1', booster);
    const cone = new THREE.ConeGeometry(0.26, 0.7, 10);
    cone.rotateX(-Math.PI / 2);
    assets.part(cone, '#e5e6df', booster, [0, 0, -2.6]);
    for (const z of [-1.4, -0.3, 0.8, 1.7]) {
      const band = new THREE.CylinderGeometry(0.282, 0.282, 0.09, 10, 1, true);
      band.rotateX(Math.PI / 2);
      assets.part(band, '#35434b', booster, [0, 0, z], { double: true });
    }
  }

  return view;
}
