import type * as THREE from 'three';
import type { FishModel } from './koi';
import { paint } from './koi-skin';
import {
  type BodyPlan,
  assemble,
  colored,
  crescent,
  shadeRows,
  sickle,
  wing,
} from './sea-fish-shape';

const PLAN: BodyPlan = {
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
const COLORS = { gray: '#5c6b7a', dark: '#475563' } as const;
const ROWS = [
  [0, COLORS.dark],
  [0.35, COLORS.gray],
  [0.53, '#6d7c8a'],
  [0.565, '#e9eeee'],
  [1, '#ffffff'],
] as const;

function drawGills(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(25,32,42,.8)';
  g.lineWidth = 5;
  for (let i = 0; i < 5; i++) {
    const x = w * (0.232 + i * 0.019);
    g.beginPath();
    g.moveTo(x, h * 0.4);
    g.quadraticCurveTo(x + 12, h * 0.5, x + 2, h * 0.62);
    g.stroke();
  }
}

/** 口。顔の下側で、三日月の形に開く */
function drawMouth(g: CanvasRenderingContext2D, w: number, h: number): void {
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
}

let skin: THREE.CanvasTexture | undefined;
/** 全部のサメで同じ絵を使う */
function sharkSkin(): THREE.CanvasTexture {
  const [w, h] = [1024, 512];
  skin ??= paint(w, h, (g) => {
    shadeRows(g, w, h, ROWS);
    drawGills(g, w, h);
    drawMouth(g, w, h);
  });
  return skin;
}

export function makeShark(): FishModel {
  const { gray, dark } = COLORS;
  const small = { height: 0.07, sweep: 0.07 };
  return assemble({
    plan: PLAN,
    skin: sharkSkin(),
    fins: [
      colored(sickle(PLAN, 1, { from: 0.36, to: 0.53, height: 0.3, sweep: 0.27 }), dark),
      colored(sickle(PLAN, 1, { from: 0.78, to: 0.83, ...small }), dark),
      colored(sickle(PLAN, -1, { from: 0.76, to: 0.81, ...small }), gray),
      colored(crescent(PLAN, { height: 0.46, back: 0.42 }, { height: 0.27, back: 0.2 }, 0.2), dark),
    ],
    wings: [
      { at: 0.31, y: -0.1, z: 0.15, tilt: 0.28, geometry: colored(wing(0.46, 0.21, 0.27), gray) },
      { at: 0.62, y: -0.1, z: 0.08, tilt: 0.5, geometry: colored(wing(0.15, 0.11, 0.09), gray) },
    ],
    eye: { at: 0.115, y: 0.035, z: 0.118, size: 0.026, white: '#1a2029' },
  });
}
