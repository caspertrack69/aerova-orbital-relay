import { SpaceScene } from './webgl-renderer.js';
import { CanvasSpaceScene } from './canvas-renderer.js';
import { assertCanvas } from './canvas-utils.js';

/**
 * @typedef {Object} RenderFrame
 * @property {string} mode Application screen/mode; renderers never transition it.
 * @property {number} elapsed Active mission seconds.
 * @property {number} visualTime Presentation time, separate from the simulation clock.
 * @property {number} x Normalized simulation coordinate.
 * @property {number} y Normalized simulation coordinate.
 * @property {number} vx Horizontal velocity used only for visual banking.
 * @property {number} vy Vertical velocity used only for visual pitch.
 * @property {boolean} boost
 * @property {boolean} reducedMotion
 * @property {'chase' | 'wide'} cameraMode
 * @property {number} shield
 * @property {number} hitFlash
 */

/**
 * @typedef {Object} GameRenderer
 * @property {(frame: RenderFrame, delta: number, entities: ReadonlyArray<object>) => void} update
 * @property {(quality: 'low' | 'balanced') => void} setQuality
 * @property {() => void} resize
 * @property {(kind: string, x?: number, y?: number) => void} burst
 * @property {() => object} getStats
 * @property {() => void} dispose Idempotent; releases resources and listeners.
 */

export class RendererInitializationError extends Error {
  constructor(message, cause) {
    super(message, { cause });
    this.name = 'RendererInitializationError';
  }
}

/** Probe a disposable canvas, never the canvas reserved for the selected backend. */
export function supportsWebGL2(canvas) {
  let probe;
  let context;
  try {
    probe = canvas.ownerDocument.createElement('canvas');
    context = probe.getContext('webgl2');
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(context);
  } catch {
    return false;
  } finally {
    if (probe) {
      probe.width = 1;
      probe.height = 1;
    }
  }
}

const defaultAdapters = Object.freeze({
  supportsWebGL2,
  createWebGL: (canvas, callbacks) => new SpaceScene(canvas, callbacks),
  createCanvas: (canvas, callbacks) => new CanvasSpaceScene(canvas, callbacks),
});

/**
 * Select one renderer while keeping canvas context ownership explicit.
 * A failed WebGL constructor may already have bound its canvas to WebGL, so the
 * Canvas backend must receive a fresh element from the host's replaceCanvas hook.
 * The optional adapters argument enables capability/lifecycle tests without a browser or GPU.
 * @param {HTMLCanvasElement} canvas
 * @param {{onContextLost?: Function, onContextRestored?: Function, replaceCanvas?: Function}} callbacks
 * @param {typeof defaultAdapters} adapters
 * @returns {{renderer: GameRenderer, type: 'webgl' | 'software', canvas: HTMLCanvasElement, fallbackCause?: Error}}
 */
export function createRenderer(canvas, callbacks = {}, adapters = defaultAdapters) {
  assertCanvas(canvas);
  if (!adapters.supportsWebGL2(canvas)) {
    return { renderer: adapters.createCanvas(canvas, callbacks), type: 'software', canvas };
  }

  try {
    return { renderer: adapters.createWebGL(canvas, callbacks), type: 'webgl', canvas };
  } catch (cause) {
    if (typeof callbacks.replaceCanvas !== 'function') {
      throw new RendererInitializationError(
        'WebGL initialization failed. A fresh canvas is required before software fallback.',
        cause,
      );
    }
    const replacement = callbacks.replaceCanvas(canvas);
    assertCanvas(replacement);
    if (replacement === canvas) {
      throw new RendererInitializationError(
        'Software fallback must use a fresh canvas element.',
        cause,
      );
    }
    try {
      return {
        renderer: adapters.createCanvas(replacement, callbacks),
        type: 'software',
        canvas: replacement,
        fallbackCause: cause,
      };
    } catch (fallbackError) {
      throw new RendererInitializationError(
        'Neither renderer could initialize.',
        new AggregateError([cause, fallbackError]),
      );
    }
  }
}
