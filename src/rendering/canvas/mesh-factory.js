import * as THREE from 'three';

/** Convert authoring geometry to triangles once; the frame loop only transforms them. */
export function createMeshFactory(resources) {
  const geometry = (source) => {
    const triangles = [];
    const shape = source.index ? source.toNonIndexed() : source;
    const positions = shape.attributes.position.array;
    for (let offset = 0; offset < positions.length; offset += 9) {
      triangles.push([
        new THREE.Vector3(positions[offset], positions[offset + 1], positions[offset + 2]),
        new THREE.Vector3(positions[offset + 3], positions[offset + 4], positions[offset + 5]),
        new THREE.Vector3(positions[offset + 6], positions[offset + 7], positions[offset + 8]),
      ]);
    }
    resources.track(source);
    if (shape !== source) {
      resources.track(shape);
    }
    return triangles;
  };
  const part = (shape, color, parent, position = [0, 0, 0], options = {}) => {
    const object = new THREE.Object3D();
    const value = Number.parseInt(color.replace('#', ''), 16);
    object.position.set(...position);
    object.userData = {
      triangles: geometry(shape),
      color: [(value >> 16) & 255, (value >> 8) & 255, value & 255],
      ...options,
    };
    parent.add(object);
    return object;
  };
  return { geometry, part };
}
