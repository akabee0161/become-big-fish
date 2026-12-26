import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { colored } from '../models/sea-fish-shape';
import type { Rnd } from '../rules/types';
import { fadeTo } from './fade';
import { SHIP } from './layout';

const PLANK_COLORS = ['#7d6248', '#6a5340', '#5c5a46', '#8a7052', '#4f5f50'] as const;
const COLORS = {
  rib: '#59452f',
  rail: '#8f7450',
  bowsprit: '#7a6044',
  mast: '#6d5740',
  cabin: '#6b543e',
  roof: '#8a6d4c',
} as const;
const [RIBS, PLANKS, PLANK_ROWS] = [6, 6, 11];
/** 船のふちの高さ */
const DECK = 2.05;
/** 船室の真ん中の x */
const CABIN_X = SHIP.stern - SHIP.half + 0.75;
/** 隠れている間の、船室の濃さ */
const CLEAR = 0.22;
const LAMP_OPACITY = 0.45;

/** 割れた船の半分。out は、割れ目（0）から先（1）への割合 */
interface HalfShip {
  /** 横腹までの幅。へさきは細く、とがる */
  widthAt(out: number): number;
  xAt(out: number): number;
  /** 先ほど、少し持ち上がる */
  liftAt(out: number): number;
  /** へさきの板は、先のとがりに沿って曲げる */
  yawAt(out: number): number;
}

const bowWidth = (out: number) => SHIP.wide * Math.sqrt(Math.max(0.02, 1 - out ** 3));
const BOW: HalfShip = {
  widthAt: bowWidth,
  xAt: (out) => SHIP.bow + (out * 2 - 1) * SHIP.half,
  liftAt: (out) => 0.9 * out ** 2,
  yawAt: (out) => Math.atan2(bowWidth(out - 0.08) - bowWidth(out + 0.08), 0.32 * SHIP.half),
};
const STERN: HalfShip = {
  widthAt: (out) => SHIP.wide * (1 - 0.18 * out ** 2),
  xAt: (out) => SHIP.stern - (out * 2 - 1) * SHIP.half,
  liftAt: (out) => 0.5 * out ** 2,
  yawAt: () => 0,
};

/** 船の骨。半分の輪を並べる */
function ribs({ widthAt, xAt, liftAt }: HalfShip): THREE.BufferGeometry[] {
  return Array.from({ length: RIBS + 1 }, (_, i) => i / RIBS)
    .filter((out) => widthAt(out) >= 0.5)
    .map((out) => {
      const wide = widthAt(out);
      const ring = new THREE.TorusGeometry(1, 0.13 / wide, 5, 14, Math.PI)
        .rotateZ(Math.PI)
        .rotateY(Math.PI / 2)
        .scale(1, 2.15, wide);
      return colored(ring.translate(xAt(out), DECK + liftAt(out), 0), COLORS.rib);
    });
}

/** ふちの手すり */
function rails({ widthAt, xAt, liftAt }: HalfShip): THREE.BufferGeometry[] {
  return [1, -1].map((side) => {
    const points = [0, 0.25, 0.5, 0.75, 0.9, 1].map(
      (out) => new THREE.Vector3(xAt(out), 2.12 + liftAt(out), side * widthAt(out)),
    );
    const curve = new THREE.CatmullRomCurve3(points);
    return colored(new THREE.TubeGeometry(curve, 16, 0.12, 6), COLORS.rail);
  });
}

/** 横腹に張った板。割れ目に近いほど、はがれている */
function planks({ widthAt, xAt, liftAt, yawAt }: HalfShip, rnd: Rnd): THREE.BufferGeometry[] {
  const places: THREE.Matrix4[] = [];
  for (let i = 0; i < PLANKS; i++) {
    for (let row = 0; row < PLANK_ROWS; row++) {
      const out = (i + 0.5) / PLANKS;
      const angle = ((row + 0.5) / PLANK_ROWS) * Math.PI;
      if (rnd() < 0.42 * (1 - out) + 0.05) continue;
      const at = new THREE.Vector3(
        xAt(out),
        DECK + liftAt(out) - Math.sin(angle) * 2.12,
        Math.cos(angle) * widthAt(out),
      );
      const tilt = new THREE.Euler(
        angle - Math.PI / 2 + (rnd() - 0.5) * 0.05,
        yawAt(out) * Math.cos(angle),
        (rnd() - 0.5) * 0.05,
        'YXZ',
      );
      const size = new THREE.Vector3(1.16 + rnd() * 0.25, 0.09, 0.6);
      places.push(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(tilt), size));
    }
  }
  return places.map((place) => {
    const color = PLANK_COLORS[Math.floor(rnd() * PLANK_COLORS.length)] ?? PLANK_COLORS[0];
    return colored(new THREE.BoxGeometry(1, 1, 1), color).applyMatrix4(place);
  });
}

type Point = readonly [x: number, y: number, z: number];

function pole(from: Point, to: Point, thick: number, color: string): THREE.BufferGeometry {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const lean = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    b.clone().sub(a).normalize(),
  );
  const stick = new THREE.CylinderGeometry(thick * 0.75, thick, a.distanceTo(b), 8);
  const middle = a.add(b).multiplyScalar(0.5);
  return colored(stick.applyQuaternion(lean).translate(middle.x, middle.y, middle.z), color);
}

/** へさきの棒と、傾いた帆柱 */
function poles(): THREE.BufferGeometry[] {
  const { bow, stern, half } = SHIP;
  return [
    pole([bow + half, 2.9, 0], [bow + half + 2.6, 4.2, 0], 0.13, COLORS.bowsprit),
    pole([stern + 1.4, 0.2, -2.2], [stern + 0.2, 6.2, -3.4], 0.2, COLORS.mast),
    pole([stern + 1.9, 4.4, -3.7], [stern - 1.2, 4.7, -2.5], 0.11, COLORS.mast),
  ];
}

/** 船室のほかの木の部品を、1 つの形にまとめる */
function makeHull(rnd: Rnd): THREE.Mesh {
  const halves = [BOW, STERN].flatMap((half) => [
    ...ribs(half),
    ...rails(half),
    ...planks(half, rnd),
  ]);
  const parts = [...halves, ...poles()];
  return new THREE.Mesh(
    mergeGeometries(parts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
  );
}

/** 船の後ろの、窓のある部屋 */
function makeCabin(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const room = colored(new THREE.BoxGeometry(1.7, 1.7, SHIP.wide * 1.45), COLORS.cabin);
  const roof = colored(new THREE.BoxGeometry(2, 0.16, SHIP.wide * 1.7), COLORS.roof);
  return new THREE.Mesh(
    mergeGeometries([room.translate(CABIN_X, 3.1, 0), roof.translate(CABIN_X, 4, 0)]),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, transparent: true }),
  );
}

/** 前の 3 つと、左右の 2 つの窓。turn は窓の向き */
const WINDOWS: readonly { at: Point; turn: number }[] = [
  ...[-1.05, 0, 1.05].map((z) => ({ at: [CABIN_X + 0.87, 3.15, z] as const, turn: Math.PI / 2 })),
  { at: [CABIN_X, 3.15, SHIP.wide * 0.725 + 0.01], turn: 0 },
  { at: [CABIN_X, 3.15, -SHIP.wide * 0.725 - 0.01], turn: Math.PI },
];

/** 窓のあかりと、まわりのぼんやりした光 */
function makeWindows(dot: THREE.Texture) {
  const panes = WINDOWS.map(({ at, turn }) =>
    new THREE.CircleGeometry(0.27, 16).rotateY(turn).translate(...at),
  );
  const glass = new THREE.Mesh(
    mergeGeometries(panes),
    new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true }),
  );
  const centers = new THREE.Float32BufferAttribute(
    WINDOWS.flatMap(({ at }) => [...at]),
    3,
  );
  const halo = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', centers),
    new THREE.PointsMaterial({
      map: dot,
      color: '#ffc05a',
      size: 2.2,
      transparent: true,
      opacity: LAMP_OPACITY,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  return { glass, halo };
}

/** 真ん中で割れて沈んだ木の船。上が開いているので、中に隠れても見える */
export function makeShip(
  rnd: Rnd,
  dot: THREE.Texture,
): {
  root: THREE.Group;
  /** 後ろ半分に隠れている間、船室を透かす */
  fade(isHiding: boolean, dt: number): void;
} {
  const root = new THREE.Group();
  const cabin = makeCabin();
  const { glass, halo } = makeWindows(dot);
  for (const mesh of [makeHull(rnd), cabin]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  root.add(glass, halo);
  return {
    root,
    fade(isHiding, dt) {
      fadeTo(cabin.material, isHiding ? CLEAR : 1, dt);
      glass.material.opacity = cabin.material.opacity;
      halo.material.opacity = LAMP_OPACITY * cabin.material.opacity;
    },
  };
}
