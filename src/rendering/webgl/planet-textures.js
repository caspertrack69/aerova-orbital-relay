import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, seeded, noise } from '../math.js';
import { createCanvas as canvas, requireContext2D } from '../canvas-utils.js';

// Preserve the approved high-resolution WebGL terrain recipe.
function fbm(x, y) {
  return (
    noise(x, y) * 0.55 +
    noise(x * 2.03 + 7, y * 2.03) * 0.28 +
    noise(x * 4.07, y * 4.07 + 13) * 0.17
  );
}

export function makeEarthTexture() {
  const w = 1536,
    h = 768,
    map = canvas(w, h),
    ctx = requireContext2D(map, { willReadFrequently: true });
  const mask = canvas(w, h),
    mc = requireContext2D(mask, { willReadFrequently: true });
  const continents = [
    [
      [-168, 70],
      [-153, 71],
      [-140, 69],
      [-130, 71],
      [-115, 70],
      [-101, 75],
      [-90, 72],
      [-84, 66],
      [-69, 61],
      [-60, 54],
      [-54, 51],
      [-58, 47],
      [-68, 45],
      [-72, 40],
      [-77, 35],
      [-81, 26],
      [-84, 30],
      [-89, 29],
      [-97, 25],
      [-97, 20],
      [-89, 16],
      [-84, 14],
      [-79, 9],
      [-83, 8],
      [-90, 15],
      [-97, 16],
      [-105, 23],
      [-111, 29],
      [-117, 32],
      [-123, 42],
      [-128, 50],
      [-134, 57],
      [-145, 60],
      [-153, 58],
      [-166, 60],
      [-164, 65],
    ],
    [
      [-81, 12],
      [-72, 11],
      [-65, 10],
      [-59, 7],
      [-52, 3],
      [-49, 0],
      [-39, -4],
      [-35, -8],
      [-39, -18],
      [-43, -24],
      [-50, -29],
      [-55, -36],
      [-61, -41],
      [-67, -55],
      [-72, -54],
      [-75, -45],
      [-74, -29],
      [-79, -15],
      [-81, -5],
      [-78, 4],
    ],
    [
      [-17, 34],
      [-7, 36],
      [2, 36],
      [11, 37],
      [18, 33],
      [25, 32],
      [33, 31],
      [35, 23],
      [43, 12],
      [51, 11],
      [47, 3],
      [41, -3],
      [39, -13],
      [34, -25],
      [28, -31],
      [20, -35],
      [16, -28],
      [12, -18],
      [10, -5],
      [8, 4],
      [0, 5],
      [-8, 5],
      [-16, 13],
      [-17, 24],
    ],
    [
      [-10, 36],
      [-9, 43],
      [-2, 44],
      [0, 49],
      [7, 54],
      [10, 58],
      [17, 60],
      [23, 70],
      [30, 71],
      [36, 67],
      [45, 69],
      [57, 71],
      [71, 73],
      [88, 75],
      [105, 77],
      [122, 73],
      [136, 70],
      [150, 66],
      [170, 65],
      [180, 68],
      [180, 59],
      [164, 55],
      [153, 48],
      [144, 47],
      [140, 37],
      [132, 35],
      [125, 41],
      [122, 32],
      [121, 23],
      [114, 21],
      [109, 17],
      [107, 10],
      [103, 2],
      [100, 6],
      [99, 17],
      [94, 21],
      [90, 22],
      [87, 20],
      [83, 10],
      [78, 8],
      [74, 18],
      [69, 23],
      [63, 24],
      [57, 26],
      [53, 17],
      [44, 13],
      [42, 20],
      [37, 29],
      [30, 36],
      [25, 40],
      [23, 38],
      [24, 34],
      [19, 40],
      [16, 42],
      [14, 45],
      [8, 44],
      [3, 42],
      [1, 38],
    ],
    [
      [112, -22],
      [115, -15],
      [122, -14],
      [130, -12],
      [134, -12],
      [139, -17],
      [144, -15],
      [151, -24],
      [153, -29],
      [147, -38],
      [140, -37],
      [134, -34],
      [126, -33],
      [116, -35],
      [113, -28],
    ],
    [
      [-73, 60],
      [-63, 60],
      [-47, 62],
      [-38, 67],
      [-22, 70],
      [-19, 77],
      [-31, 83],
      [-48, 84],
      [-61, 81],
      [-67, 75],
    ],
    [
      [-10, 50],
      [-5, 50],
      [-2, 54],
      [-4, 59],
      [-7, 58],
      [-8, 54],
    ],
    [
      [-25, 63],
      [-13, 64],
      [-16, 67],
      [-23, 66],
    ],
    [
      [47, -13],
      [51, -16],
      [49, -24],
      [45, -25],
      [44, -20],
    ],
    [
      [130, 31],
      [135, 34],
      [140, 39],
      [144, 43],
      [145, 38],
      [141, 35],
      [136, 32],
    ],
    [
      [95, 5],
      [101, 2],
      [105, -5],
      [102, -6],
      [98, -1],
    ],
    [
      [108, -6],
      [115, -7],
      [120, -8],
      [124, -8],
      [124, -10],
      [113, -9],
    ],
    [
      [109, 7],
      [117, 7],
      [120, 1],
      [116, -4],
      [110, -1],
    ],
    [
      [130, -3],
      [140, -2],
      [150, -7],
      [145, -10],
      [137, -8],
    ],
    [
      [166, -35],
      [175, -39],
      [179, -43],
      [173, -47],
      [167, -45],
      [172, -40],
    ],
    [
      [-180, -72],
      [-155, -76],
      [-135, -74],
      [-110, -75],
      [-85, -72],
      [-60, -64],
      [-55, -68],
      [-65, -76],
      [-25, -80],
      [15, -71],
      [45, -67],
      [80, -67],
      [110, -65],
      [140, -69],
      [165, -73],
      [180, -72],
      [180, -90],
      [-180, -90],
    ],
  ];
  mc.fillStyle = '#fff';
  for (const polygon of continents) {
    mc.beginPath();
    polygon.forEach(([lon, lat], i) => {
      const x = ((lon + 180) / 360) * w,
        y = ((90 - lat) / 180) * h;
      i ? mc.lineTo(x, y) : mc.moveTo(x, y);
    });
    mc.closePath();
    mc.fill();
  }
  const land = mc.getImageData(0, 0, w, h).data,
    out = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4,
        lat = 90 - (y / h) * 180,
        lon = (x / w) * 360 - 180;
      const broad = fbm(x / 54, y / 54),
        fine = noise(x / 6, y / 6),
        ocean = fbm(x / 110, y / 80);
      let r, g, b;
      if (land[i + 3] > 125) {
        const arid = smooth(8, 22, Math.abs(lat)) * (1 - smooth(35, 48, Math.abs(lat)));
        const sahara = lon > -17 && lon < 55 && lat > 12 && lat < 33 ? 0.85 : 0;
        const desert = Math.max(sahara, arid * 0.55 + broad * 0.23);
        const mountain = Math.pow(Math.max(0, broad - 0.58) * 2.4, 1.2);
        r = lerp(39, 152, desert) + fine * 15 + mountain * 56;
        g = lerp(76, 136, desert) + fine * 19 + mountain * 40;
        b = lerp(58, 104, desert) + fine * 10 + mountain * 31;
        const snow = Math.max(
          smooth(60, 76, Math.abs(lat)),
          mountain * smooth(28, 47, Math.abs(lat)) * 0.55,
        );
        r = lerp(r, 221, snow);
        g = lerp(g, 232, snow);
        b = lerp(b, 229, snow);
      } else {
        r = 7 + ocean * 12;
        g = 35 + ocean * 24;
        b = 67 + ocean * 37;
        const coast =
          land[(y * w + Math.max(0, x - 2)) * 4 + 3] ||
          land[(y * w + Math.min(w - 1, x + 2)) * 4 + 3] ||
          land[(Math.max(0, y - 2) * w + x) * 4 + 3] ||
          land[(Math.min(h - 1, y + 2) * w + x) * 4 + 3];
        if (coast) {
          r += 13;
          g += 38;
          b += 26;
        }
        const ice = smooth(78, 88, Math.abs(lat));
        r = lerp(r, 219, ice);
        g = lerp(g, 233, ice);
        b = lerp(b, 232, ice);
      }
      out.data[i] = r;
      out.data[i + 1] = g;
      out.data[i + 2] = b;
      out.data[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  const texture = new THREE.CanvasTexture(map);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function makeCloudTexture() {
  const w = 1024,
    h = 512,
    c = canvas(w, h),
    cx = requireContext2D(c),
    im = cx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const lat = (y / h) * Math.PI,
        warp = Math.sin(y / 36) * 12;
      const n = fbm((x + warp) / 42, y / 23),
        detail = noise(x / 11, y / 8),
        band = Math.sin(y / 17 + x / 81) * 0.075;
      const a = clamp((n + band - 0.48) * 4.1, 0, 1) * (0.55 + detail * 0.45) * Math.sin(lat);
      const i = (y * w + x) * 4;
      im.data[i] = 238;
      im.data[i + 1] = 245;
      im.data[i + 2] = 250;
      im.data[i + 3] = a * 210;
    }
  }
  cx.putImageData(im, 0, 0);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function makeMoonTexture() {
  const w = 1024,
    h = 512,
    c = canvas(w, h),
    cx = requireContext2D(c),
    im = cx.createImageData(w, h),
    rnd = seeded(719);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n = fbm(x / 55, y / 55),
        fine = noise(x / 3, y / 3),
        maria = smooth(0.42, 0.65, fbm(x / 140 + 17, y / 90));
      const g = 132 + n * 48 + fine * 15 - maria * 45,
        i = (y * w + x) * 4;
      im.data[i] = g;
      im.data[i + 1] = g * 0.99;
      im.data[i + 2] = g * 0.96;
      im.data[i + 3] = 255;
    }
  }
  cx.putImageData(im, 0, 0);
  for (let i = 0; i < 265; i++) {
    const x = rnd() * w,
      y = rnd() * h,
      r = 2 + Math.pow(rnd(), 3) * 42;
    cx.save();
    cx.translate(x, y);
    cx.scale(1, Math.max(0.38, Math.sin((y / h) * Math.PI)));
    const g = cx.createRadialGradient(-r * 0.26, -r * 0.23, r * 0.03, 0, 0, r);
    g.addColorStop(0, 'rgba(48,49,53,.65)');
    g.addColorStop(0.66, 'rgba(70,72,76,.32)');
    g.addColorStop(0.84, 'rgba(231,230,215,.42)');
    g.addColorStop(1, 'rgba(120,121,123,0)');
    cx.fillStyle = g;
    cx.beginPath();
    cx.arc(0, 0, r, 0, TAU);
    cx.fill();
    cx.strokeStyle = 'rgba(228,229,220,.25)';
    cx.lineWidth = Math.max(0.6, r * 0.05);
    cx.beginPath();
    cx.arc(0, 0, r * 0.82, Math.PI * 0.92, Math.PI * 1.93);
    cx.stroke();
    cx.restore();
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
