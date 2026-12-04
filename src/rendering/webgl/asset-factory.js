import * as THREE from 'three';

/** Creates Three.js assets with one explicit owner for their entire lifetime. */
export function createAssetFactory(resources) {
  const geometry = (value) => resources.track(value);
  const material = (value) => resources.track(value);
  const texture = (value) => resources.track(value);
  const mesh = (shape, surface, parent) => {
    const object = new THREE.Mesh(geometry(shape), material(surface));
    parent?.add(object);
    return object;
  };
  const standard = (color, options = {}) =>
    material(
      new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.1, ...options }),
    );
  return { geometry, material, texture, mesh, standard };
}
