import { distance, flatDistance, mouthOf, mySpeed, sizeOf } from './body';
import { calmDown, moveFoe, newFoe } from './foe';
import { shoalsAt } from './shoal';
import { WORLD, startFish, swim } from './swim';
import type { Food, GameEvent, Layout, Rnd, SceneConfig, SceneState, Want } from './types';

export { sizeOf } from './body';

export const HEARTS = 3;
export const SAFE_SECONDS = 3;
/** 食べられたエサが、また出るまでの秒数 */
const FOOD_SECONDS = 5;
/** まっすぐ泳ぐだけで食べられる、最初のエサ */
const FIRST_FOOD = { x: 4, y: 2, z: 0 } as const;

const hidesAt = (config: SceneConfig, layout: Layout, time: number) => [
  ...layout.hides,
  ...shoalsAt(config.shoals, time),
];

export function newScene(config: SceneConfig, layout: Layout, rnd: Rnd): SceneState {
  const state: SceneState = {
    config,
    layout,
    hides: hidesAt(config, layout, 0),
    me: startFish(),
    food: [],
    foes: Array.from({ length: config.foes }, (_, i) => newFoe(i)),
    got: 0,
    hp: HEARTS,
    safe: 0,
    hidden: false,
    open: false,
    over: '',
    time: 0,
  };
  for (let i = 0; i < config.food; i++) {
    state.food.push(i === 0 ? { ...FIRST_FOOD, wait: 0 } : findFoodSpot(state, rnd));
  }
  return state;
}

/** エサを置く所を探す。自分・門・石の近くは避け、見つからなければ最後の候補にする */
function findFoodSpot({ me, layout, time }: SceneState, rnd: Rnd): Food {
  let spot: Food = { ...FIRST_FOOD, wait: 0 };
  for (let i = 0; i < 60; i++) {
    const angle = rnd() * Math.PI * 2;
    const far = 3.5 + Math.sqrt(rnd()) * 13;
    const y = WORLD.low + 0.3 + rnd() * 2;
    spot = { x: Math.cos(angle) * far, y, z: Math.sin(angle) * far, wait: 0 };
    const clearOfMe = flatDistance(spot, me) > (time > 0 ? 6 : 3);
    const clearOfGate = flatDistance(spot, layout.gate) > 3.5;
    const clearOfRocks = layout.rocks.every(
      ([x, ry, z, r]) => distance(spot, { x, y: ry, z }) > r + 0.5,
    );
    if (clearOfMe && clearOfGate && clearOfRocks) break;
  }
  return spot;
}

function inGate({ me, layout: { gate } }: SceneState): boolean {
  return Math.abs(me.x - gate.x) < 0.9 && Math.abs(me.z - gate.z) < 2.9;
}

function countEaten(state: SceneState, name: 'eat' | 'eatfoe'): GameEvent[] {
  state.got++;
  if (state.open || state.got < state.config.need) return [name];
  state.open = true;
  return [name, 'open'];
}

function eatFood(state: SceneState, dt: number, rnd: Rnd): GameEvent[] {
  const events: GameEvent[] = [];
  for (const food of state.food) {
    if (food.wait > 0) {
      food.wait -= dt;
      if (food.wait <= 0) Object.assign(food, findFoodSpot(state, rnd));
      continue;
    }
    const size = sizeOf(state);
    const mouth = mouthOf(state.me, size * 0.95);
    const near = distance(food, mouth, 0.55); // 高さのずれは甘く見る
    if (near < 1.15 + 0.5 * size) {
      const pull = Math.min(1, (dt * 8) / Math.max(0.2, near));
      food.x += (mouth.x - food.x) * pull;
      food.y += (mouth.y - food.y) * pull;
      food.z += (mouth.z - food.z) * pull;
    }
    if (distance(food, mouth) < 0.18 + 0.2 * size) {
      food.wait = FOOD_SECONDS;
      events.push(...countEaten(state, 'eat'));
    }
  }
  return events;
}

function meetFoes(state: SceneState, dt: number, rnd: Rnd): GameEvent[] {
  const events: GameEvent[] = [];
  for (const foe of state.foes) {
    if (foe.gone) continue;
    const size = sizeOf(state);
    const touching =
      distance(foe, state.me) < 1.1 + 0.35 * size &&
      distance(foe, mouthOf(state.me, size * 0.95)) < 1.5;
    if (state.config.kind === 'hunt' && touching) {
      foe.gone = true;
      events.push(...countEaten(state, 'eatfoe'));
      continue;
    }
    const happened = moveFoe(foe, state, dt, rnd);
    events.push(...happened);
    if (!happened.includes('bite')) continue;
    calmDown(foe, state.config.tuning.rest);
    state.hp--;
    state.safe = SAFE_SECONDS;
    if (state.hp > 0) continue;
    state.over = 'lose';
    events.push('lose');
    break;
  }
  return events;
}

/** 場面を dt 秒ぶん進め、起きたことを順に返す。終わった場面では何も起きない */
export function tick(state: SceneState, want: Want | null, dt: number, rnd: Rnd): GameEvent[] {
  if (state.over) return [];
  state.time += dt;
  state.safe = Math.max(0, state.safe - dt);
  state.hides = hidesAt(state.config, state.layout, state.time);
  const { me, layout, config } = state;
  swim(me, want, layout.rocks, dt, mySpeed(state), 0.45 * sizeOf(state));
  state.hidden = config.kind === 'hide' && state.hides.some((h) => flatDistance(me, h) < h.r);
  if (state.open && inGate(state)) {
    state.over = 'next';
    return ['next'];
  }
  return [...eatFood(state, dt, rnd), ...meetFoes(state, dt, rnd)];
}
