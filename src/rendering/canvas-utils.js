/** @typedef {'balanced' | 'low'} VisualQuality */

/** Normalize persisted preferences at the renderer boundary. */
export function normalizeQuality(value) {
  return value === 'low' ? 'low' : 'balanced';
}

function positiveNumber(value, fallback) {
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/** Validate a canvas-like host without relying on a cross-realm instanceof check. */
export function assertCanvas(canvas) {
  if (
    !canvas ||
    typeof canvas.getContext !== 'function' ||
    typeof canvas.getBoundingClientRect !== 'function'
  ) {
    throw new TypeError('A renderable canvas element is required.');
  }
}

/**
 * Read CSS dimensions, then apply a bounded backing-buffer pixel ratio.
 * The owning window matters for iframe previews and orientation changes.
 * @param {HTMLCanvasElement} canvas
 * @param {{quality?: VisualQuality, backend?: 'webgl' | 'canvas'}} options
 */
export function readViewport(canvas, { quality = 'balanced', backend = 'webgl' } = {}) {
  const rect = canvas.getBoundingClientRect();
  const view = canvas.ownerDocument?.defaultView;
  const width = Math.max(
    1,
    Math.round(positiveNumber(rect.width, positiveNumber(view?.innerWidth, 1))),
  );
  const height = Math.max(
    1,
    Math.round(positiveNumber(rect.height, positiveNumber(view?.innerHeight, 1))),
  );
  const mobile = width < 768;
  const maximum =
    normalizeQuality(quality) === 'low' ? 1 : backend === 'canvas' || mobile ? 1.25 : 1.5;
  const pixelRatio = Math.min(positiveNumber(view?.devicePixelRatio, 1), maximum);
  return { width, height, mobile, pixelRatio };
}

/** Allocate a procedural surface; no image file or network source is involved. */
export function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Fail at the capability boundary instead of producing an unrelated null-property error. */
export function requireContext2D(canvas, options) {
  const context = canvas.getContext('2d', options);
  if (!context) {
    throw new Error('Canvas 2D rendering is unavailable.');
  }
  return context;
}
