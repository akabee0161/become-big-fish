import * as THREE from 'three';

/** 鼻先と、尾の付け根の x */
export const NOSE = 1;
const TAIL_BASE = -0.68;

/** 輪切りの表: [鼻先からの割合, 背までの高さ, 腹までの深さ, 横幅の半分] */
export type Ring = readonly [at: number, up: number, down: number, half: number];
const RINGS: readonly Ring[] = [
  [0, 0.012, 0.018, 0.018],
  [0.02, 0.045, 0.05, 0.055],
  [0.06, 0.088, 0.085, 0.092],
  [0.13, 0.148, 0.135, 0.132],
  [0.21, 0.205, 0.178, 0.163],
  [0.3, 0.258, 0.212, 0.184],
  [0.4, 0.283, 0.226, 0.188],
  [0.5, 0.27, 0.216, 0.177],
  [0.62, 0.225, 0.182, 0.147],
  [0.75, 0.168, 0.138, 0.102],
  [0.87, 0.128, 0.108, 0.062],
  [1, 0.118, 0.104, 0.034],
  [1.05, 0.1, 0.088, 0.014],
  [1.08, 0.06, 0.05, 0.003],
];
type Column = 1 | 2 | 3;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function slope(a: Ring, b: Ring, column: Column): number {
  return a === b ? 0 : (b[column] - a[column]) / (b[0] - a[0]);
}

/** 輪切りの表の間をなめらかにつなぐ */
export function ringAt(rings: readonly Ring[], at: number, column: Column): number {
  const ring = (i: number) => rings[Math.max(0, Math.min(rings.length - 1, i))] as Ring;
  let i = 0;
  while (i < rings.length - 2 && at > ring(i + 1)[0]) i++;
  const [a, b] = [ring(i), ring(i + 1)];
  const middle = slope(a, b, column);
  const slopeA = i > 0 ? (slope(ring(i - 1), a, column) + middle) / 2 : middle;
  const slopeB = (middle + slope(b, ring(i + 2), column)) / 2;
  const width = b[0] - a[0];
  const t = (at - a[0]) / width;
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * a[column] +
    (t3 - 2 * t2 + t) * width * slopeA +
    (-2 * t3 + 3 * t2) * b[column] +
    (t3 - t2) * width * slopeB
  );
}

/** 鼻先からの割合 → x */
export const alongBody = (at: number) => NOSE + (TAIL_BASE - NOSE) * at;
/** 体の中心の高さ。口は少し下 */
const middleY = (at: number) => -0.055 * Math.max(0, 1 - at / 0.3) ** 2;

function geometryOf(points: number[], uv: number[], index: number[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** u・v が 0..1 の面を作る */
export function sheet(
  columns: number,
  rows: number,
  at: (u: number, v: number) => [x: number, y: number, z: number],
): THREE.BufferGeometry {
  const points: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= columns; i++) {
    for (let j = 0; j <= rows; j++) {
      points.push(...at(i / columns, j / rows));
      uv.push(i / columns, 1 - j / rows);
    }
  }
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      const a = i * (rows + 1) + j;
      const b = a + rows + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return geometryOf(points, uv, index);
}

/** 輪切りをつないだ、筒の形の体。last は体の終わりの割合、up・side は輪の上での向き */
export function tube(
  slices: number,
  last: number,
  pointAt: (at: number, up: number, side: number) => [x: number, y: number, z: number],
): THREE.BufferGeometry {
  const around = 32;
  const points: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= slices; i++) {
    const at = last * (i / slices) ** 1.25;
    for (let j = 0; j < around; j++) {
      const angle = (j / around) * 2 * Math.PI;
      points.push(...pointAt(at, Math.cos(angle), Math.sin(angle)));
      uv.push(at, 1 - (angle <= Math.PI ? angle / Math.PI : 2 - angle / Math.PI));
    }
  }
  for (let i = 0; i < slices; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * around + j;
      const b = i * around + ((j + 1) % around);
      index.push(a, a + around, b, b, a + around, b + around);
    }
  }
  for (let j = 1; j < around - 1; j++) index.push(0, j, j + 1);
  return geometryOf(points, uv, index);
}

export const bodyShape = () =>
  tube(52, 1.08, (at, up, side) => [
    alongBody(at),
    middleY(at) + up * ringAt(RINGS, at, up > 0 ? 1 : 2),
    Math.sign(side) * Math.abs(side) ** 0.9 * ringAt(RINGS, at, 3),
  ]);

export const dorsalFin = () =>
  sheet(22, 4, (u, v) => {
    const at = lerp(0.36, 0.8, u);
    const height = 0.165 * Math.sin(Math.min(1, 0.25 + u * 6) * 1.5708) * (1 - 0.5 * u);
    const base = middleY(at) + ringAt(RINGS, at, 1) - 0.015;
    return [alongBody(at) - v * (0.15 - 0.02 * u), base + v * height, 0];
  });

export const analFin = () =>
  sheet(8, 4, (u, v) => {
    const at = lerp(0.76, 0.87, u);
    return [alongBody(at) - v * 0.11, -ringAt(RINGS, at, 2) + 0.015 - v * lerp(0.19, 0.07, u), 0];
  });

export const tailFin = () =>
  sheet(28, 8, (u, v) => {
    const side = 1 - 2 * u;
    const edge = Math.abs(side);
    const length = 0.2 + 0.36 * edge ** 1.25 - 0.1 * edge ** 9;
    return [TAIL_BASE + 0.03 - v * length, side * (0.1 + 0.28 * v ** 0.85) + 0.005, 0];
  });

/** 胸びれ・腹びれ */
export const sideFin = (length: number) =>
  sheet(10, 4, (u, v) => {
    const angle = lerp(-0.3, 0.95, u);
    const reach = length * (1 - 0.5 * u ** 2) * (1 - 0.25 * (1 - u) ** 6);
    return [
      lerp(0.03 - 0.06 * u, -Math.sin(angle) * reach, v),
      -0.02 * v * v,
      lerp(0, Math.cos(angle) * reach * 0.85, v),
    ];
  });
