import * as THREE from 'three';
import { makeEarthTexture, makeCloudTexture, makeMoonTexture } from './planet-textures.js';
import { atmosphereVertex, atmosphereFragment } from './shaders.js';

/** Build immutable scene geometry once; runtime animation owns the returned object transforms. */
export function createPlanets(assets, scene) {
  const view = {};

  const geo = assets.geometry(new THREE.SphereGeometry(1, 72, 48));
  view.earthMaterial = assets.standard('#ffffff', {
    map: assets.texture(makeEarthTexture()),
    roughness: 0.86,
    metalness: 0.05,
    transparent: true,
  });
  view.earth = new THREE.Mesh(geo, view.earthMaterial);
  view.earth.rotation.set(0.13, -1.24, -0.15);
  view.earth.position.set(10, -1.8, -29);
  view.earth.scale.setScalar(15.8);
  scene.add(view.earth);
  view.cloudMaterial = assets.standard('#ffffff', {
    map: assets.texture(makeCloudTexture()),
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    roughness: 1,
    metalness: 0,
  });
  view.clouds = new THREE.Mesh(geo, view.cloudMaterial);
  view.clouds.scale.setScalar(1.009);
  view.clouds.rotation.y = 0.15;
  view.earth.add(view.clouds);
  view.atmosphereMaterial = assets.material(
    new THREE.ShaderMaterial({
      uniforms: { tint: { value: new THREE.Color('#409cf7') }, opacity: { value: 1.35 } },
      vertexShader: atmosphereVertex,
      fragmentShader: atmosphereFragment,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  view.atmosphere = new THREE.Mesh(geo, view.atmosphereMaterial);
  view.atmosphere.scale.setScalar(1.028);
  view.earth.add(view.atmosphere);
  view.outerAtmosphereMaterial = assets.material(
    new THREE.ShaderMaterial({
      uniforms: { tint: { value: new THREE.Color('#377cc2') }, opacity: { value: 0.28 } },
      vertexShader: atmosphereVertex,
      fragmentShader: atmosphereFragment,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  view.outerAtmosphere = new THREE.Mesh(geo, view.outerAtmosphereMaterial);
  view.outerAtmosphere.scale.setScalar(1.09);
  view.earth.add(view.outerAtmosphere);
  const moonMap = assets.texture(makeMoonTexture());
  view.moonMaterial = assets.standard('#d5d6d4', {
    map: moonMap,
    bumpMap: moonMap,
    bumpScale: 0.07,
    roughness: 1,
    metalness: 0,
  });
  view.moon = new THREE.Mesh(geo, view.moonMaterial);
  view.moon.position.set(-27, 12, -110);
  view.moon.scale.setScalar(2.5);
  view.moon.rotation.set(0.15, 2.3, 0.1);
  scene.add(view.moon);

  return view;
}
