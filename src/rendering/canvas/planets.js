import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, seeded as random, noise } from '../math.js';
import { createCanvas as makeCanvas, requireContext2D } from '../canvas-utils.js';

// Keep this recipe separate from WebGL: the compatibility renderer pre-rasterizes spheres.
function fbm(x, y) {
  return (
    noise(x, y) * 0.55 + noise(x * 2.07 + 9, y * 2.07) * 0.29 + noise(x * 4.1, y * 4.1 + 13) * 0.16
  );
}

function landMask(w, h) {
  const c = makeCanvas(w, h),
    ctx = requireContext2D(c, { willReadFrequently: true });
  const polygons = [
    [
      [-168, 70],
      [-150, 71],
      [-130, 70],
      [-115, 72],
      [-102, 76],
      [-89, 72],
      [-82, 66],
      [-65, 60],
      [-55, 51],
      [-59, 47],
      [-69, 44],
      [-78, 34],
      [-81, 25],
      [-85, 30],
      [-96, 26],
      [-98, 20],
      [-89, 16],
      [-80, 9],
      [-84, 9],
      [-96, 17],
      [-109, 27],
      [-116, 32],
      [-125, 46],
      [-135, 57],
      [-153, 59],
      [-165, 61],
    ],
    [
      [-81, 12],
      [-71, 11],
      [-59, 7],
      [-51, 2],
      [-39, -4],
      [-35, -8],
      [-40, -20],
      [-50, -29],
      [-58, -39],
      [-68, -55],
      [-73, -52],
      [-75, -35],
      [-78, -16],
      [-81, -5],
      [-77, 4],
    ],
    [
      [-17, 34],
      [-7, 36],
      [9, 37],
      [20, 33],
      [33, 31],
      [36, 22],
      [43, 12],
      [51, 11],
      [46, 1],
      [40, -4],
      [37, -18],
      [30, -29],
      [20, -35],
      [14, -25],
      [10, -8],
      [8, 4],
      [-1, 5],
      [-8, 5],
      [-16, 14],
    ],
    [
      [-10, 36],
      [-9, 43],
      [0, 48],
      [8, 55],
      [18, 61],
      [23, 70],
      [30, 71],
      [45, 68],
      [64, 72],
      [86, 75],
      [108, 76],
      [127, 71],
      [145, 67],
      [169, 64],
      [180, 68],
      [180, 59],
      [164, 55],
      [152, 49],
      [143, 45],
      [136, 35],
      [130, 40],
      [124, 40],
      [121, 30],
      [121, 23],
      [111, 21],
      [108, 13],
      [103, 2],
      [99, 6],
      [98, 18],
      [91, 22],
      [87, 20],
      [81, 9],
      [77, 8],
      [72, 20],
      [64, 24],
      [57, 26],
      [53, 17],
      [44, 13],
      [41, 24],
      [36, 30],
      [30, 37],
      [25, 40],
      [23, 36],
      [19, 40],
      [14, 44],
      [8, 45],
      [1, 42],
      [1, 37],
    ],
    [
      [112, -22],
      [115, -15],
      [123, -14],
      [131, -12],
      [138, -17],
      [144, -15],
      [151, -24],
      [153, -29],
      [147, -38],
      [139, -37],
      [131, -33],
      [122, -34],
      [115, -34],
    ],
    [
      [-73, 60],
      [-61, 60],
      [-44, 63],
      [-23, 71],
      [-19, 78],
      [-34, 83],
      [-51, 84],
      [-65, 77],
    ],
    [
      [-10, 51],
      [-5, 50],
      [-2, 55],
      [-5, 59],
      [-8, 57],
    ],
    [
      [-24, 64],
      [-13, 64],
      [-17, 67],
      [-24, 66],
    ],
    [
      [47, -13],
      [51, -17],
      [48, -25],
      [45, -25],
      [44, -20],
    ],
    [
      [130, 31],
      [136, 34],
      [142, 40],
      [145, 44],
      [144, 37],
      [136, 32],
    ],
    [
      [96, 5],
      [101, 1],
      [105, -5],
      [102, -6],
      [98, 0],
    ],
    [
      [109, 7],
      [117, 7],
      [120, 1],
      [115, -4],
      [110, -1],
    ],
    [
      [108, -6],
      [116, -7],
      [124, -8],
      [124, -10],
      [112, -9],
    ],
    [
      [130, -3],
      [141, -2],
      [150, -7],
      [145, -10],
      [137, -8],
    ],
    [
      [166, -35],
      [175, -39],
      [179, -43],
      [172, -47],
      [167, -44],
      [172, -40],
    ],
    [
      [-180, -72],
      [-150, -76],
      [-120, -74],
      [-90, -76],
      [-60, -65],
      [-55, -69],
      [-65, -77],
      [-25, -80],
      [15, -71],
      [45, -67],
      [80, -67],
      [110, -66],
      [140, -70],
      [180, -73],
      [180, -90],
      [-180, -90],
    ],
  ];
  ctx.fillStyle = '#fff';
  for (const p of polygons) {
    ctx.beginPath();
    p.forEach(([lon, lat], i) => {
      const x = ((lon + 180) / 360) * w,
        y = ((90 - lat) / 180) * h;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
  }
  return ctx.getImageData(0, 0, w, h).data;
}

function moonSurface(w, h) {
  const c = makeCanvas(w, h),
    ctx = requireContext2D(c, { willReadFrequently: true }),
    im = ctx.createImageData(w, h),
    r = random(711);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n = fbm(x / 45, y / 45),
        m = smooth(0.43, 0.67, fbm(x / 130 + 11, y / 80)),
        g = 139 + n * 51 + noise(x / 3, y / 3) * 12 - m * 43,
        i = (y * w + x) * 4;
      im.data[i] = g;
      im.data[i + 1] = g * 0.99;
      im.data[i + 2] = g * 0.96;
      im.data[i + 3] = 255;
    }
  }
  ctx.putImageData(im, 0, 0);
  for (let i = 0; i < 190; i++) {
    const x = r() * w,
      y = r() * h,
      rr = 2 + Math.pow(r(), 3) * 34;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, Math.max(0.38, Math.sin((y / h) * Math.PI)));
    const g = ctx.createRadialGradient(-rr * 0.3, -rr * 0.22, 0, 0, 0, rr);
    g.addColorStop(0, 'rgba(45,46,49,.7)');
    g.addColorStop(0.64, 'rgba(72,72,76,.35)');
    g.addColorStop(0.84, 'rgba(244,241,225,.48)');
    g.addColorStop(1, 'rgba(160,159,154,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  return ctx.getImageData(0, 0, w, h).data;
}

export function makePlanet(kind) {
  const size = kind === 'earth' ? 800 : 640,
    pad = 28,
    radius = size / 2 - pad,
    c = makeCanvas(size, size),
    ctx = requireContext2D(c),
    image = ctx.createImageData(size, size),
    tw = 1024,
    th = 512;
  const land = kind === 'earth' ? landMask(tw, th) : null,
    moon = kind === 'moon' ? moonSurface(tw, th) : null;
  const sun = new THREE.Vector3(-0.65, 0.5, 0.62).normalize(),
    rotation = kind === 'earth' ? 0.38 : 0.2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x - size / 2) / radius,
        ny = -(y - size / 2) / radius,
        rr = nx * nx + ny * ny,
        i = (y * size + x) * 4;
      if (rr > 1) {
        continue;
      }
      const nz = Math.sqrt(1 - rr),
        lat = Math.asin(ny),
        lon = Math.atan2(nx, nz) + rotation;
      const tx = ((Math.floor((lon / TAU + 0.5) * tw) % tw) + tw) % tw,
        ty = clamp(Math.floor((0.5 - lat / Math.PI) * th), 0, th - 1),
        ti = (ty * tw + tx) * 4;
      const day = Math.max(0, nx * sun.x + ny * sun.y + nz * sun.z),
        shade = 0.035 + Math.pow(day, 0.8) * 0.96;
      let red, green, blue;
      if (kind === 'earth') {
        const n = fbm(tx / 43, ty / 43),
          fine = noise(tx / 5, ty / 5),
          degrees = (lat * 180) / Math.PI;
        if (land[ti + 3] > 125) {
          const desert = Math.max(
            smooth(8, 22, Math.abs(degrees)) * (1 - smooth(35, 48, Math.abs(degrees))) * 0.6,
            lon > -0.28 && lon < 0.96 && degrees > 13 && degrees < 33 ? 0.88 : 0,
          );
          red = lerp(37, 154, desert) + n * 23 + fine * 9;
          green = lerp(73, 135, desert) + n * 25 + fine * 12;
          blue = lerp(53, 102, desert) + n * 18;
          const snow = smooth(60, 78, Math.abs(degrees));
          red = lerp(red, 225, snow);
          green = lerp(green, 233, snow);
          blue = lerp(blue, 232, snow);
        } else {
          red = 8 + n * 10;
          green = 43 + n * 21;
          blue = 79 + n * 34;
          const ice = smooth(78, 88, Math.abs(degrees));
          red = lerp(red, 223, ice);
          green = lerp(green, 232, ice);
          blue = lerp(blue, 231, ice);
        }
        const cloud =
          clamp(
            (fbm((tx + Math.sin(ty / 29) * 12) / 35, ty / 20) +
              Math.sin(ty / 15 + tx / 73) * 0.065 -
              0.5) *
              3.7,
            0,
            0.85,
          ) * Math.cos(lat);
        red = lerp(red, 241, cloud);
        green = lerp(green, 247, cloud);
        blue = lerp(blue, 252, cloud);
        const rim = Math.pow(1 - nz, 3) * (0.25 + day * 0.75);
        red = red * shade + rim * 22;
        green = green * shade + rim * 94;
        blue = blue * shade + rim * 185;
      } else {
        red = moon[ti] * shade;
        green = moon[ti + 1] * shade;
        blue = moon[ti + 2] * shade;
      }
      image.data[i] = red;
      image.data[i + 1] = green;
      image.data[i + 2] = blue;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  if (kind === 'earth') {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    const halo = ctx.createRadialGradient(
      size / 2,
      size / 2,
      radius * 0.975,
      size / 2,
      size / 2,
      radius + pad,
    );
    halo.addColorStop(0, 'rgba(50,142,223,0)');
    halo.addColorStop(0.23, 'rgba(55,141,229,.7)');
    halo.addColorStop(0.54, 'rgba(32,94,170,.24)');
    halo.addColorStop(1, 'rgba(14,59,121,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();
  }
  return { canvas: c, radiusFactor: radius / (size / 2) };
}
