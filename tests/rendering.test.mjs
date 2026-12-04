import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readViewport } from '../src/rendering/canvas-utils.js';
import { ResourceTracker } from '../src/rendering/resource-tracker.js';
import { disposeAll } from '../src/rendering/lifecycle.js';
import {
  createRenderer,
  RendererInitializationError,
  supportsWebGL2,
} from '../src/rendering/create-renderer.js';
import { CanvasSpaceScene } from '../src/rendering/canvas-renderer.js';
import { SpaceScene } from '../src/rendering/webgl-renderer.js';
import { createMeshFactory } from '../src/rendering/canvas/mesh-factory.js';

function canvasHost({ width = 1366, height = 768, ratio = 1 } = {}) {
  return {
    width,
    height,
    getContext: () => null,
    getBoundingClientRect: () => ({ width, height }),
    ownerDocument: {
      defaultView: { innerWidth: width, innerHeight: height, devicePixelRatio: ratio },
    },
    removeEventListener() {},
  };
}

test('viewport follows CSS dimensions and bounds pixel density across orientation changes', () => {
  const canvas = canvasHost({ width: 360, height: 640, ratio: 3 });
  assert.deepEqual(readViewport(canvas), {
    width: 360,
    height: 640,
    mobile: true,
    pixelRatio: 1.25,
  });
  canvas.getBoundingClientRect = () => ({ width: 526, height: 296 });
  assert.deepEqual(readViewport(canvas, { quality: 'low' }), {
    width: 526,
    height: 296,
    mobile: true,
    pixelRatio: 1,
  });
  canvas.getBoundingClientRect = () => ({ width: 1366, height: 768 });
  assert.equal(readViewport(canvas).pixelRatio, 1.5);
  assert.equal(readViewport(canvas, { backend: 'canvas' }).pixelRatio, 1.25);
});

test('invalid measurements cannot produce non-finite dimensions or pixel ratios', () => {
  const canvas = canvasHost();
  canvas.getBoundingClientRect = () => ({ width: NaN, height: -20 });
  canvas.ownerDocument.defaultView.devicePixelRatio = Infinity;
  assert.deepEqual(readViewport(canvas), {
    width: 1366,
    height: 768,
    mobile: false,
    pixelRatio: 1,
  });
  delete canvas.ownerDocument.defaultView;
  assert.deepEqual(readViewport(canvas), { width: 1, height: 1, mobile: true, pixelRatio: 1 });
});

test('WebGL capability probing never binds the game canvas and releases its probe', () => {
  const calls = [];
  const probe = {
    width: 200,
    height: 100,
    getContext: (name) => {
      calls.push(name);
      return { getExtension: (name) => ({ loseContext: () => calls.push(name) }) };
    },
  };
  const canvas = canvasHost();
  canvas.getContext = () => assert.fail('The game canvas must remain unbound during detection.');
  canvas.ownerDocument.createElement = (tag) => {
    assert.equal(tag, 'canvas');
    return probe;
  };
  assert.equal(supportsWebGL2(canvas), true);
  assert.deepEqual(calls, ['webgl2', 'WEBGL_lose_context']);
  assert.deepEqual([probe.width, probe.height], [1, 1]);
  probe.getContext = () => {
    throw new Error('Capability disabled');
  };
  assert.equal(supportsWebGL2(canvas), false);
});

test('renderer selection uses one capability probe and one backend when WebGL is absent', () => {
  const canvas = canvasHost();
  const software = { dispose() {} };
  let probes = 0;
  const result = createRenderer(
    canvas,
    {},
    {
      supportsWebGL2: () => {
        probes++;
        return false;
      },
      createWebGL: () => assert.fail('WebGL is unavailable.'),
      createCanvas: (received) => {
        assert.equal(received, canvas);
        return software;
      },
    },
  );
  assert.equal(probes, 1);
  assert.deepEqual(result, { renderer: software, type: 'software', canvas });
});

test('a failed GPU constructor only falls back on a distinct replacement canvas', () => {
  const canvas = canvasHost();
  const replacement = canvasHost();
  const cause = new Error('GPU initialization failed after context binding');
  let softwareCalls = 0;
  const adapters = {
    supportsWebGL2: () => true,
    createWebGL: () => {
      throw cause;
    },
    createCanvas: (element) => {
      assert.equal(element, replacement);
      softwareCalls++;
      return {};
    },
  };
  assert.throws(
    () => createRenderer(canvas, {}, adapters),
    (error) => error instanceof RendererInitializationError && error.cause === cause,
  );
  assert.throws(
    () => createRenderer(canvas, { replaceCanvas: () => canvas }, adapters),
    /fresh canvas/,
  );
  assert.equal(softwareCalls, 0);
  const result = createRenderer(
    canvas,
    {
      replaceCanvas: (original) => {
        assert.equal(original, canvas);
        return replacement;
      },
    },
    adapters,
  );
  assert.equal(result.type, 'software');
  assert.equal(result.canvas, replacement);
  assert.equal(result.fallbackCause, cause);
  assert.equal(softwareCalls, 1);
});

test('unique resources are disposed once and cleanup continues after one failure', () => {
  const resources = new ResourceTracker();
  const calls = [];
  const first = {
    dispose() {
      calls.push('first');
      throw new Error('Synthetic GPU release failure');
    },
  };
  const second = {
    dispose() {
      calls.push('second');
    },
  };
  resources.track(first);
  resources.track(first);
  resources.track(second);
  assert.equal(resources.size, 2);
  assert.throws(() => resources.dispose(), AggregateError);
  assert.deepEqual(calls, ['first', 'second']);
  assert.equal(resources.size, 0);
  resources.dispose();
  assert.deepEqual(calls, ['first', 'second']);
  assert.throws(() => resources.track(second), /disposed renderer/);
  const continued = [];
  assert.throws(
    () =>
      disposeAll([
        () => {
          throw new Error('First cleanup failed');
        },
        () => continued.push('released'),
      ]),
    AggregateError,
  );
  assert.deepEqual(continued, ['released']);
});

test('software mesh conversion owns indexed and expanded geometry without mutating inputs', () => {
  const resources = new ResourceTracker();
  const assets = createMeshFactory(resources);
  const shape = new THREE.BoxGeometry(2, 3, 4);
  const before = [...shape.attributes.position.array];
  const triangles = assets.geometry(shape);
  assert.equal(triangles.length, 12);
  assert.equal(resources.size, 2);
  assert.deepEqual([...shape.attributes.position.array], before);
  const firstCoordinate = shape.attributes.position.getX(0);
  triangles[0][0].x = 100;
  assert.equal(shape.attributes.position.getX(0), firstCoordinate);
  resources.dispose();
});

test('both rendering adapters stop frame work after disposal or while context is lost', () => {
  for (const Renderer of [SpaceScene, CanvasSpaceScene]) {
    const renderer = Object.create(Renderer.prototype);
    renderer.disposed = true;
    assert.doesNotThrow(() => renderer.update({}, 1 / 60, []));
    assert.doesNotThrow(() => renderer.resize());
    assert.doesNotThrow(() => renderer.burst('damage'));
    assert.doesNotThrow(() => renderer.setQuality('low'));
    renderer.disposed = false;
    renderer.contextIsLost = true;
    assert.doesNotThrow(() => renderer.update({}, 1 / 60, []));
    assert.doesNotThrow(() => renderer.resize());
    assert.doesNotThrow(() => renderer.burst('damage'));
  }
});

test('software resize resets the backing buffer and projection to the same orientation', () => {
  const renderer = Object.create(CanvasSpaceScene.prototype);
  renderer.canvas = canvasHost({ width: 526, height: 296, ratio: 2 });
  renderer.quality = 'low';
  renderer.camera = new THREE.PerspectiveCamera();
  const transforms = [];
  renderer.ctx = { setTransform: (...args) => transforms.push(args) };
  renderer.resize();
  assert.deepEqual([renderer.canvas.width, renderer.canvas.height], [526, 296]);
  assert.equal(renderer.camera.aspect, 526 / 296);
  assert.deepEqual(transforms, [[1, 0, 0, 1, 0, 0]]);
});
