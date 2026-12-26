import { WORLD } from '../rules/swim';
import type { Hide, Layout, PlaceId, Rnd, Rock } from '../rules/types';

const GATE = { x: 16, z: 0 } as const;
/** 門の柱。中心から左右へこれだけ離れて立つ */
const GATE_HALF_WIDTH = 3.3;
const HIDE_RADIUS = 1.9;
const ROCK_COUNT = 34;
/** 見た目の大きさに対する、当たりの大きさ */
const ROCK_HIT = 0.95;

/** 川の倒木。門の奥から岸へ向かって横たわる */
export const LOG = {
  from: { x: 21, y: 0.7, z: 3.8 },
  to: { x: 18, y: 1.5, z: 13 },
  radius: 0.75,
} as const;

const HIDE_SPOTS: readonly (readonly [x: number, z: number])[] = [
  [6, 6],
  [-5, 6],
  [-7, -4],
  [3, -7],
  [12, -8],
  [-13, 3],
  [1, 13],
  [-3, -14],
  [12, 11],
];

/** 水底の高さ。岸へ近づくと上がる */
export function groundHeight(x: number, z: number): number {
  const waves = 0.18 * Math.sin(x * 0.5) * Math.cos(z * 0.4) + 0.1 * Math.sin(x * 1.3 + z);
  const shore = Math.max(0, Math.hypot(x, z) - WORLD.radius + 1) ** 2 * 0.22;
  return waves + shore;
}

const nearGate = (x: number, z: number) => Math.hypot(x - GATE.x, z - GATE.z) < 6;
/** 始めの所から門までの、まっすぐな道の上か */
const onPath = (x: number, z: number, size: number) => x > 0 && Math.abs(z) < 2 + size;

function blocksTheWay(x: number, z: number, size: number): boolean {
  const inHide = HIDE_SPOTS.some(([u, w]) => Math.hypot(x - u, z - w) < 2.2 + size);
  return nearGate(x, z) || onPath(x, z, size) || inHide;
}

/** 石の大きさ。滝つぼでは、大きな石は岸の近くだけに置き、中を広く空ける */
function rockSize(place: PlaceId, distance: number, rnd: Rnd): number {
  if (place !== 'basin') return 0.35 + rnd() ** 2 * 1.3;
  return distance > 17 ? 1.5 + rnd() * 1.3 : 0.35 + rnd() ** 2 * 0.9;
}

function placeRock(place: PlaceId, rnd: Rnd): Rock {
  for (;;) {
    const angle = rnd() * Math.PI * 2;
    const distance = 5 + rnd() * 19;
    const size = rockSize(place, distance, rnd);
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    if (blocksTheWay(x, z, size)) continue;
    return [x, groundHeight(x, z) + size * 0.25, z, size * ROCK_HIT];
  }
}

/** 倒木の当たり。玉を並べて棒の代わりにする */
function logHits(): Rock[] {
  const count = 9;
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const at = (key: 'x' | 'y' | 'z') => LOG.from[key] + (LOG.to[key] - LOG.from[key]) * t;
    return [at('x'), at('y'), at('z'), LOG.radius] as const;
  });
}

/** 門の柱も石として扱う。描く石の後ろに並べる */
function gatePosts(): Rock[] {
  return [1, -1].map((side) => [GATE.x, 0.8, GATE.z + side * GATE_HALF_WIDTH, 0.5] as const);
}

/** 沖の水底の高さ。まわりは深い海へ落ちていく */
export function seaGroundHeight(x: number, z: number): number {
  const dunes = 0.28 * Math.sin(x * 0.32 + z * 0.12) + 0.14 * Math.sin(z * 0.6 - x * 0.2);
  const outside = Math.max(0, Math.hypot(x, z) - 23);
  return dunes - 0.12 * outside ** 1.7;
}

function placeSeaRock(rnd: Rnd): Rock {
  for (;;) {
    const angle = rnd() * Math.PI * 2;
    const distance = 8 + rnd() * 15;
    const size = 0.3 + rnd() ** 2 * 1.2;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    if (nearGate(x, z) || onPath(x, z, size)) continue;
    return [x, seaGroundHeight(x, z) + size * 0.2, z, size];
  }
}

const SEAS: readonly PlaceId[] = ['morning-sea', 'day-sea', 'evening-sea'];

/** 場所の石・隠れ場所・門を決める。門はどの場所も同じ。沖には、動かない隠れ場所がない */
export function makeLayout(place: PlaceId, rnd: Rnd): Layout {
  if (SEAS.includes(place)) {
    const rocks = Array.from({ length: ROCK_COUNT }, () => placeSeaRock(rnd));
    return { rocks: [...rocks, ...gatePosts()], hides: [], gate: { ...GATE } };
  }
  const rocks = Array.from({ length: ROCK_COUNT }, () => placeRock(place, rnd));
  const hides: Hide[] = HIDE_SPOTS.map(([x, z]) => ({ x, z, r: HIDE_RADIUS }));
  const extra = place === 'river' ? logHits() : [];
  return { rocks: [...rocks, ...gatePosts(), ...extra], hides, gate: { ...GATE } };
}

/** 景色として描く石（門の柱と倒木を除く）。size は見た目の大きさ */
export function rocksToDraw({
  rocks,
}: Layout): { x: number; y: number; z: number; size: number }[] {
  return rocks.slice(0, ROCK_COUNT).map(([x, y, z, r]) => ({ x, y, z, size: r / ROCK_HIT }));
}
