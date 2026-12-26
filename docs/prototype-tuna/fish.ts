// マグロとサメの形。見本なので、本編では読みやすく書き直す
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { FishModel } from '../../src/models/koi';

type Ring = readonly [at: number, up: number, down: number, half: number];
type Uniforms = Record<'uBeat' | 'uAmp' | 'uTurn' | 'uStiff', { value: number }>;

// ---- 泳ぎの波。stiff が 1 に近いほど、体は動かさず尾だけを振る
const envelope = (d: number, stiff: number) =>
  (0.16 - 0.5 * d + 1.3 * d * d) * (1 - stiff) + (0.03 + 0.95 * d ** 3) * stiff;
const bendAt = (u: Uniforms, x: number) => {
  const d = (1 - x) / 2.2;
  const s = u.uStiff.value;
  const phase = 6.2832 * (d * (0.95 - 0.45 * s) - u.uBeat.value);
  return u.uAmp.value * envelope(d, s) * Math.sin(phase) + u.uTurn.value * d * d;
};
const bendAngle = (u: Uniforms, x: number) =>
  Math.atan((bendAt(u, x + 0.01) - bendAt(u, x - 0.01)) / 0.02);
const HEADER = `uniform float uBeat,uAmp,uTurn,uStiff;
float bendAt(float x){float d=(1.-x)/2.2;
float e=mix(.16-.5*d+1.3*d*d,.03+.95*d*d*d,uStiff);
return uAmp*e*sin(6.2832*(d*(.95-.45*uStiff)-uBeat))+uTurn*d*d;}
`;
const ANGLE = `float bendAng=atan((bendAt(position.x+.01)-bendAt(position.x-.01))/.02);
float cb=cos(bendAng),sb=sin(bendAng);
`;
function bendable<T extends THREE.Material>(material: T, uniforms: Uniforms): T {
  const isDepth = 'isMeshDepthMaterial' in material;
  material.customProgramCacheKey = () => `bend2-${isDepth}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    let code = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `${isDepth ? ANGLE : ''}vec3 transformed=vec3(position.x-position.z*sb,position.y,bendAt(position.x)+position.z*cb);`,
    );
    if (!isDepth) {
      code = code.replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>\n${ANGLE}objectNormal=vec3(objectNormal.x*cb-objectNormal.z*sb,objectNormal.y,objectNormal.x*sb+objectNormal.z*cb);`,
      );
    }
    shader.vertexShader = HEADER + code;
  };
  return material;
}

// ---- 形
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function ringAt(rings: readonly Ring[], at: number, column: 1 | 2 | 3): number {
  const ring = (i: number) => rings[Math.max(0, Math.min(rings.length - 1, i))] as Ring;
  const slope = (a: Ring, b: Ring) => (a === b ? 0 : (b[column] - a[column]) / (b[0] - a[0]));
  let i = 0;
  while (i < rings.length - 2 && at > ring(i + 1)[0]) i++;
  const [a, b] = [ring(i), ring(i + 1)];
  const middle = slope(a, b);
  const sa = i > 0 ? (slope(ring(i - 1), a) + middle) / 2 : middle;
  const sb = (middle + slope(b, ring(i + 2))) / 2;
  const w = b[0] - a[0];
  const t = (at - a[0]) / w;
  const [t2, t3] = [t * t, t * t * t];
  return (
    (2 * t3 - 3 * t2 + 1) * a[column] +
    (t3 - 2 * t2 + t) * w * sa +
    (3 * t2 - 2 * t3) * b[column] +
    (t3 - t2) * w * sb
  );
}

function geometryOf(points: number[], uv: number[], index: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function sheet(cols: number, rows: number, at: (u: number, v: number) => [number, number, number]) {
  const [points, uv, index]: number[][] = [[], [], []] as number[][];
  for (let i = 0; i <= cols; i++) {
    for (let j = 0; j <= rows; j++) {
      points?.push(...at(i / cols, j / rows));
      uv?.push(i / cols, j / rows);
    }
  }
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const a = i * (rows + 1) + j;
      const b = a + rows + 1;
      index?.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return geometryOf(points as number[], uv as number[], index as number[]);
}

interface Plan {
  rings: readonly Ring[];
  /** 尾の付け根の x */
  tail: number;
  stiff: number;
}
const along = (plan: Plan, at: number) => 1 + (plan.tail - 1) * at;

function bodyShape(plan: Plan) {
  const [slices, around] = [54, 32];
  const last = (plan.rings.at(-1) as Ring)[0];
  const points: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= slices; i++) {
    const at = last * (i / slices) ** 1.25;
    for (let j = 0; j < around; j++) {
      const angle = (j / around) * 2 * Math.PI;
      const [up, side] = [Math.cos(angle), Math.sin(angle)];
      points.push(
        along(plan, at),
        up * ringAt(plan.rings, at, up > 0 ? 1 : 2),
        side * ringAt(plan.rings, at, 3),
      );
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

function painted(g: THREE.BufferGeometry, color: string, matrix?: THREE.Matrix4) {
  const { r, g: green, b } = new THREE.Color(color);
  const count = g.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, green, b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return matrix ? g.applyMatrix4(matrix) : g;
}

/** 鎌の形のひれ。from〜to は付け根。dir が 1 なら背、-1 なら腹 */
function sickle(plan: Plan, from: number, to: number, height: number, sweep: number, dir: 1 | -1) {
  return sheet(6, 6, (u, v) => {
    const at = lerp(from, to, u);
    const base = ringAt(plan.rings, at, dir > 0 ? 1 : 2) - 0.02;
    const front = along(plan, from) - sweep * v ** 1.4;
    const chord = (along(plan, from) - along(plan, to)) * (1 - v) ** 0.75 + 0.008;
    return [front - u * chord, dir * (base * (1 - v * 0.3) + height * v), 0];
  });
}

/** 三日月形の尾びれ。up・down は上下の長さと、後ろへの流れ */
function crescent(plan: Plan, up: [number, number], down: [number, number], chord: number) {
  return sheet(28, 4, (u, v) => {
    const side = 1 - 2 * u;
    const edge = Math.abs(side);
    const [tall, back] = side > 0 ? up : down;
    const front = plan.tail + 0.05 - back * edge ** 1.3;
    return [front - v * (chord * (1 - edge ** 1.6) + 0.012), side * tall, 0];
  });
}

/** 横へ張り出すひれ */
function wing(length: number, chord: number, sweep: number) {
  return sheet(6, 6, (u, v) => [
    -sweep * v ** 1.3 - u * chord * (1 - v) ** 0.7,
    -0.05 * v * v,
    length * v,
  ]);
}

function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [w, h];
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  draw(g);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** 背（0）から腹（1）への色を縦に塗る */
function shadeRows(g: CanvasRenderingContext2D, w: number, h: number, stops: [number, string][]) {
  const shade = g.createLinearGradient(0, 0, 0, h);
  for (const [at, color] of stops) shade.addColorStop(at, color);
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
}

interface Parts {
  plan: Plan;
  skin: THREE.Texture;
  fins: THREE.BufferGeometry[];
  wings: { at: number; y: number; z: number; geometry: THREE.BufferGeometry; tilt: number }[];
  eye: { at: number; y: number; z: number; size: number; white: string };
  emissive?: string;
}

const ball = () => new THREE.SphereGeometry(1, 14, 10);
const placed = (x: number, y: number, z: number, s: [number, number, number]) =>
  new THREE.Matrix4().makeScale(...s).setPosition(x, y, z);

function assemble({ plan, skin, fins, wings, eye, emissive }: Parts): FishModel {
  const uniforms: Uniforms = {
    uBeat: { value: 0 },
    uAmp: { value: 0.19 },
    uTurn: { value: 0 },
    uStiff: { value: plan.stiff },
  };
  const root = new THREE.Group();
  root.rotation.order = 'YZX';
  const glow = emissive ? { emissive, emissiveIntensity: 0.55 } : {};
  const depth = bendable(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), uniforms);
  const side = THREE.DoubleSide;
  const body = new THREE.MeshStandardMaterial({ map: skin, roughness: 0.38, side, ...glow });
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side, ...glow });
  for (const [geometry, material] of [
    [bodyShape(plan), body],
    [mergeGeometries(fins), plain],
  ] as const) {
    const mesh = new THREE.Mesh(geometry, bendable(material, uniforms));
    mesh.customDepthMaterial = depth;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);
  }
  const still = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.35,
    side: THREE.DoubleSide,
    ...glow,
  });
  const riders: { x: number; pivot: THREE.Group }[] = [];
  const flaps: { mesh: THREE.Mesh; tilt: number }[] = [];
  for (const one of wings) {
    for (const s of [1, -1]) {
      const mesh = new THREE.Mesh(one.geometry, still);
      mesh.castShadow = true;
      const holder = new THREE.Group();
      holder.position.set(0, one.y, one.z * s);
      holder.scale.z = s;
      holder.add(mesh);
      const pivot = new THREE.Group();
      pivot.add(holder);
      riders.push({ x: along(plan, one.at), pivot });
      flaps.push({ mesh, tilt: one.tilt });
      root.add(pivot);
    }
  }
  const { size } = eye;
  const eyes = [1, -1].flatMap((s) => [
    painted(ball(), eye.white, placed(0, eye.y, s * eye.z, [size, size, size * 0.5])),
    painted(ball(), '#0b0d14', placed(0.003, eye.y, s * (eye.z + size * 0.32), [size * 0.62, size * 0.62, size * 0.35])),
    painted(ball(), '#ffffff', placed(size * 0.25, eye.y + size * 0.28, s * (eye.z + size * 0.6), [size * 0.17, size * 0.17, size * 0.1])),
  ]);
  const head = new THREE.Group();
  head.add(new THREE.Mesh(mergeGeometries(eyes), still));
  riders.push({ x: along(plan, eye.at), pivot: head });
  root.add(head);
  return {
    root,
    setPose({ beat, turn, amp }) {
      uniforms.uBeat.value = beat;
      uniforms.uTurn.value = turn;
      uniforms.uAmp.value = amp;
      for (const { x, pivot } of riders) {
        pivot.position.set(x, 0, bendAt(uniforms, x));
        pivot.rotation.y = -bendAngle(uniforms, x);
      }
      for (const { mesh, tilt } of flaps) {
        mesh.rotation.x = tilt + 0.07 * Math.sin(beat * 2.4) + Math.abs(turn) * 0.4;
      }
    },
    setOpacity(opacity) {
      for (const material of [body, plain, still]) {
        material.transparent = opacity < 1;
        material.opacity = opacity;
      }
    },
    dispose() {},
  };
}

const TUNA: Plan = {
  tail: -0.9,
  stiff: 1,
  rings: [
    [0, 0.01, 0.014, 0.01],
    [0.03, 0.045, 0.052, 0.045],
    [0.1, 0.115, 0.12, 0.098],
    [0.2, 0.19, 0.188, 0.152],
    [0.32, 0.243, 0.24, 0.186],
    [0.45, 0.252, 0.256, 0.19],
    [0.6, 0.208, 0.218, 0.155],
    [0.75, 0.128, 0.134, 0.095],
    [0.87, 0.058, 0.06, 0.05],
    [0.95, 0.032, 0.032, 0.044],
    [1, 0.028, 0.028, 0.034],
    [1.05, 0.012, 0.012, 0.004],
  ],
};
const TUNA_LOOKS = {
  blue: {
    rows: [[0, '#0d1c42'], [0.3, '#1c3d78'], [0.4, '#2f6aa6'], [0.455, '#a9bfcf'], [0.7, '#dfe8ee'], [1, '#fbfdfd']],
    fin: '#17233f',
    second: '#8c7a2c',
    yellow: '#ffcb1f',
    line: 'rgba(12,20,40,.75)',
    shine: 'rgba(255,255,255,.55)',
    eye: '#dfe3d8',
  },
  gold: {
    rows: [[0, '#c98a12'], [0.3, '#f0b52a'], [0.45, '#ffd95c'], [0.7, '#fff0ac'], [1, '#fffbe2']],
    fin: '#e09a1c',
    second: '#ffcf45',
    yellow: '#fff0a0',
    line: 'rgba(140,80,10,.6)',
    shine: 'rgba(255,255,255,.8)',
    eye: '#fffbe8',
  },
} as const;

export function makeTuna(look: keyof typeof TUNA_LOOKS): FishModel {
  const c = TUNA_LOOKS[look];
  const skin = paint(1024, 512, (g) => {
    const [w, h] = [1024, 512];
    shadeRows(g, w, h, c.rows as unknown as [number, string][]);
    g.fillStyle = c.shine; // 腹の細い点線
    for (let i = 0; i < 15; i++) {
      const x = w * (0.3 + i * 0.037);
      for (let y = 0.52; y < 0.86; y += 0.034) g.fillRect(x + (y - 0.5) * 30, h * y, 4, 9);
    }
    g.strokeStyle = c.line;
    g.lineCap = 'round';
    g.lineWidth = 5; // えらぶた
    g.beginPath();
    g.moveTo(w * 0.2, h * 0.24);
    g.bezierCurveTo(w * 0.265, h * 0.38, w * 0.262, h * 0.62, w * 0.18, h * 0.84);
    g.stroke();
    g.lineWidth = 6; // 口
    g.beginPath();
    g.moveTo(0, h * 0.56);
    g.quadraticCurveTo(w * 0.05, h * 0.6, w * 0.085, h * 0.7);
    g.stroke();
  });
  const finlets = Array.from({ length: 8 }, (_, i) => 0.665 + i * 0.037).flatMap((at) =>
    ([1, -1] as const).map((dir) =>
      painted(sickle(TUNA, at, at + 0.024, 0.055, 0.045, dir), c.yellow),
    ),
  );
  const fins = [
    painted(sickle(TUNA, 0.3, 0.5, 0.15, 0.1, 1), c.fin),
    painted(sickle(TUNA, 0.55, 0.64, 0.24, 0.24, 1), c.second),
    painted(sickle(TUNA, 0.58, 0.66, 0.22, 0.24, -1), c.second),
    painted(crescent(TUNA, [0.44, 0.36], [0.44, 0.36], 0.17), c.fin),
    painted(wing(0.05, 0.13, 0.05).translate(along(TUNA, 0.9), 0, 0.02), c.fin), // 尾の付け根の張り出し
    painted(wing(0.05, 0.13, 0.05).scale(1, 1, -1).translate(along(TUNA, 0.9), 0, -0.02), c.fin),
    ...finlets,
  ];
  return assemble({
    plan: TUNA,
    skin,
    fins,
    wings: [
      { at: 0.25, y: -0.02, z: 0.155, tilt: 0.45, geometry: painted(wing(0.36, 0.11, 0.26), c.fin) },
      { at: 0.31, y: -0.21, z: 0.06, tilt: 0.9, geometry: painted(wing(0.13, 0.08, 0.08), c.fin) },
    ],
    eye: { at: 0.095, y: 0.02, z: 0.085, size: 0.043, white: c.eye },
    ...(look === 'gold' ? { emissive: '#b86a00' } : {}),
  });
}

const SHARK: Plan = {
  tail: -0.95,
  stiff: 0.35,
  rings: [
    [0, 0.014, 0.012, 0.022],
    [0.04, 0.05, 0.035, 0.075],
    [0.1, 0.095, 0.07, 0.125],
    [0.2, 0.155, 0.13, 0.172],
    [0.32, 0.196, 0.172, 0.19],
    [0.45, 0.19, 0.172, 0.176],
    [0.6, 0.145, 0.138, 0.13],
    [0.78, 0.08, 0.084, 0.072],
    [0.92, 0.046, 0.05, 0.04],
    [1, 0.036, 0.036, 0.026],
    [1.04, 0.012, 0.012, 0.004],
  ],
};

export function makeShark(): FishModel {
  const [gray, dark] = ['#5c6b7a', '#475563'];
  const skin = paint(1024, 512, (g) => {
    const [w, h] = [1024, 512];
    shadeRows(g, w, h, [[0, dark], [0.35, gray], [0.53, '#6d7c8a'], [0.565, '#e9eeee'], [1, '#ffffff']]);
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(25,32,42,.8)'; // えらの切れ込み
    g.lineWidth = 5;
    for (let i = 0; i < 5; i++) {
      const x = w * (0.232 + i * 0.019);
      g.beginPath();
      g.moveTo(x, h * 0.4);
      g.quadraticCurveTo(x + 12, h * 0.5, x + 2, h * 0.62);
      g.stroke();
    }
    // 口。顔の下側で、三日月の形に開く
    g.fillStyle = '#5a1620';
    g.beginPath();
    g.moveTo(w * 0.165, h * 0.62);
    g.quadraticCurveTo(w * 0.075, h * 0.75, w * 0.062, h);
    g.lineTo(w * 0.1, h);
    g.quadraticCurveTo(w * 0.11, h * 0.8, w * 0.165, h * 0.62);
    g.fill();
    g.fillStyle = '#fff';
    for (let i = 0; i < 9; i++) {
      const t = i / 9;
      const x = w * (0.063 + 0.085 * t ** 1.8);
      const y = h * (0.99 - 0.33 * t);
      g.beginPath();
      g.moveTo(x - 1, y - 11);
      g.lineTo(x - 1, y + 9);
      g.lineTo(x + 19, y - 1);
      g.fill();
    }
  });
  const fins = [
    painted(sickle(SHARK, 0.36, 0.53, 0.3, 0.27, 1), dark),
    painted(sickle(SHARK, 0.78, 0.83, 0.07, 0.07, 1), dark),
    painted(sickle(SHARK, 0.76, 0.81, 0.07, 0.07, -1), gray),
    painted(crescent(SHARK, [0.46, 0.42], [0.27, 0.2], 0.2), dark),
  ];
  return assemble({
    plan: SHARK,
    skin,
    fins,
    wings: [
      { at: 0.31, y: -0.1, z: 0.15, tilt: 0.28, geometry: painted(wing(0.46, 0.21, 0.27), gray) },
      { at: 0.62, y: -0.1, z: 0.08, tilt: 0.5, geometry: painted(wing(0.15, 0.11, 0.09), gray) },
    ],
    eye: { at: 0.115, y: 0.035, z: 0.118, size: 0.026, white: '#1a2029' },
  });
}
