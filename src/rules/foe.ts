import { distance, flatDistance, mouthOf, mySpeed, sizeOf } from './body';
import { WORLD, clamp, keepInside, moveForward, wrap } from './swim';
import type { Fish, Foe, GameEvent, Rnd, Rock, SceneState } from './types';

/** 敵の家。始めの芝居に出る 1 匹目は、芝居の終わりの所から始まる */
export const HOMES = [
  { x: 8, z: -10 },
  { x: -9, z: 9 },
  { x: 9, z: 11 },
] as const;

const NOTICE_DISTANCE = 7.5;
/** 正面からこの角度の内側だけが見える */
const NOTICE_ANGLE = 1.3;
const LOSE_DISTANCE = 10;
const LOST_MARK_SECONDS = 1.5;
const FLEE_DISTANCE = 6.5;
const FLEE_SPEED = 0.8;
const WALK_SPEED = 2;
const WARN_SPEED = 0.3;
const LOWEST = 1.1;

interface Plan {
  goal: { x: number; y: number; z: number };
  speed: number;
  turn: number;
}

export function newFoe(index: number): Foe {
  const home = HOMES[index % HOMES.length] ?? HOMES[0];
  return {
    x: home.x,
    y: 2,
    z: home.z,
    h: index * 2,
    p: 0,
    rate: 0,
    mode: 'walk',
    left: 1,
    lost: 0,
    gone: false,
    home: { ...home },
    to: null,
  };
}

/** あきらめて、しばらく気づかない状態に戻る */
export function calmDown(foe: Foe, rest: number): void {
  foe.mode = 'walk';
  foe.left = rest;
  foe.to = null;
}

function notices(foe: Foe, state: SceneState): boolean {
  const { me } = state;
  if (foe.left > 0 || state.safe > 0 || state.hidden) return false;
  const angle = wrap(Math.atan2(foe.z - me.z, me.x - foe.x) - foe.h);
  return distance(foe, me) < NOTICE_DISTANCE && Math.abs(angle) < NOTICE_ANGLE;
}

function givesUp(foe: Foe, state: SceneState): boolean {
  if (foe.mode !== 'chase' && foe.mode !== 'warn') return false;
  if (state.hidden || state.safe > 0) return true;
  if (distance(foe, state.me) > LOSE_DISTANCE) return true;
  return foe.mode === 'chase' && foe.left <= 0;
}

function changeMode(foe: Foe, state: SceneState): GameEvent[] {
  const { tuning } = state.config;
  if (state.config.kind === 'hunt') {
    foe.mode = distance(foe, state.me) < FLEE_DISTANCE ? 'flee' : 'walk';
    return [];
  }
  const events: GameEvent[] = [];
  if (foe.mode === 'walk' && notices(foe, state)) {
    foe.mode = 'warn';
    foe.left = tuning.warn;
    events.push('seen');
  } else if (foe.mode === 'warn' && foe.left <= 0) {
    foe.mode = 'chase';
    foe.left = tuning.chase;
  }
  if (givesUp(foe, state)) {
    if (state.hidden) {
      foe.lost = LOST_MARK_SECONDS;
      events.push('lost');
    }
    calmDown(foe, tuning.rest);
  }
  return events;
}

/** 自分と反対へ逃げる。岸が近いと内側へ曲がる */
function planFlee(foe: Foe, state: SceneState): Plan {
  const away = Math.atan2(foe.z - state.me.z, foe.x - state.me.x);
  const fromCenter = Math.hypot(foe.x, foe.z) || 1;
  const inward = clamp((fromCenter - 13) / 6, 0, 1) * 1.6;
  return {
    goal: {
      x: foe.x + (Math.cos(away) - (foe.x / fromCenter) * inward) * 5,
      y: 2,
      z: foe.z + (Math.sin(away) - (foe.z / fromCenter) * inward) * 5,
    },
    speed: mySpeed(state) * FLEE_SPEED,
    turn: 1.5,
  };
}

/** 自分の少し先をねらって追う */
function planChase(foe: Foe, state: SceneState): Plan {
  const { me, config } = state;
  const speed = mySpeed(state);
  const ahead = speed * Math.min(config.tuning.lead, distance(foe, me) / 6);
  return {
    goal: { x: me.x + Math.cos(me.h) * ahead, y: me.y, z: me.z - Math.sin(me.h) * ahead },
    speed: foe.mode === 'warn' ? WARN_SPEED : speed * config.tuning.speed,
    turn: 1.4,
  };
}

/** 行き先を決めながら、ゆっくり見回る。hide では池の全体、hunt では自分の家のまわり */
function planWalk(foe: Foe, state: SceneState, rnd: Rnd): Plan {
  if (!foe.to || flatDistance(foe.to, foe) < 2) {
    const wide = state.config.kind === 'hide';
    const center = wide ? { x: 0, z: 0 } : foe.home;
    const angle = rnd() * Math.PI * 2;
    const radius = wide ? 3 + rnd() * 11 : 2 + rnd() * 5;
    foe.to = {
      x: center.x + Math.cos(angle) * radius,
      y: 1.4 + rnd() * 1.4,
      z: center.z + Math.sin(angle) * radius,
    };
  }
  return { goal: foe.to, speed: WALK_SPEED, turn: 0.9 };
}

function planOf(foe: Foe, state: SceneState, rnd: Rnd): Plan {
  if (foe.mode === 'flee') return planFlee(foe, state);
  if (foe.mode === 'walk') return planWalk(foe, state, rnd);
  return planChase(foe, state);
}

/** 石から横へ押し出す */
function avoidRocks(foe: Fish, rocks: readonly Rock[]): void {
  for (const [x, y, z, r] of rocks) {
    const dx = foe.x - x;
    const dz = foe.z - z;
    const push = r + 0.8 - Math.hypot(dx, foe.y - y, dz);
    if (push <= 0) continue;
    const flat = Math.hypot(dx, dz) || 1;
    foe.x += (dx / flat) * push;
    foe.z += (dz / flat) * push;
  }
}

function follow(foe: Foe, { goal, speed, turn }: Plan, dt: number): void {
  const dx = goal.x - foe.x;
  const dz = goal.z - foe.z;
  const rate = clamp(wrap(Math.atan2(-dz, dx) - foe.h) * 2, -turn, turn);
  const slope = Math.atan2(goal.y - foe.y, Math.max(1, Math.hypot(dx, dz)));
  const ease = 1 - Math.exp(-dt * 4);
  foe.rate += (rate - foe.rate) * ease;
  foe.p += (clamp(slope, -0.45, 0.45) - foe.p) * ease * 0.7;
  foe.h = wrap(foe.h + foe.rate * dt);
  moveForward(foe, speed * dt, LOWEST, WORLD.high);
}

function bites(foe: Foe, state: SceneState): boolean {
  if (foe.mode !== 'chase' || state.safe > 0) return false;
  return distance(mouthOf(foe, 1.8), state.me, 1.2) < 0.55 + 0.3 * sizeOf(state);
}

/** 敵 1 匹を dt 秒ぶん動かす。かんだら 'bite' を返す（ハートを減らすのは呼ぶ側） */
export function moveFoe(foe: Foe, state: SceneState, dt: number, rnd: Rnd): GameEvent[] {
  foe.left -= dt;
  const events = changeMode(foe, state);
  foe.lost = Math.max(0, foe.lost - dt);
  follow(foe, planOf(foe, state, rnd), dt);
  avoidRocks(foe, state.layout.rocks);
  keepInside(foe, WORLD.radius - 4);
  if (bites(foe, state)) events.push('bite');
  return events;
}
