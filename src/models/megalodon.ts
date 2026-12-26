import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type FishModel, ball, painted, placed } from './koi';
import {
  type BodyPlan,
  type Rows,
  assemble,
  colored,
  crescent,
  sickle,
  wing,
} from './sea-fish-shape';
import { sharkSkin } from './shark-skin';

export interface Megalodon extends FishModel {
  /** 口の開き。0（閉じる）〜1 */
  setMouth(open: number): void;
}

const PLAN: BodyPlan = {
  tail: -0.93,
  stiff: 0.45,
  rings: [
    [0, 0.03, 0.012, 0.045],
    [0.03, 0.092, 0.03, 0.125],
    [0.1, 0.165, 0.055, 0.19],
    [0.17, 0.215, 0.12, 0.225],
    [0.24, 0.245, 0.2, 0.248],
    [0.34, 0.265, 0.24, 0.258],
    [0.46, 0.25, 0.23, 0.236],
    [0.6, 0.19, 0.18, 0.172],
    [0.78, 0.1, 0.104, 0.092],
    [0.92, 0.056, 0.06, 0.05],
    [1, 0.042, 0.042, 0.03],
    [1.04, 0.012, 0.012, 0.004],
  ],
};
const COLORS = {
  back: '#2c3644',
  side: '#566373',
  fin: '#28313e',
  under: '#4a5665',
  belly: '#e8e2d0',
} as const;
const ROWS: Rows = [
  [0, COLORS.back],
  [0.38, COLORS.side],
  [0.54, '#76818e'],
  [0.6, COLORS.belly],
  [1, '#f6f2e6'],
];

/** 昔の戦いのきずの、始めの位置 */
const SCARS = [
  [0.36, 0.2],
  [0.385, 0.18],
  [0.41, 0.17],
  [0.62, 0.34],
  [0.64, 0.32],
] as const;
function drawScars(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.strokeStyle = 'rgba(214,220,226,.6)';
  g.lineCap = 'round';
  g.lineWidth = 5;
  for (const [x, y] of SCARS) {
    g.beginPath();
    g.moveTo(w * x, h * y);
    g.lineTo(w * (x + 0.035), h * (y + 0.17));
    g.stroke();
  }
}

let skin: THREE.CanvasTexture | undefined;
function megalodonSkin(): THREE.CanvasTexture {
  skin ??= sharkSkin(ROWS, 0, drawScars);
  return skin;
}

function makeBody(): FishModel {
  const small = { height: 0.08, sweep: 0.08 };
  const top = (geometry: THREE.BufferGeometry) => colored(geometry, COLORS.fin);
  const under = (geometry: THREE.BufferGeometry) => colored(geometry, COLORS.under);
  return assemble({
    plan: PLAN,
    skin: megalodonSkin(),
    fins: [
      top(sickle(PLAN, 1, { from: 0.35, to: 0.56, height: 0.34, sweep: 0.26 })),
      top(sickle(PLAN, 1, { from: 0.78, to: 0.84, ...small })),
      under(sickle(PLAN, -1, { from: 0.76, to: 0.82, ...small })),
      top(crescent(PLAN, { height: 0.5, back: 0.4 }, { height: 0.38, back: 0.28 }, 0.24)),
    ],
    wings: [
      { at: 0.33, y: -0.12, z: 0.2, tilt: 0.3, geometry: under(wing(0.56, 0.27, 0.27)) },
      { at: 0.62, y: -0.12, z: 0.1, tilt: 0.5, geometry: under(wing(0.19, 0.14, 0.1)) },
    ],
    eye: { at: 0.105, y: 0.062, z: 0.178, size: 0.026, white: '#0c1016' },
  });
}

interface TeethRow {
  count: number;
  /** U の字の、前後と左右の長さ */
  long: number;
  wide: number;
  size: number;
  /** 1 なら上向き、-1 なら下向き */
  side: 1 | -1;
  at: readonly [x: number, y: number];
}

/** U の字に並ぶ歯。前の歯ほど大きい */
function teeth({ count, long, wide, size, side, at }: TeethRow): THREE.BufferGeometry[] {
  return Array.from({ length: count }, (_, i) => {
    const across = (i / (count - 1)) * 2 - 1;
    const angle = across * 1.45;
    const tall = size * (1 - 0.35 * Math.abs(across));
    const cone = new THREE.ConeGeometry(tall * 0.42, tall, 4);
    cone.scale(0.5, 1, 1).translate(0, tall / 2, 0);
    if (side < 0) cone.rotateX(Math.PI);
    cone.rotateY(-angle).translate(Math.cos(angle) * long, 0, Math.sin(angle) * wide);
    return colored(cone.translate(...at, 0), '#fffdf2');
  });
}

/** 頂点の番号の付け方が違う形も、1 つにまとめる */
const joined = (parts: THREE.BufferGeometry[]) =>
  mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)));

/** 動かない、のどの奥と上の歯 */
function upperMouth(): THREE.BufferGeometry {
  return joined([
    painted(ball(), '#4b0d18', placed(0.6, -0.085, 0, [0.27, 0.075, 0.18])),
    ...teeth({ count: 17, long: 0.29, wide: 0.172, size: 0.066, side: -1, at: [0.56, -0.048] }),
  ]);
}

/** ちょうつがいから開く、下のあごと歯 */
function lowerJaw(): THREE.BufferGeometry {
  const chin = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const gum = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
  return joined([
    painted(chin, COLORS.belly, placed(0.1, 0, 0, [0.3, 0.085, 0.185])),
    painted(gum, '#7a2230', placed(0.1, -0.004, 0, [0.29, 1, 0.177])),
    ...teeth({ count: 15, long: 0.27, wide: 0.158, size: 0.052, side: 1, at: [0.1, -0.006] }),
  ]);
}

/** 大昔の巨大ザメ。口が本当に開く */
export function makeMegalodon(): Megalodon {
  const fish = makeBody();
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const jaw = new THREE.Mesh(lowerJaw(), material);
  jaw.castShadow = true;
  const hinge = new THREE.Group();
  hinge.position.set(0.44, -0.105, 0);
  hinge.add(jaw);
  fish.root.add(new THREE.Mesh(upperMouth(), material), hinge);
  const setMouth = (open: number) => {
    hinge.rotation.z = -0.05 - 0.55 * open;
  };
  setMouth(0);
  return { ...fish, setMouth };
}
