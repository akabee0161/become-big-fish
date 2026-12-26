import type * as THREE from 'three';
import type { FishModel } from './koi';
import {
  type BodyPlan,
  type Rows,
  type SeaFishParts,
  along,
  assemble,
  colored,
  crescent,
  sickle,
  wing,
} from './sea-fish-shape';
import { sharkSkin } from './shark-skin';

type Look = 'kid' | 'big';

const COLORS = { back: '#1f5f9c', side: '#3d8fcb', fin: '#1d5488', under: '#3a86bf' } as const;
const ROWS: Rows = [
  [0, COLORS.back],
  [0.36, COLORS.side],
  [0.53, '#66b2dd'],
  [0.575, '#eef6f8'],
  [1, '#ffffff'],
];

/** 頭と目が大きい */
const KID: BodyPlan = {
  tail: -0.68,
  stiff: 0.25,
  rings: [
    [0, 0.03, 0.02, 0.045],
    [0.04, 0.12, 0.078, 0.14],
    [0.1, 0.198, 0.138, 0.208],
    [0.2, 0.266, 0.212, 0.258],
    [0.32, 0.282, 0.25, 0.264],
    [0.45, 0.242, 0.228, 0.224],
    [0.6, 0.168, 0.164, 0.154],
    [0.78, 0.08, 0.084, 0.072],
    [0.92, 0.046, 0.05, 0.04],
    [1, 0.036, 0.036, 0.026],
    [1.04, 0.012, 0.012, 0.004],
  ],
};
const BIG: BodyPlan = {
  tail: -0.95,
  stiff: 0.35,
  rings: [
    [0, 0.014, 0.012, 0.022],
    [0.04, 0.056, 0.04, 0.08],
    [0.1, 0.108, 0.078, 0.134],
    [0.2, 0.17, 0.142, 0.186],
    [0.32, 0.212, 0.188, 0.206],
    [0.45, 0.204, 0.186, 0.19],
    [0.6, 0.154, 0.146, 0.138],
    [0.78, 0.084, 0.088, 0.075],
    [0.92, 0.048, 0.052, 0.042],
    [1, 0.036, 0.036, 0.026],
    [1.04, 0.012, 0.012, 0.004],
  ],
};

const TEETH: Record<Look, number> = { kid: 6, big: 9 };
const skins: Partial<Record<Look, THREE.CanvasTexture>> = {};
/** 同じ姿のサメは、同じ絵を使う */
function skinOf(look: Look): THREE.CanvasTexture {
  const skin = skins[look] ?? sharkSkin(ROWS, TEETH[look]);
  skins[look] = skin;
  return skin;
}

const top = (geometry: THREE.BufferGeometry) => colored(geometry, COLORS.fin);
const under = (geometry: THREE.BufferGeometry) => colored(geometry, COLORS.under);

/** 小さい腹びれ。描く回数を減らすため、羽ばたかせず、体と一緒に波打つひれにまとめる */
function bellyFins(plan: BodyPlan, geometry: THREE.BufferGeometry): THREE.BufferGeometry[] {
  const right = geometry.rotateX(0.5).translate(along(plan, 0.62), -0.1, 0.08);
  const left = right.clone().scale(1, 1, -1);
  // 左右を返すと面の表と裏も返るので、頂点の順を逆にして戻す
  left.setIndex([...(left.index?.array ?? [])].reverse());
  return [right, left].map(under);
}

function kidParts(): Omit<SeaFishParts, 'skin'> {
  const small = { height: 0.06, sweep: 0.06 };
  return {
    plan: KID,
    fins: [
      top(sickle(KID, 1, { from: 0.38, to: 0.57, height: 0.22, sweep: 0.17 })),
      top(sickle(KID, 1, { from: 0.78, to: 0.83, ...small })),
      under(sickle(KID, -1, { from: 0.76, to: 0.81, ...small })),
      top(crescent(KID, { height: 0.4, back: 0.38 }, { height: 0.24, back: 0.18 }, 0.19)),
      ...bellyFins(KID, wing(0.14, 0.1, 0.08)),
    ],
    wings: [{ at: 0.35, y: -0.13, z: 0.21, tilt: 0.3, geometry: under(wing(0.33, 0.2, 0.15)) }],
    eye: { at: 0.135, y: 0.05, z: 0.207, size: 0.07, white: '#f3f7f4' },
  };
}

function bigParts(): Omit<SeaFishParts, 'skin'> {
  const small = { height: 0.07, sweep: 0.07 };
  return {
    plan: BIG,
    fins: [
      top(sickle(BIG, 1, { from: 0.36, to: 0.54, height: 0.31, sweep: 0.27 })),
      top(sickle(BIG, 1, { from: 0.78, to: 0.83, ...small })),
      under(sickle(BIG, -1, { from: 0.76, to: 0.81, ...small })),
      top(crescent(BIG, { height: 0.47, back: 0.42 }, { height: 0.29, back: 0.2 }, 0.21)),
      ...bellyFins(BIG, wing(0.16, 0.11, 0.09)),
    ],
    wings: [{ at: 0.31, y: -0.1, z: 0.165, tilt: 0.28, geometry: under(wing(0.5, 0.22, 0.28)) }],
    eye: { at: 0.12, y: 0.035, z: 0.13, size: 0.034, white: '#e6eef0' },
  };
}

/** 自分の青いサメ。kid は場面 1・2、big は場面 3 と最後の場面の始め */
export function makeBlueShark(look: Look): FishModel {
  return assemble({ ...(look === 'kid' ? kidParts() : bigParts()), skin: skinOf(look) });
}
