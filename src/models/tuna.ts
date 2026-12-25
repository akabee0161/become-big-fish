import type * as THREE from 'three';
import type { FishModel } from './koi';
import { paint } from './koi-skin';
import {
  type BodyPlan,
  along,
  assemble,
  colored,
  crescent,
  shadeRows,
  sickle,
  wing,
} from './sea-fish-shape';

const PLAN: BodyPlan = {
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

const LOOKS = {
  blue: {
    /** 背（0）から腹（1）への色 */
    rows: [
      [0, '#0d1c42'],
      [0.3, '#1c3d78'],
      [0.4, '#2f6aa6'],
      [0.455, '#a9bfcf'],
      [0.7, '#dfe8ee'],
      [1, '#fbfdfd'],
    ],
    fin: '#17233f',
    /** 第 2 背びれと、しりびれ */
    second: '#8c7a2c',
    finlet: '#ffcb1f',
    line: 'rgba(12,20,40,.75)',
    shine: 'rgba(255,255,255,.55)',
    eye: '#dfe3d8',
    glow: undefined,
  },
  gold: {
    rows: [
      [0, '#c98a12'],
      [0.3, '#f0b52a'],
      [0.45, '#ffd95c'],
      [0.7, '#fff0ac'],
      [1, '#fffbe2'],
    ],
    fin: '#e09a1c',
    second: '#ffcf45',
    finlet: '#fff0a0',
    line: 'rgba(140,80,10,.6)',
    shine: 'rgba(255,255,255,.8)',
    eye: '#fffbe8',
    glow: '#b86a00',
  },
} as const;
export type TunaLook = keyof typeof LOOKS;

/** 体の絵。横が鼻先 → 尾、縦が背 → 腹 */
function paintSkin(look: TunaLook): THREE.CanvasTexture {
  const { rows, shine, line } = LOOKS[look];
  const [w, h] = [1024, 512];
  return paint(w, h, (g) => {
    shadeRows(g, w, h, rows);
    g.fillStyle = shine; // 腹の細い点線
    for (let i = 0; i < 15; i++) {
      const x = w * (0.3 + i * 0.037);
      for (let y = 0.52; y < 0.86; y += 0.034) g.fillRect(x + (y - 0.5) * 30, h * y, 4, 9);
    }
    g.strokeStyle = line;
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
}

const skins: Partial<Record<TunaLook, THREE.CanvasTexture>> = {};
/** 同じ色のマグロは、同じ絵を使い回す */
function skinOf(look: TunaLook): THREE.CanvasTexture {
  const skin = skins[look] ?? paintSkin(look);
  skins[look] = skin;
  return skin;
}

function makeFins(look: TunaLook): THREE.BufferGeometry[] {
  const { fin, second, finlet } = LOOKS[look];
  const finlets = Array.from({ length: 8 }, (_, i) => 0.665 + i * 0.037).flatMap((from) =>
    ([1, -1] as const).map((side) =>
      colored(sickle(PLAN, side, { from, to: from + 0.024, height: 0.055, sweep: 0.045 }), finlet),
    ),
  );
  const tip = { height: 0.44, back: 0.36 };
  // 尾の付け根の、横への張り出し
  const keel = () => wing(0.05, 0.13, 0.05);
  const keelX = along(PLAN, 0.9);
  return [
    colored(sickle(PLAN, 1, { from: 0.3, to: 0.5, height: 0.15, sweep: 0.1 }), fin),
    colored(sickle(PLAN, 1, { from: 0.55, to: 0.64, height: 0.24, sweep: 0.24 }), second),
    colored(sickle(PLAN, -1, { from: 0.58, to: 0.66, height: 0.22, sweep: 0.24 }), second),
    colored(crescent(PLAN, tip, tip, 0.17), fin),
    colored(keel().translate(keelX, 0, 0.02), fin),
    colored(keel().scale(1, 1, -1).translate(keelX, 0, -0.02), fin),
    ...finlets,
  ];
}

export function makeTuna(look: TunaLook): FishModel {
  const { fin, eye, glow } = LOOKS[look];
  return assemble({
    plan: PLAN,
    skin: skinOf(look),
    fins: makeFins(look),
    wings: [
      { at: 0.25, y: -0.02, z: 0.155, tilt: 0.45, geometry: colored(wing(0.36, 0.11, 0.26), fin) },
      { at: 0.31, y: -0.21, z: 0.06, tilt: 0.9, geometry: colored(wing(0.13, 0.08, 0.08), fin) },
    ],
    eye: { at: 0.095, y: 0.02, z: 0.085, size: 0.043, white: eye },
    ...(glow ? { glow } : {}),
  });
}
