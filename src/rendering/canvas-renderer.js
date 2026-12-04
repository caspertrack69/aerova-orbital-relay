import * as THREE from 'three';
import { CONFIG } from '../game/config.js';
import { TAU, clamp, lerp, smooth, seeded as random } from './math.js';
import { assertCanvas, normalizeQuality, readViewport, requireContext2D } from './canvas-utils.js';
import { ResourceTracker } from './resource-tracker.js';
import { disposeAll, cleanUpFailedInitialization } from './lifecycle.js';
import { createMeshFactory } from './canvas/mesh-factory.js';
import { makePlanet } from './canvas/planets.js';
import { createSpacecraft } from './canvas/spacecraft.js';
import { createLaunchpad } from './canvas/launchpad.js';

/** Perspective software renderer. It owns geometry/projection but never gameplay state or a RAF loop. */
export class CanvasSpaceScene {
  constructor(canvas, { onContextLost = () => {}, onContextRestored = () => {} } = {}) {
    assertCanvas(canvas);
    this.canvas = canvas;
    this.disposed = false;
    this.contextIsLost = false;
    this.resources = new ResourceTracker();
    this.assets = createMeshFactory(this.resources);
    try {
      this.ctx = requireContext2D(canvas, { alpha: false, desynchronized: true });
      this.camera = new THREE.PerspectiveCamera(47, 1, 0.1, 400);
      this.camera.position.set(0, 1.6, 16);
      this.look = new THREE.Vector3(0, 0.15, 0);
      this.camera.lookAt(this.look);
      this.camera.updateMatrixWorld();
      this.targetCamera = new THREE.Vector3();
      this.targetLook = new THREE.Vector3();
      this.temp = new THREE.Vector3();
      this.quaternion = new THREE.Quaternion();
      this.euler = new THREE.Euler();
      this.light = new THREE.Vector3(-0.65, 0.72, 0.65).normalize();
      this.fill = new THREE.Vector3(0.7, -0.3, 0.5).normalize();
      this.quality = 'balanced';
      this.commands = [];
      this.particles = [];
      this.triangleCount = 0;
      this.calls = 0;
      this.time = 0;
      this.ready = false;
      this.earth = makePlanet('earth');
      this.moon = makePlanet('moon');
      this.earthPosition = new THREE.Vector3(10, -1.8, -29);
      this.earthRadius = 15.8;
      this.earthOpacity = 1;
      this.moonPosition = new THREE.Vector3(-25, 11, -110);
      const rnd = random(614);
      this.stars = Array.from({ length: 530 }, () => ({
        x: rnd(),
        y: rnd(),
        r: 0.35 + rnd() * 0.8,
        a: 0.15 + Math.pow(rnd(), 3) * 0.7,
      }));
      this.vehicle = createSpacecraft(this.assets);
      this.launchpad = createLaunchpad(this.assets);
      this.rockGeometry = this.assets.geometry(new THREE.IcosahedronGeometry(0.6, 1));
      this.onLost = (event) => {
        if (this.disposed) {
          return;
        }
        event.preventDefault?.();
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
      canvas.addEventListener('contextlost', this.onLost);
      canvas.addEventListener('contextrestored', this.onRestored);
      this.projectionPoint = new THREE.Vector3();
      this.triangleScratch = Object.fromEntries(
        ['a', 'b', 'c', 'edge', 'normal', 'center', 'view', 'half'].map((key) => [
          key,
          new THREE.Vector3(),
        ]),
      );
      this.lineStart = new THREE.Vector3();
      this.lineEnd = new THREE.Vector3();
      this.entityMatrix = new THREE.Matrix4();
      this.entityPosition = new THREE.Vector3();
      this.entityRotation = new THREE.Quaternion();
      this.entityEuler = new THREE.Euler();
      this.entityScale = new THREE.Vector3(1, 1, 1);
      this.resize();
    } catch (error) {
      cleanUpFailedInitialization(this, error);
    }
  }

  resize() {
    if (this.disposed || this.contextIsLost) {
      return;
    }
    const { width, height, mobile, pixelRatio } = readViewport(this.canvas, {
      quality: this.quality,
      backend: 'canvas',
    });
    this.width = width;
    this.height = height;
    this.dpr = pixelRatio;
    this.canvas.width = Math.round(width * pixelRatio);
    this.canvas.height = Math.round(height * pixelRatio);
    this.ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    this.camera.aspect = width / height;
    this.camera.fov = mobile ? 55 : 47;
    this.camera.updateProjectionMatrix();
    this.focal = height / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
  }
  setQuality(value) {
    if (this.disposed) {
      return;
    }
    this.quality = normalizeQuality(value);
    this.resize();
  }
  project(vector) {
    const viewPoint = this.projectionPoint
      .copy(vector)
      .applyMatrix4(this.camera.matrixWorldInverse);
    const depth = -viewPoint.z;
    if (depth < 0.12) {
      return null;
    }
    return {
      x: this.width / 2 + (viewPoint.x * this.focal) / depth,
      y: this.height / 2 - (viewPoint.y * this.focal) / depth,
      depth,
      scale: this.focal / depth,
    };
  }
  _enqueueGroup(root) {
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      if (!obj.visible || !obj.userData.triangles) {
        return;
      }
      let parent = obj.parent;
      while (parent) {
        if (!parent.visible) {
          return;
        }
        parent = parent.parent;
      }
      this._enqueueTriangles(obj.userData.triangles, obj.matrixWorld, obj.userData);
    });
  }
  _enqueueTriangles(triangles, matrix, style) {
    const determinant = matrix.determinant() < 0 ? -1 : 1;
    const { a, b, c, edge, normal, center, view, half } = this.triangleScratch;
    for (const tri of triangles) {
      a.copy(tri[0]).applyMatrix4(matrix);
      b.copy(tri[1]).applyMatrix4(matrix);
      c.copy(tri[2]).applyMatrix4(matrix);
      normal.copy(b).sub(a).cross(edge.copy(c).sub(a)).normalize().multiplyScalar(determinant);
      center
        .copy(a)
        .add(b)
        .add(c)
        .multiplyScalar(1 / 3);
      view.copy(this.camera.position).sub(center).normalize();
      if (!style.double && normal.dot(view) < 0) {
        continue;
      }
      if (style.double && normal.dot(view) < 0) {
        normal.negate();
      }
      const pa = this.project(a),
        pb = this.project(b),
        pc = this.project(c);
      if (!pa || !pb || !pc) {
        continue;
      }
      if (
        (pa.x < 0 && pb.x < 0 && pc.x < 0) ||
        (pa.x > this.width && pb.x > this.width && pc.x > this.width) ||
        (pa.y < 0 && pb.y < 0 && pc.y < 0) ||
        (pa.y > this.height && pb.y > this.height && pc.y > this.height)
      ) {
        continue;
      }
      const light =
        0.26 +
        Math.max(0, normal.dot(this.light)) * 0.7 +
        Math.max(0, normal.dot(this.fill)) * 0.14;
      const spec = style.glass
        ? Math.pow(Math.max(0, normal.dot(half.copy(this.light).add(view).normalize())), 20) * 90
        : 0;
      const col = style.color || [220, 225, 223];
      const color = `rgb(${Math.min(255, col[0] * light + spec) | 0},${Math.min(255, col[1] * light + spec) | 0},${Math.min(255, col[2] * light + spec * 1.15) | 0})`;
      this.commands.push({
        type: 'tri',
        depth: (pa.depth + pb.depth + pc.depth) / 3,
        a: pa,
        b: pb,
        c: pc,
        color,
      });
      this.triangleCount++;
    }
  }
  _enqueueLine(a, b, matrix, color, width = 1) {
    const pa = this.project(this.lineStart.copy(a).applyMatrix4(matrix)),
      pb = this.project(this.lineEnd.copy(b).applyMatrix4(matrix));
    if (pa && pb) {
      this.commands.push({
        type: 'line',
        depth: (pa.depth + pb.depth) / 2,
        a: pa,
        b: pb,
        color,
        width,
      });
    }
  }
  _drawPlanet(planet, position, radius, opacity = 1) {
    const p = this.project(position);
    if (!p || opacity <= 0.001) {
      return;
    }
    const r = (radius * p.scale) / planet.radiusFactor;
    this.ctx.save();
    this.ctx.globalAlpha = opacity;
    this.ctx.drawImage(planet.canvas, p.x - r, p.y - r, r * 2, r * 2);
    this.ctx.restore();
    this.calls++;
  }
  _drawBackground(launch, transition, lunar) {
    const c = this.ctx,
      w = this.width,
      h = this.height;
    c.fillStyle = '#040914';
    c.fillRect(0, 0, w, h);
    if (launch) {
      const sky = c.createLinearGradient(0, 0, 0, h);
      const a = 1 - transition;
      sky.addColorStop(0, `rgba(13,32,48,${a})`);
      sky.addColorStop(0.65, `rgba(42,76,92,${a})`);
      sky.addColorStop(1, `rgba(105,132,142,${a})`);
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h);
    }
    const starAlpha = launch ? lerp(0.04, 0.9, transition) : 0.9;
    const limit = this.quality === 'low' ? 300 : this.stars.length;
    for (let i = 0; i < limit; i++) {
      const s = this.stars[i];
      c.fillStyle = `rgba(${i % 7 === 0 ? '163,192,220' : '220,231,240'},${s.a * starAlpha})`;
      c.beginPath();
      c.arc(s.x * w, s.y * h, s.r, 0, TAU);
      c.fill();
    }
    this._drawPlanet(this.earth, this.earthPosition, this.earthRadius, this.earthOpacity);
    if (!launch || transition > 0.5) {
      this._drawPlanet(this.moon, this.moonPosition, lerp(2.5, 22, lunar), launch ? transition : 1);
    }
    // Dim broad ambient light connects the rendered world to the instrument UI.
    const glow = c.createRadialGradient(w * 0.68, h * 0.55, 0, w * 0.68, h * 0.55, w * 0.5);
    glow.addColorStop(0, 'rgba(32,85,124,.05)');
    glow.addColorStop(1, 'rgba(4,9,20,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
  }
  _enqueueGate(entity, time) {
    const center = new THREE.Vector3(entity.x * CONFIG.xScale, entity.y * CONFIG.yScale, entity.z),
      p = this.project(center);
    if (!p) {
      return;
    }
    const points = [],
      outer = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * TAU;
      points.push(
        this.project(
          new THREE.Vector3(center.x + Math.cos(a) * 1.05, center.y + Math.sin(a) * 1.05, center.z),
        ),
      );
      outer.push(
        this.project(
          new THREE.Vector3(center.x + Math.cos(a) * 1.2, center.y + Math.sin(a) * 1.2, center.z),
        ),
      );
    }
    this.commands.push({
      type: 'gate',
      depth: p.depth,
      points,
      outer,
      scale: p.scale,
      phase: time * 0.3,
    });
  }
  _enqueueFlame(position, length, power, launch, matrix, time) {
    const local = new THREE.Vector3(...position),
      start = this.project(local.clone().applyMatrix4(matrix)),
      end = this.project(
        local
          .clone()
          .add(new THREE.Vector3(0, 0, length))
          .applyMatrix4(matrix),
      ),
      edge = this.project(
        local
          .clone()
          .add(new THREE.Vector3(0.24, 0, 0))
          .applyMatrix4(matrix),
      );
    if (!start || !end || !edge) {
      return;
    }
    this.commands.push({
      type: 'flame',
      depth: (start.depth + end.depth) / 2,
      start,
      end,
      r: Math.max(1, Math.hypot(edge.x - start.x, edge.y - start.y)),
      power,
      launch,
      time,
    });
  }
  _paintCommand(cmd) {
    const c = this.ctx;
    this.calls++;
    if (cmd.type === 'tri') {
      c.fillStyle = cmd.color;
      c.beginPath();
      c.moveTo(cmd.a.x, cmd.a.y);
      c.lineTo(cmd.b.x, cmd.b.y);
      c.lineTo(cmd.c.x, cmd.c.y);
      c.closePath();
      c.fill();
      c.strokeStyle = cmd.color;
      c.lineWidth = 0.45;
      c.stroke();
    } else if (cmd.type === 'line') {
      c.strokeStyle = cmd.color;
      c.lineWidth = cmd.width;
      c.beginPath();
      c.moveTo(cmd.a.x, cmd.a.y);
      c.lineTo(cmd.b.x, cmd.b.y);
      c.stroke();
    } else if (cmd.type === 'gate') {
      c.save();
      c.strokeStyle = '#87eafa';
      c.lineWidth = Math.max(1.4, cmd.scale * 0.05);
      c.shadowColor = '#48dbec';
      c.shadowBlur = Math.min(13, cmd.scale * 0.25);
      c.beginPath();
      cmd.points.forEach((p, i) => {
        if (p) {
          i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y);
        }
      });
      c.stroke();
      c.shadowBlur = 0;
      c.strokeStyle = 'rgba(113,214,235,.55)';
      c.lineWidth = Math.max(0.8, cmd.scale * 0.017);
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        for (let j = 0; j < 8; j++) {
          const i = (Math.round((k * 40) / 3) + j) % 40,
            p = cmd.outer[i];
          if (p) {
            j ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y);
          }
        }
        c.stroke();
      }
      c.restore();
    } else if (cmd.type === 'flame') {
      const dx = cmd.end.x - cmd.start.x,
        dy = cmd.end.y - cmd.start.y,
        length = Math.hypot(dx, dy),
        nx = length > 0.001 ? -dy / length : 1,
        ny = length > 0.001 ? dx / length : 0,
        r = cmd.r;
      c.save();
      c.globalCompositeOperation = 'screen';
      const flame = c.createLinearGradient(
        cmd.start.x,
        cmd.start.y,
        cmd.end.x + 0.001,
        cmd.end.y + 0.001,
      );
      flame.addColorStop(0, cmd.launch ? 'rgba(255,245,215,.96)' : 'rgba(202,248,255,.97)');
      flame.addColorStop(0.18, cmd.launch ? 'rgba(255,178,70,.9)' : 'rgba(81,205,255,.9)');
      flame.addColorStop(0.6, cmd.launch ? 'rgba(251,98,28,.6)' : 'rgba(42,124,247,.48)');
      flame.addColorStop(1, 'rgba(47,122,240,0)');
      c.fillStyle = flame;
      c.globalAlpha = Math.min(1, cmd.power);
      c.beginPath();
      c.moveTo(cmd.start.x + nx * r, cmd.start.y + ny * r);
      c.quadraticCurveTo(
        cmd.start.x + dx * 0.55 + nx * r * 0.8,
        cmd.start.y + dy * 0.55 + ny * r * 0.8,
        cmd.end.x,
        cmd.end.y,
      );
      c.quadraticCurveTo(
        cmd.start.x + dx * 0.55 - nx * r * 0.8,
        cmd.start.y + dy * 0.55 - ny * r * 0.8,
        cmd.start.x - nx * r,
        cmd.start.y - ny * r,
      );
      c.closePath();
      c.fill();
      const glow = c.createRadialGradient(
        cmd.start.x,
        cmd.start.y,
        0,
        cmd.start.x,
        cmd.start.y,
        r * 3.6,
      );
      glow.addColorStop(0, 'rgba(226,252,255,.97)');
      glow.addColorStop(0.18, cmd.launch ? 'rgba(255,211,121,.7)' : 'rgba(107,215,255,.7)');
      glow.addColorStop(0.5, cmd.launch ? 'rgba(246,146,62,.2)' : 'rgba(49,148,239,.2)');
      glow.addColorStop(1, 'rgba(25,83,188,0)');
      c.fillStyle = glow;
      c.beginPath();
      c.arc(cmd.start.x, cmd.start.y, r * 3.6, 0, TAU);
      c.fill();
      c.restore();
    } else if (cmd.type === 'particle') {
      c.globalAlpha = cmd.alpha;
      c.fillStyle = cmd.color;
      c.beginPath();
      c.arc(cmd.p.x, cmd.p.y, cmd.size, 0, TAU);
      c.fill();
      c.globalAlpha = 1;
    }
  }
  burst(kind, x = 0, y = 0) {
    if (this.disposed || this.contextIsLost) {
      return;
    }
    const r = random((this.time * 1000) | 0),
      color = kind === 'hit' || kind === 'damage' ? '#f8997a' : '#91eaf5',
      count = this.quality === 'low' ? 10 : 22;
    for (let i = 0; i < count; i++) {
      const a = r() * TAU,
        s = 1 + r() * 3;
      this.particles.push({
        x: x * CONFIG.xScale,
        y: y * CONFIG.yScale,
        z: 0.05,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        vz: (r() - 0.2) * 3.5,
        life: 0.45 + r() * 0.3,
        max: 0.75,
        color,
      });
    }
    if (this.particles.length > 120) {
      this.particles.splice(0, this.particles.length - 120);
    }
  }

  update(state, dt = 0, entities = []) {
    if (this.disposed || this.contextIsLost) {
      return;
    }
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    this.time = Number.isFinite(state.visualTime) ? state.visualTime : this.time + dt;
    this.commands.length = 0;
    this.calls = 0;
    this.triangleCount = 0;
    const t = clamp(state.elapsed || 0, 0, CONFIG.duration),
      menu = state.mode === 'menu' || state.mode === 'boot',
      launch = !menu && t < CONFIG.launchDuration && state.mode !== 'results',
      transition = smooth(5.5, CONFIG.launchDuration, t),
      lunar = menu ? 0 : smooth(39, 49, t),
      damp = this.ready ? 1 - Math.exp(-dt * 6) : 1,
      small = this.width < 768,
      time = state.reducedMotion ? 0 : this.time;
    const px = (state.x || 0) * CONFIG.xScale,
      py = (state.y || 0) * CONFIG.yScale;
    if (menu) {
      this.vehicle.ship.position.lerp(
        this.temp.set(small ? 1.0 : 3.65, small ? 0.7 : -0.1, small ? -1 : 1.25),
        damp,
      );
      this.euler.set(
        0.2 + Math.sin(time * 0.24) * 0.025,
        -0.68 + Math.sin(time * 0.13) * 0.04,
        -0.12,
      );
      this.targetCamera.set(small ? -1.2 : 0, small ? 2.3 : 1.65, small ? 18 : 16);
      this.targetLook.set(small ? 0.7 : 0, 0.15, 0);
    } else if (launch) {
      this.vehicle.ship.position.lerp(this.temp.set(px * transition, py * transition, 0), damp);
      this.euler.set(lerp(Math.PI / 2, 0, transition), lerp(-0.18, 0, transition), -0.015);
      this.targetCamera.set(
        lerp(small ? 7.3 : 9.6, 0, transition),
        lerp(3.1, 3.7, transition),
        lerp(small ? 21 : 17, small ? 14.3 : 11.4, transition),
      );
      this.targetLook.set(0, lerp(0, 0.55 + py * 0.12, transition), lerp(0, -11, transition));
    } else {
      this.vehicle.ship.position.set(px, py, 0);
      this.euler.set(
        clamp((state.vy || 0) * 0.028, -0.08, 0.08),
        clamp(-(state.vx || 0) * 0.018, -0.08, 0.08),
        clamp(-(state.vx || 0) * 0.095, -0.28, 0.28) * (state.reducedMotion ? 0.3 : 1),
      );
      const wide = state.cameraMode === 'wide';
      this.targetCamera.set(px * 0.15, 3.7 + py * 0.13, (small ? 14.3 : 11.4) + (wide ? 3.5 : 0));
      this.targetLook.set(px * 0.09, 0.55 + py * 0.12, -11);
    }
    this.quaternion.setFromEuler(this.euler);
    this.vehicle.ship.quaternion.slerp(this.quaternion, Math.min(1, damp * 1.6));
    const scale = menu ? 1 : launch ? lerp(1, 0.36, transition) : 0.36;
    this.vehicle.ship.scale.lerp(this.temp.setScalar(scale), Math.min(1, damp * 1.7));
    this.camera.position.lerp(this.targetCamera, Math.min(1, damp * 1.25));
    this.look.lerp(this.targetLook, Math.min(1, damp * 1.25));
    this.camera.lookAt(this.look);
    this.camera.updateMatrixWorld(true);
    this.earthPosition.lerp(
      menu
        ? this.temp.set(10, -1.8, -29)
        : this.temp.set(lerp(16, 48, lunar), lerp(-20, -30, lunar), lerp(-40, -76, lunar)),
      damp,
    );
    this.earthRadius = lerp(this.earthRadius, menu ? 15.8 : lerp(26, 25, lunar), damp);
    this.earthOpacity = lerp(this.earthOpacity, launch ? transition : 1, damp);
    this.moonPosition.lerp(
      this.temp.set(lerp(-25, -7, lunar), lerp(11, -1, lunar), lerp(-110, -58, lunar)),
      damp,
    );
    this._drawBackground(launch, transition, lunar);
    if (launch) {
      this.launchpad.ground.position.y = -4.5 - Math.pow(t, 1.8) * 0.7;
      this._enqueueGroup(this.launchpad.ground);
      for (const [a, b] of this.launchpad.towerLines) {
        this._enqueueLine(
          a,
          b,
          this.launchpad.ground.matrixWorld,
          '#9aaeb8',
          Math.max(1, this.width / 800),
        );
      }
      this._smoke(t, time);
    }
    this.vehicle.stack.visible = launch && t < 7.7;
    const sep = smooth(4.4, 6.4, t);
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      this.vehicle.boosters[i].position.set(
        s * (1.19 + sep * 3.9),
        -0.81 - sep * 2.5,
        0.28 + sep * 6.5,
      );
      this.vehicle.boosters[i].rotation.y = s * sep * 0.4;
    }
    const ts = smooth(6, 7.8, t);
    this.vehicle.tank.position.set(0, -0.88 - ts * 5, 0.1 + ts * 5);
    this.vehicle.orbiter.position.y =
      menu && !state.reducedMotion ? Math.sin(time * 0.7) * 0.075 : 0;
    this._enqueueGroup(this.vehicle.ship);
    for (const [a, b] of this.vehicle.shipLines) {
      this._enqueueLine(a, b, this.vehicle.orbiter.matrixWorld, '#73838b', menu ? 0.7 : 0.4);
    }
    const power = menu ? 0.65 : launch ? lerp(0.6, 1.4, smooth(0, 2, t)) : state.boost ? 1.4 : 1,
      flameLength =
        (menu ? 1.4 : launch ? 4 : state.boost ? 4.7 : 2.5) * (1 + Math.sin(time * 27) * 0.035);
    for (const p of this.vehicle.nozzlePositions) {
      this._enqueueFlame(p, flameLength, power, launch, this.vehicle.orbiter.matrixWorld, time);
    }
    if (launch && t < 7.7) {
      for (const b of this.vehicle.boosters) {
        this._enqueueFlame([0, 0, 2.3], 4.7, power, true, b.matrixWorld, time);
      }
    }
    if (!menu && !launch && ['playing', 'paused', 'countdown', 'results'].includes(state.mode)) {
      for (const e of entities) {
        if (e.resolved || e.z > 6 || e.z < -110) {
          continue;
        }
        if (e.kind === 'gate') {
          this._enqueueGate(e, t);
        } else if (e.kind === 'rock') {
          const m = this.entityMatrix.compose(
            this.entityPosition.set(e.x * CONFIG.xScale, e.y * CONFIG.yScale, e.z),
            this.entityRotation.setFromEuler(this.entityEuler.set(t * 0.17, t * 0.25, t * 0.08)),
            this.entityScale,
          );
          this._enqueueTriangles(this.rockGeometry, m, { color: [118, 130, 138] });
        } else if (e.kind === 'fuel') {
          this._enqueueGate({ ...e }, t);
        }
      }
    }
    const step = state.mode === 'paused' ? 0 : dt;
    for (const p of this.particles) {
      p.life -= step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.z += p.vz * step;
      const point = this.project(new THREE.Vector3(p.x, p.y, p.z));
      if (point && p.life > 0) {
        this.commands.push({
          type: 'particle',
          depth: point.depth,
          p: point,
          alpha: clamp(p.life / p.max, 0, 1),
          size: Math.max(1, point.scale * 0.04),
          color: p.color,
        });
      }
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.commands.sort((a, b) => b.depth - a.depth);
    for (const cmd of this.commands) {
      this._paintCommand(cmd);
    }
    if ((state.hitFlash || 0) > 0.01) {
      const p = this.project(this.vehicle.ship.position);
      if (p) {
        const c = this.ctx;
        c.save();
        c.strokeStyle = `rgba(129,220,249,${state.hitFlash * 0.7})`;
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(p.x, p.y, p.scale * 1.05, p.scale * 0.62, 0, 0, TAU);
        c.stroke();
        c.restore();
      }
    }
    this.ready = true;
  }
  _smoke(t, time) {
    if (t > 0.1 && t < 6) {
      const c = this.ctx;
      for (let i = 0; i < 18; i++) {
        const a = i * 2.399,
          r = 0.5 + ((time * 0.6 + i * 0.2) % 3.5),
          p = this.project(
            new THREE.Vector3(
              Math.cos(a) * r * 2,
              -4.3 - Math.pow(t, 1.8) * 0.7 + Math.sin(i) * 0.3,
              Math.sin(a) * r + 1,
            ),
          );
        if (!p) {
          continue;
        }
        const rr = p.scale * (0.45 + r * 0.3),
          g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
        g.addColorStop(0, 'rgba(180,194,197,.18)');
        g.addColorStop(1, 'rgba(151,175,185,0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(p.x, p.y, rr, 0, TAU);
        c.fill();
      }
    }
  }
  getStats() {
    return {
      renderer: 'canvas-3d',
      webgl: false,
      disposed: this.disposed,
      contextLost: this.contextIsLost,
      calls: this.calls,
      drawCalls: this.calls,
      triangles: this.triangleCount,
      points: this.disposed ? 0 : this.quality === 'low' ? 300 : this.stars.length,
      lines: this.commands?.filter((command) => command.type === 'line').length ?? 0,
      geometries: this.resources.size,
      textures: this.disposed ? 0 : 2,
      width: this.width,
      height: this.height,
      pixelRatio: this.dpr,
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
        () => this.canvas.removeEventListener('contextlost', this.onLost),
        () => this.canvas.removeEventListener('contextrestored', this.onRestored),
        () => this.resources.dispose(),
        () => {
          for (const planet of [this.earth, this.moon]) {
            if (planet) {
              planet.canvas.width = 1;
              planet.canvas.height = 1;
            }
          }
        },
        () => {
          this.particles = [];
          this.commands = [];
          this.vehicle = null;
          this.launchpad = null;
          this.rockGeometry = [];
          this.earth = null;
          this.moon = null;
          this.calls = 0;
          this.triangleCount = 0;
        },
      ],
      'Canvas renderer cleanup failed.',
    );
  }
}
