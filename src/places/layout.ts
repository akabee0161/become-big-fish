import { flatDistance } from '../rules/body';
import { RESCUE_SECONDS, rescueAt } from '../rules/intro';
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

/** 深い海の水底の高さ。まわりは深みへ落ちていく */
export function deepGroundHeight(x: number, z: number): number {
  const dunes = 0.3 * Math.sin(x * 0.28 + z * 0.17) + 0.16 * Math.sin(z * 0.55 - x * 0.23);
  const outside = Math.max(0, Math.hypot(x, z) - 23);
  return dunes - 0.12 * outside ** 1.7;
}

/** 沈没船の海の、岩の門。1 つ目には、始めの芝居で子どもが逃げ込む */
export const ARCHES: readonly { x: number; z: number; turn: number }[] = [
  { x: -7.5, z: -7, turn: 1.1 },
  { x: -6, z: 6.5, turn: 0.4 },
  { x: 5.5, z: 8.5, turn: -0.5 },
  { x: 11.5, z: 11, turn: 0.2 },
];
/** 沈没船。bow・stern は、割れた前半分と後ろ半分の真ん中の、船の中での x。half は半分の長さの半分、wide は幅の半分 */
export const SHIP: {
  x: number;
  z: number;
  turn: number;
  bow: number;
  stern: number;
  half: number;
  wide: number;
} = { x: 7.5, z: -7.2, turn: 0.22, bow: 4.6, stern: -4.6, half: 3.3, wide: 2.35 };
/**
 * 船の横腹の当たり。真ん中を魚のいちばん低い位置（WORLD.low）より下に置き、半径をふちの近くまでとる。
 * まっすぐ当たった魚は、丸みに沿って上がり、ふちを越えていく（平らな壁だと、押し付いたまま動けなくなる）。
 * out は、中を広く残すために外へずらす長さ
 */
const SHIP_SIDE = { y: 0.7, r: 0.9, out: 0.2 } as const;
/** 船の横腹に並べる当たりの、船の真ん中からの距離。間を詰めて、くぼみをなくす。真ん中は割れ目なので空ける */
const SHIP_SIDES = [2.8, 3.5, 4.2, 4.9, 5.6, 6.3, 7] as const;

/** へさき側の横腹までの幅。out は、割れ目（0）から先（1）への割合。先は細く、とがる */
export const bowWidth = (out: number): number =>
  SHIP.wide * Math.sqrt(Math.max(0.02, 1 - out ** 3));
/** 後ろ側の横腹までの幅 */
export const sternWidth = (out: number): number => SHIP.wide * (1 - 0.18 * out ** 2);

/** ふちの持ち上がり。どちらの半分も、先ほど高い */
export const bowLift = (out: number): number => 0.9 * out ** 2;
export const sternLift = (out: number): number => 0.5 * out ** 2;

/** 船の中での位置 → 海での位置 */
export function shipToWorld(x: number, z: number): { x: number; z: number } {
  const [c, s] = [Math.cos(SHIP.turn), Math.sin(SHIP.turn)];
  return { x: SHIP.x + x * c + z * s, z: SHIP.z - x * s + z * c };
}

/** 岩の門と、沈没船の前後の中 */
function wreckHides(): Hide[] {
  return [
    ...ARCHES.map(({ x, z }) => ({ x, z, r: HIDE_RADIUS })),
    ...[SHIP.bow, SHIP.stern].map((x) => ({ ...shipToWorld(x, 0), r: 2.2 })),
  ];
}

/** 岩の門の柱と、船の横腹。船の中へは、割れ目と上から入る */
function wreckHits(): Rock[] {
  const pillars = ARCHES.flatMap(({ x, z, turn }) =>
    [2.3, -2.3].map(
      (side) => [x + Math.sin(turn) * side, 1, z + Math.cos(turn) * side, 0.85] as const,
    ),
  );
  const planks = SHIP_SIDES.flatMap((along) => {
    const out = (along - SHIP.bow + SHIP.half) / (SHIP.half * 2);
    // ふちが高い所ほど玉を大きくし、その半分だけ外へずらす。真ん中を上げると、下へもぐり込めてしまう
    const half = (sign: number, width: number, lift: number) =>
      [1, -1].map((side) => {
        const { x, z } = shipToWorld(sign * along, side * (width + SHIP_SIDE.out + lift / 2));
        return [x, SHIP_SIDE.y, z, SHIP_SIDE.r + lift] as const;
      });
    return [...half(1, bowWidth(out), bowLift(out)), ...half(-1, sternWidth(out), sternLift(out))];
  });
  return [...pillars, ...planks];
}

/** 始めの芝居で、子どもと敵が通る所 */
function rescuePath(hides: Hide[]): { x: number; z: number }[] {
  const [hide] = hides;
  if (!hide) return [];
  const STEP = 0.1;
  return Array.from({ length: Math.ceil(RESCUE_SECONDS / STEP) + 1 }, (_, i) => {
    const { prey, hunter } = rescueAt(i * STEP, hide);
    return [prey, hunter];
  }).flat();
}

function placeDeepRock(rnd: Rnd, hides: Hide[], path: { x: number; z: number }[]): Rock {
  for (;;) {
    const angle = rnd() * Math.PI * 2;
    const distance = 7 + rnd() * 16;
    const size = 0.35 + rnd() ** 2 * 1.5;
    const spot = { x: Math.cos(angle) * distance, z: Math.sin(angle) * distance };
    const { x, z } = spot;
    if (nearGate(x, z) || (x > 0 && Math.abs(z) < 2.6 + size)) continue;
    if (hides.some((hide) => flatDistance(hide, spot) < hide.r + 1.6 + size)) continue;
    if (path.some((step) => flatDistance(step, spot) < size + 1)) continue;
    return [x, deepGroundHeight(x, z) + size * 0.2, z, size * ROCK_HIT];
  }
}

function makeDeepLayout(place: PlaceId, rnd: Rnd): Layout {
  const isWreck = place === 'wreck';
  const hides = isWreck ? wreckHides() : [];
  const path = rescuePath(hides);
  const rocks = Array.from({ length: ROCK_COUNT }, () => placeDeepRock(rnd, hides, path));
  const extra = isWreck ? wreckHits() : [];
  return { rocks: [...rocks, ...gatePosts(), ...extra], hides, gate: { ...GATE } };
}

const SEAS: readonly PlaceId[] = ['morning-sea', 'day-sea', 'evening-sea'];
const DEEPS: readonly PlaceId[] = ['valley', 'wreck', 'abyss'];

/** 場所の石・隠れ場所・門を決める。門はどの場所も同じ。沖・谷・深海には、動かない隠れ場所がない */
export function makeLayout(place: PlaceId, rnd: Rnd): Layout {
  if (DEEPS.includes(place)) return makeDeepLayout(place, rnd);
  if (SEAS.includes(place)) {
    const rocks = Array.from({ length: ROCK_COUNT }, () => placeSeaRock(rnd));
    return { rocks: [...rocks, ...gatePosts()], hides: [], gate: { ...GATE } };
  }
  const rocks = Array.from({ length: ROCK_COUNT }, () => placeRock(place, rnd));
  const hides: Hide[] = HIDE_SPOTS.map(([x, z]) => ({ x, z, r: HIDE_RADIUS }));
  const extra = place === 'river' ? logHits() : [];
  return { rocks: [...rocks, ...gatePosts(), ...extra], hides, gate: { ...GATE } };
}

/** 景色として描く石（門の柱・倒木・岩の門・船を除く）。size は見た目の大きさ */
export function rocksToDraw({
  rocks,
}: Layout): { x: number; y: number; z: number; size: number }[] {
  return rocks.slice(0, ROCK_COUNT).map(([x, y, z, r]) => ({ x, y, z, size: r / ROCK_HIT }));
}
