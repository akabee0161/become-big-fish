import { WORLD } from '../rules/swim';
import type { Hide, Layout, PlaceId, Rnd, Rock } from '../rules/types';

const GATE = { x: 16, z: 0 } as const;
/** 門の柱。中心から左右へこれだけ離れて立つ */
const GATE_HALF_WIDTH = 3.3;
const HIDE_RADIUS = 1.9;
const ROCK_COUNT = 34;
/** 見た目の大きさに対する、当たりの大きさ */
const ROCK_HIT = 0.95;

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

function blocksTheWay(x: number, z: number, size: number): boolean {
  const nearGate = Math.hypot(x - GATE.x, z - GATE.z) < 6;
  const onPath = x > 0 && Math.abs(z) < 2 + size;
  const inHide = HIDE_SPOTS.some(([u, w]) => Math.hypot(x - u, z - w) < 2.2 + size);
  return nearGate || onPath || inHide;
}

function placeRock(rnd: Rnd): Rock {
  const size = 0.35 + rnd() ** 2 * 1.3;
  for (;;) {
    const angle = rnd() * Math.PI * 2;
    const distance = 5 + rnd() * 19;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    if (blocksTheWay(x, z, size)) continue;
    return [x, groundHeight(x, z) + size * 0.25, z, size * ROCK_HIT];
  }
}

/** 門の柱も石として扱う。並びの最後の 2 つ */
function gatePosts(): Rock[] {
  return [1, -1].map((side) => [GATE.x, 0.8, GATE.z + side * GATE_HALF_WIDTH, 0.5] as const);
}

/** 場所の石・隠れ場所・門を決める。今はどの場所も同じ決め方 */
export function makeLayout(_place: PlaceId, rnd: Rnd): Layout {
  const rocks = Array.from({ length: ROCK_COUNT }, () => placeRock(rnd));
  const hides: Hide[] = HIDE_SPOTS.map(([x, z]) => ({ x, z, r: HIDE_RADIUS }));
  return { rocks: [...rocks, ...gatePosts()], hides, gate: { ...GATE } };
}

/** 景色として描く石（門の柱を除く）。size は見た目の大きさ */
export function rocksToDraw({
  rocks,
}: Layout): { x: number; y: number; z: number; size: number }[] {
  return rocks.slice(0, ROCK_COUNT).map(([x, y, z, r]) => ({ x, y, z, size: r / ROCK_HIT }));
}
