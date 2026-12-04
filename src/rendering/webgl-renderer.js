import * as THREE from 'three';
import { CONFIG } from '../game/config.js';
import { TAU, clamp, lerp, smooth, seeded, noise } from './math.js';
import { assertCanvas, normalizeQuality, readViewport } from './canvas-utils.js';
import { ResourceTracker } from './resource-tracker.js';
import { disposeAll, cleanUpFailedInitialization } from './lifecycle.js';
import { createAssetFactory } from './webgl/asset-factory.js';
import { createPlanets } from './webgl/planets.js';
import { createSpacecraft } from './webgl/spacecraft.js';
import { createLaunchpad } from './webgl/launchpad.js';

/** Three.js rendering adapter. It renders supplied state and never advances the simulation. */
export class SpaceScene {
  constructor(canvasElement, { onContextLost = () => {}, onContextRestored = () => {} } = {}) {
    assertCanvas(canvasElement);
    this.canvas = canvasElement;
    this.disposed = false;
    this.contextIsLost = false;
    this.resources = new ResourceTracker();
    this.assets = createAssetFactory(this.resources);
    this.visibleEntityIds = new Set();
    this.worldTarget = new THREE.Vector3();
    this.spaceColor = new THREE.Color('#050914');
    this.skyColor = new THREE.Color('#17374d');
    this.backgroundColor = new THREE.Color();
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: canvasElement,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.12;
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color('#050914');
      this.camera = new THREE.PerspectiveCamera(47, 1, 0.08, 380);
      this.camera.position.set(0, 1, 16);
      this.lookAt = new THREE.Vector3(0, 0, 0);
      this.camera.lookAt(this.lookAt);
      this.quality = 'balanced';
      this.entityViews = new Map();
      this.entityPool = { gate: [], rock: [], fuel: [] };
      this.time = 0;
      this.frameDt = 0;
      this.earthAlpha = 1;
      this.initialized = false;
      this.tmp = new THREE.Vector3();
      this.targetCamera = new THREE.Vector3();
      this.targetLook = new THREE.Vector3();
      this.targetQuat = new THREE.Quaternion();
      this.targetEuler = new THREE.Euler();
      this.onLost = (event) => {
        if (this.disposed) {
          return;
        }
        event.preventDefault();
        this.contextIsLost = true;
        onContextLost(event);
      };
      this.onRestored = (event) => {
        if (this.disposed) {
          return;
        }
        this.contextIsLost = false;
        this.resize();
        onContextRestored(event);
      };
      canvasElement.addEventListener('webglcontextlost', this.onLost);
      canvasElement.addEventListener('webglcontextrestored', this.onRestored);
      this.scene.add(new THREE.AmbientLight('#9bb9d3', 0.32));
      this.scene.add(new THREE.HemisphereLight('#c3e1ff', '#151727', 1.0));
      const sun = new THREE.DirectionalLight('#fff0dc', 3.8);
      sun.position.set(-12, 18, 12);
      this.scene.add(sun);
      const fill = new THREE.DirectionalLight('#6ba9d9', 1.6);
      fill.position.set(10, -5, 7);
      this.scene.add(fill);
      this._makeStars();
      this.planets = createPlanets(this.assets, this.scene);
      this.vehicle = createSpacecraft(this.assets, this.scene);
      this.launchpad = createLaunchpad(this.assets, this.scene);
      this._makeEntityAssets();
      this._makeParticles();
      this._makeSpeedLines();
      this.resize();
    } catch (error) {
      cleanUpFailedInitialization(this, error);
    }
  }

  _makeStars() {
    const rnd = seeded(614),
      n = 1250,
      pos = new Float32Array(n * 3),
      col = new Float32Array(n * 3),
      size = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const theta = rnd() * TAU,
        z = rnd() * 2 - 1,
        r = 135 + rnd() * 70,
        s = Math.sqrt(1 - z * z);
      pos[i * 3] = Math.cos(theta) * s * r;
      pos[i * 3 + 1] = z * r;
      pos[i * 3 + 2] = Math.sin(theta) * s * r;
      const b = 0.17 + Math.pow(rnd(), 3) * 0.7;
      col[i * 3] = b * (0.8 + rnd() * 0.2);
      col[i * 3 + 1] = b * (0.86 + rnd() * 0.14);
      col[i * 3 + 2] = b;
      size[i] = 0.75 + rnd() * 1.5;
    }
    const geo = this.assets.geometry(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
    this.starMaterial = this.assets.material(
      new THREE.ShaderMaterial({
        uniforms: { opacity: { value: 0.9 }, pixelRatio: { value: 1 } },
        vertexShader: `attribute float size; varying vec3 vColor; uniform float pixelRatio; void main(){vColor=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_PointSize=size*pixelRatio;}`,
        fragmentShader: `varying vec3 vColor;uniform float opacity;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.08,d);gl_FragColor=vec4(vColor,a*opacity);}`,
        transparent: true,
        depthWrite: false,
        vertexColors: true,
      }),
    );
    this.stars = new THREE.Points(geo, this.starMaterial);
    this.scene.add(this.stars);
  }

  _makeEntityAssets() {
    this.entityRoot = new THREE.Group();
    this.scene.add(this.entityRoot);
    this.gateGeo = this.assets.geometry(new THREE.TorusGeometry(1.05, 0.052, 8, 52));
    this.gateTrimGeo = this.assets.geometry(
      new THREE.TorusGeometry(1.19, 0.018, 5, 32, Math.PI * 0.34),
    );
    this.gateMat = this.assets.standard('#a5f2ff', {
      emissive: '#45bfd7',
      emissiveIntensity: 1.8,
      metalness: 0.1,
      roughness: 0.4,
    });
    this.gateTrimMat = this.assets.material(
      new THREE.MeshBasicMaterial({ color: '#77d9e9', transparent: true, opacity: 0.65 }),
    );
    this.rockMat = this.assets.standard('#73818b', { roughness: 1, metalness: 0.05 });
    this.rockGeos = [];
    for (let n = 0; n < 4; n++) {
      const g = new THREE.IcosahedronGeometry(0.6, 1),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          r = 0.82 + noise(x * 9 + n * 11, y * 9 + z * 3) * 0.18;
        p.setXYZ(i, x * r, y * r, z * r);
      }
      g.computeVertexNormals();
      this.rockGeos.push(this.assets.geometry(g));
    }
    this.warnGeo = this.assets.geometry(new THREE.TorusGeometry(0.76, 0.012, 4, 24, Math.PI * 0.4));
    this.warnMat = this.assets.material(
      new THREE.MeshBasicMaterial({ color: '#f2a66f', transparent: true, opacity: 0.6 }),
    );
    this.fuelGeo = this.assets.geometry(new THREE.OctahedronGeometry(0.33, 0));
    this.fuelRingGeo = this.assets.geometry(new THREE.TorusGeometry(0.47, 0.018, 4, 24));
    this.fuelMat = this.assets.standard('#c7f7ff', {
      emissive: '#4cd4e4',
      emissiveIntensity: 1.9,
      metalness: 0.25,
      roughness: 0.3,
    });
    this.fuelRingMat = this.assets.material(
      new THREE.MeshBasicMaterial({ color: '#62ddef', transparent: true, opacity: 0.8 }),
    );
  }

  _entity(kind, id) {
    const group = this.entityPool[kind]?.pop() || new THREE.Group();
    if (!group.children.length) {
      if (kind === 'gate') {
        group.add(new THREE.Mesh(this.gateGeo, this.gateMat));
        for (let i = 0; i < 3; i++) {
          const arc = new THREE.Mesh(this.gateTrimGeo, this.gateTrimMat);
          arc.rotation.z = (i * TAU) / 3;
          group.add(arc);
        }
      } else if (kind === 'rock') {
        const mesh = new THREE.Mesh(this.rockGeos[Math.abs(Number(id) || 0) % 4], this.rockMat);
        group.add(mesh);
        const warnings = new THREE.Group();
        for (let i = 0; i < 3; i++) {
          const arc = new THREE.Mesh(this.warnGeo, this.warnMat);
          arc.rotation.z = (i * TAU) / 3;
          warnings.add(arc);
        }
        group.add(warnings);
      } else {
        group.add(new THREE.Mesh(this.fuelGeo, this.fuelMat));
        const ring = new THREE.Mesh(this.fuelRingGeo, this.fuelRingMat);
        ring.rotation.x = 0.45;
        group.add(ring);
      }
    }
    group.userData.kind = kind;
    group.visible = true;
    this.entityRoot.add(group);
    return group;
  }

  _makeParticles() {
    this.particleCount = 160;
    this.particleState = Array.from({ length: this.particleCount }, () => ({
      life: 0,
      max: 1,
      vx: 0,
      vy: 0,
      vz: 0,
    }));
    this.particlePositions = new Float32Array(this.particleCount * 3);
    this.particleColors = new Float32Array(this.particleCount * 3);
    for (let i = 0; i < this.particleCount; i++) {
      this.particlePositions[i * 3 + 2] = 500;
    }
    const g = this.assets.geometry(new THREE.BufferGeometry());
    g.setAttribute(
      'position',
      new THREE.BufferAttribute(this.particlePositions, 3).setUsage(THREE.DynamicDrawUsage),
    );
    g.setAttribute(
      'color',
      new THREE.BufferAttribute(this.particleColors, 3).setUsage(THREE.DynamicDrawUsage),
    );
    this.particleMat = this.assets.material(
      new THREE.PointsMaterial({
        size: 0.15,
        map: this.vehicle.glowTexture,
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    this.particles = new THREE.Points(g, this.particleMat);
    this.particles.frustumCulled = false;
    this.scene.add(this.particles);
  }

  _makeSpeedLines() {
    const rnd = seeded(334),
      n = 30,
      p = new Float32Array(n * 6);
    this.speedLineSeeds = [];
    for (let i = 0; i < n; i++) {
      const side = rnd() > 0.5 ? 1 : -1;
      this.speedLineSeeds.push({
        x: side * (5 + rnd() * 12),
        y: (rnd() - 0.5) * 18,
        z: rnd() * 65,
      });
    }
    const g = this.assets.geometry(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage));
    this.speedMat = this.assets.material(
      new THREE.LineBasicMaterial({
        color: '#7eb4cc',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.speedLines = new THREE.LineSegments(g, this.speedMat);
    this.speedLines.frustumCulled = false;
    this.scene.add(this.speedLines);
  }

  resize() {
    if (this.disposed || this.contextIsLost) {
      return;
    }
    const { width, height, mobile, pixelRatio } = readViewport(this.canvas, {
      quality: this.quality,
      backend: 'webgl',
    });
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = mobile ? 55 : 47;
    this.camera.updateProjectionMatrix();
    if (this.starMaterial) {
      this.starMaterial.uniforms.pixelRatio.value = pixelRatio;
    }
  }

  setQuality(value) {
    if (this.disposed) {
      return;
    }
    this.quality = normalizeQuality(value);
    this.resize();
    this.planets.outerAtmosphere.visible = this.quality !== 'low';
    this.planets.clouds.visible = true;
    this.stars.geometry.setDrawRange(0, this.quality === 'low' ? 700 : 1250);
  }

  burst(kind, x = 0, y = 0) {
    if (this.disposed || this.contextIsLost) {
      return;
    }
    const color = new THREE.Color(
        kind === 'damage' || kind === 'hit' ? '#f67f68' : kind === 'fuel' ? '#71e5ef' : '#c5f59f',
      ),
      count = this.quality === 'low' ? 9 : 20;
    let made = 0;
    for (let i = 0; i < this.particleCount && made < count; i++) {
      const p = this.particleState[i];
      if (p.life > 0) {
        continue;
      }
      const angle = Math.random() * TAU,
        speed = 1 + Math.random() * 3;
      p.life = p.max = 0.35 + Math.random() * 0.35;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.vz = (Math.random() - 0.2) * 4;
      this.particlePositions[i * 3] = x * CONFIG.xScale;
      this.particlePositions[i * 3 + 1] = y * CONFIG.yScale;
      this.particlePositions[i * 3 + 2] = 0.1;
      this.particleColors[i * 3] = color.r;
      this.particleColors[i * 3 + 1] = color.g;
      this.particleColors[i * 3 + 2] = color.b;
      p.r = color.r;
      p.g = color.g;
      p.b = color.b;
      made++;
    }
  }

  update(state, dt = 0, entities = []) {
    if (this.disposed || this.contextIsLost) {
      return;
    }
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    this.frameDt = dt;
    const time = Number.isFinite(state.visualTime) ? state.visualTime : this.time + dt;
    this.time = time;
    const elapsed = clamp(state.elapsed || 0, 0, CONFIG.duration),
      menu = state.mode === 'menu' || state.mode === 'boot',
      launch = !menu && elapsed < CONFIG.launchDuration && state.mode !== 'results';
    const paused = state.mode === 'paused',
      small = this.width < 768,
      transition = smooth(5.5, CONFIG.launchDuration, elapsed),
      lunar = menu ? 0 : smooth(39, 49, elapsed),
      damp = 1 - Math.exp(-dt * 5.5);
    const stableTime = state.reducedMotion ? 0 : time;
    this._updateWorld(menu, launch, transition, lunar, elapsed, stableTime, damp);
    // Hero / launch show model detail; the flight silhouette fits a 2.1-unit gate.
    const craftScale = menu ? 1 : launch ? lerp(1, 0.36, transition) : 0.36;
    this.vehicle.craft.scale.lerp(
      this.tmp.setScalar(craftScale),
      this.initialized ? Math.min(1, damp * 1.7) : 1,
    );
    const px = (state.x || 0) * CONFIG.xScale,
      py = (state.y || 0) * CONFIG.yScale;
    if (menu) {
      this.tmp.set(small ? 1.0 : 3.65, small ? 0.8 : -0.1, small ? -1.0 : 1.25);
      this.vehicle.craft.position.lerp(this.tmp, this.initialized ? damp : 1);
      this.targetEuler.set(
        0.2 + Math.sin(stableTime * 0.24) * 0.025,
        -0.68 + Math.sin(stableTime * 0.13) * 0.04,
        -0.12,
      );
      this.targetQuat.setFromEuler(this.targetEuler);
      this.vehicle.craft.quaternion.slerp(this.targetQuat, this.initialized ? damp : 1);
      this.targetCamera.set(small ? -1.2 : 0, small ? 2.3 : 1.65, small ? 18 : 16);
      this.targetLook.set(small ? 0.7 : 0, 0.15, 0);
    } else if (launch) {
      this.tmp.set(px * transition, py * transition, 0);
      this.vehicle.craft.position.lerp(this.tmp, this.initialized ? damp : 1);
      this.targetEuler.set(lerp(Math.PI / 2, 0, transition), lerp(-0.18, 0, transition), -0.015);
      this.targetQuat.setFromEuler(this.targetEuler);
      this.vehicle.craft.quaternion.slerp(this.targetQuat, damp * 1.5);
      this.targetCamera.set(
        lerp(small ? 7.3 : 9.6, 0, transition),
        lerp(3.1, 3.6, transition),
        lerp(small ? 21 : 17, small ? 14 : 11.3, transition),
      );
      this.targetLook.set(
        lerp(-0.6, px * 0.12, transition),
        lerp(0.0, py * 0.13 + 0.6, transition),
        lerp(0, -10, transition),
      );
    } else {
      // Position is authoritative; smoothing lives in the gameplay simulation.
      this.vehicle.craft.position.set(px, py, 0);
      const bank = clamp(-(state.vx || 0) * 0.095, -0.28, 0.28) * (state.reducedMotion ? 0.3 : 1);
      const pitch = clamp((state.vy || 0) * 0.028, -0.08, 0.08);
      this.targetEuler.set(pitch, clamp(-(state.vx || 0) * 0.018, -0.08, 0.08), bank);
      this.targetQuat.setFromEuler(this.targetEuler);
      this.vehicle.craft.quaternion.slerp(this.targetQuat, damp * 1.6);
      const wide = state.cameraMode === 'wide';
      this.targetCamera.set(px * 0.15, 3.7 + py * 0.13, (small ? 14.3 : 11.4) + (wide ? 3.5 : 0));
      this.targetLook.set(px * 0.09, 0.55 + py * 0.12, -11);
    }
    const cameraBlend = this.initialized ? Math.min(1, damp * 1.25) : 1;
    this.camera.position.lerp(this.targetCamera, cameraBlend);
    this.lookAt.lerp(this.targetLook, cameraBlend);
    this.camera.lookAt(this.lookAt);
    this._updateCraft(state, elapsed, menu, launch, transition, stableTime);
    const showEntities = !menu && !launch && ['playing', 'paused', 'results'].includes(state.mode);
    this.entityRoot.visible = showEntities;
    const seen = this.visibleEntityIds;
    seen.clear();
    if (showEntities) {
      for (const item of entities) {
        if (item.resolved || item.z > 6 || item.z < -120 || !this.entityPool[item.kind]) {
          continue;
        }
        seen.add(item.id);
        let view = this.entityViews.get(item.id);
        if (!view) {
          view = this._entity(item.kind, item.id);
          this.entityViews.set(item.id, view);
        }
        view.position.set(item.x * CONFIG.xScale, item.y * CONFIG.yScale, item.z);
        view.visible = true;
        if (item.kind === 'gate') {
          view.rotation.z = Math.sin(elapsed * 0.3) * 0.04;
        } else if (item.kind === 'rock') {
          view.children[0].rotation.set(
            elapsed * 0.17 + (Number(item.id) || 0),
            elapsed * 0.25,
            elapsed * 0.08,
          );
          view.children[1].rotation.z = -elapsed * 0.3;
          view.children[1].visible = item.z > -35;
        } else {
          view.rotation.set(elapsed * 0.6, elapsed * 0.8, elapsed * 0.18);
        }
      }
    }
    for (const [id, view] of this.entityViews) {
      if (!seen.has(id)) {
        view.visible = false;
        view.removeFromParent();
        this.entityPool[view.userData.kind].push(view);
        this.entityViews.delete(id);
      }
    }
    this._updateParticles(paused ? 0 : dt);
    const speed =
      state.boost && !menu && !launch && !paused ? 0.22 : !menu && !launch && !paused ? 0.055 : 0;
    this.speedMat.opacity = state.reducedMotion ? 0 : speed;
    const sp = this.speedLines.geometry.attributes.position.array;
    for (let i = 0; i < this.speedLineSeeds.length; i++) {
      const p = this.speedLineSeeds[i],
        z = 8 - ((p.z + elapsed * (state.boost ? 25 : 14)) % 70);
      sp[i * 6] = sp[i * 6 + 3] = p.x;
      sp[i * 6 + 1] = sp[i * 6 + 4] = p.y;
      sp[i * 6 + 2] = z;
      sp[i * 6 + 5] = z - (state.boost ? 2.2 : 0.6);
    }
    this.speedLines.geometry.attributes.position.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    this.initialized = true;
  }

  _updateWorld(menu, launch, transition, lunar, elapsed, time, damp) {
    const alphaTarget = launch ? transition : 1;
    this.earthAlpha = lerp(this.earthAlpha, alphaTarget, this.initialized ? damp : 1);
    this.planets.earth.visible = this.earthAlpha > 0.005;
    this.planets.earthMaterial.opacity = this.earthAlpha;
    this.planets.cloudMaterial.opacity = 0.7 * this.earthAlpha;
    this.planets.atmosphereMaterial.uniforms.opacity.value = 1.48 * this.earthAlpha;
    this.planets.outerAtmosphereMaterial.uniforms.opacity.value = 0.27 * this.earthAlpha;
    const earthTarget = menu
      ? this.worldTarget.set(10, -1.8, -29)
      : this.worldTarget.set(lerp(16, 48, lunar), lerp(-20, -30, lunar), lerp(-40, -76, lunar));
    this.planets.earth.position.lerp(earthTarget, this.initialized ? damp : 1);
    const er = menu ? 15.8 : lerp(26, 25, lunar);
    this.planets.earth.scale.lerp(this.tmp.setScalar(er), this.initialized ? damp : 1);
    this.planets.earth.rotation.y = -1.24 + time * 0.006;
    this.planets.clouds.rotation.y = 0.15 + time * 0.006;
    this.planets.moon.position.lerp(
      this.tmp.set(lerp(-27, -7, lunar), lerp(12, -1, lunar), lerp(-110, -58, lunar)),
      this.initialized ? damp : 1,
    );
    this.planets.moon.scale.setScalar(lerp(2.5, 22, lunar));
    this.planets.moon.visible = !launch || transition > 0.5;
    this.starMaterial.uniforms.opacity.value = launch ? lerp(0.04, 0.92, transition) : 0.92;
    this.stars.rotation.y = time * 0.0007;
    this.launchpad.ground.visible = launch;
    this.launchpad.ground.position.y = -4.5 - Math.pow(Math.max(0, elapsed), 1.8) * 0.7;
    const ga = 1 - smooth(6.1, 7.6, elapsed);
    for (const mat of this.launchpad.groundMaterials) {
      mat.opacity = ga;
    }
    this.scene.background.copy(
      launch
        ? this.backgroundColor.copy(this.skyColor).lerp(this.spaceColor, smooth(1.5, 7.3, elapsed))
        : this.spaceColor,
    );
  }

  _updateCraft(state, elapsed, menu, launch, transition, time) {
    this.vehicle.launchStack.visible = launch && elapsed < 7.7;
    const separation = smooth(4.4, 6.4, elapsed);
    for (let i = 0; i < this.vehicle.boosters.length; i++) {
      const sign = i === 0 ? -1 : 1;
      this.vehicle.boosters[i].position.set(
        sign * (1.19 + separation * 3.9),
        -0.81 - separation * 2.5,
        0.28 + separation * 6.5,
      );
      this.vehicle.boosters[i].rotation.y = sign * separation * 0.4;
    }
    const tankSeparation = smooth(6, 7.8, elapsed);
    this.vehicle.externalTank.position.set(0, -0.88 - tankSeparation * 5, 0.1 + tankSeparation * 5);
    const idle = menu ? 0.4 : 1,
      boost = state.boost ? 1.55 : 1,
      power = launch ? lerp(0.4, 1.5, smooth(0, 2, elapsed)) : idle * boost;
    this.vehicle.plumeMaterial.uniforms.time.value = time;
    this.vehicle.plumeMaterial.uniforms.power.value = power;
    this.vehicle.plumeMaterial.uniforms.launch.value = launch ? 1 - transition : 0;
    for (let i = 0; i < this.vehicle.plumes.length; i++) {
      this.vehicle.plumes[i].scale.z =
        (menu ? 0.65 : launch ? 1.6 : state.boost ? 1.8 : 1.05) *
        (1 + Math.sin(time * 31 + i) * 0.05);
      this.vehicle.glows[i].material.opacity = (menu ? 0.48 : 0.8) * Math.min(power, 1.35);
      this.vehicle.glows[i].material.color.set(launch ? '#ffbd74' : '#84ddff');
    }
    const hit = clamp(state.hitFlash || 0, 0, 1);
    this.vehicle.damageShell.visible = hit > 0.01;
    this.vehicle.damageShell.material.opacity = hit * 0.18;
    this.vehicle.damageShell.material.color.set(state.shield <= 1 ? '#ff927e' : '#7adbff');
    this.vehicle.orbiter.position.y =
      menu && !state.reducedMotion ? Math.sin(time * 0.7) * 0.075 : 0;
  }

  _updateParticles(dt) {
    for (let i = 0; i < this.particleCount; i++) {
      const p = this.particleState[i];
      if (p.life <= 0) {
        continue;
      }
      p.life -= dt;
      const offset = i * 3;
      if (p.life <= 0) {
        this.particlePositions[offset + 2] = 500;
        continue;
      }
      this.particlePositions[offset] += p.vx * dt;
      this.particlePositions[offset + 1] += p.vy * dt;
      this.particlePositions[offset + 2] += p.vz * dt;
      const alpha = p.life / p.max;
      this.particleColors[offset] = p.r * alpha;
      this.particleColors[offset + 1] = p.g * alpha;
      this.particleColors[offset + 2] = p.b * alpha;
    }
    this.particles.geometry.attributes.position.needsUpdate = true;
    this.particles.geometry.attributes.color.needsUpdate = true;
  }

  getStats() {
    const info = this.renderer?.info;
    return {
      renderer: 'webgl',
      webgl: true,
      disposed: this.disposed,
      contextLost: this.contextIsLost,
      calls: info?.render.calls ?? 0,
      drawCalls: info?.render.calls ?? 0,
      triangles: info?.render.triangles ?? 0,
      points: info?.render.points ?? 0,
      lines: info?.render.lines ?? 0,
      geometries: info?.memory.geometries ?? 0,
      textures: info?.memory.textures ?? 0,
      width: this.width,
      height: this.height,
      pixelRatio: this.renderer?.getPixelRatio() ?? 1,
      quality: this.quality,
    };
  }

  dispose() {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    disposeAll(
      [
        () => this.canvas.removeEventListener('webglcontextlost', this.onLost),
        () => this.canvas.removeEventListener('webglcontextrestored', this.onRestored),
        () => this.resources.dispose(),
        () => this.renderer?.dispose(),
        () => this.renderer?.forceContextLoss(),
        () => {
          this.entityViews?.clear();
          this.visibleEntityIds.clear();
          for (const pool of Object.values(this.entityPool ?? {})) {
            pool.length = 0;
          }
        },
        () => {
          this.scene?.clear();
          this.vehicle = null;
          this.planets = null;
          this.launchpad = null;
          this.particleState = [];
        },
      ],
      'WebGL renderer cleanup failed.',
    );
  }
}
