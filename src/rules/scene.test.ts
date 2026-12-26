import { makeLayout } from '../places/layout';
import { KOI } from '../stages/koi';
import { seeded } from './rnd';
import { HEARTS, SAFE_SECONDS, newScene, sizeOf, tick } from './scene';
import { shoalsAt } from './shoal';
import type { Foe, GameEvent, Layout, SceneState, Want } from './types';

const DT = 1 / 60;
const EMPTY: Layout = { rocks: [], hides: [], gate: { x: 16, z: 0 } };
const [EAT, HIDE, HUNT] = KOI.scenes;

function make(config = EAT, layout = EMPTY, seed = 1) {
  const rnd = seeded(seed);
  const state = newScene(config, layout, rnd);
  const run = (seconds: number, want: Want | null = null): GameEvent[] => {
    const events: GameEvent[] = [];
    for (let i = 0; i < Math.round(seconds / DT); i++) events.push(...tick(state, want, DT, rnd));
    return events;
  };
  return { state, run };
}

/** 自分の口の先に、残りの数だけエサを置いて食べさせる */
function feedUntilOpen(state: SceneState, run: (seconds: number) => GameEvent[]): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < 200 && !state.open; i++) {
    const [food] = state.food;
    if (!food) throw new Error('エサがない');
    Object.assign(food, mouth(state), { wait: 0 });
    events.push(...run(DT));
  }
  return events;
}

function mouth({ me, ...state }: SceneState) {
  const reach = sizeOf({ me, ...state }) * 0.95;
  return { x: me.x + Math.cos(me.h) * reach, y: me.y, z: me.z - Math.sin(me.h) * reach };
}

function foeAt(state: SceneState, index: number): Foe {
  const foe = state.foes[index];
  if (!foe) throw new Error('敵がいない');
  return foe;
}

/** 1 匹目を、次の tick でかむ所に置く。ほかの敵は消す */
function aboutToBite(state: SceneState) {
  state.foes.forEach((foe, i) => {
    foe.gone = i > 0;
  });
  const { me } = state;
  return Object.assign(foeAt(state, 0), {
    x: me.x - 1.7,
    y: me.y,
    z: me.z,
    h: 0,
    p: 0,
    rate: 0,
    mode: 'chase',
    left: 3,
  });
}

it('最初のエサは正面にあり、何もしなくても 2 秒以内に食べる', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const { state, run } = make(EAT, EMPTY, seed);
    expect(state.food[0]).toMatchObject({ x: 4, y: 2, z: 0 });
    expect(run(2)).toContain('eat');
  }
});

it('決まった数を食べると門が 1 回だけ開き、体が to の大きさになる', () => {
  const { state, run } = make();
  expect(sizeOf(state)).toBe(EAT.from);
  const events = feedUntilOpen(state, run);
  expect(state.got).toBe(EAT.need);
  expect(state.open).toBe(true);
  expect(events.filter((e) => e === 'open')).toHaveLength(1);
  expect(sizeOf(state)).toBeCloseTo(EAT.to);
  Object.assign(state.food[0] ?? {}, mouth(state), { wait: 0 });
  const more = run(DT);
  expect(more).toContain('eat');
  expect(more).not.toContain('open');
});

it('門が開く前にくぐっても進まない', () => {
  const { state, run } = make();
  state.food = [];
  Object.assign(state.me, { x: 14, z: 0, h: 0 });
  expect(run(1.2)).not.toContain('next');
  expect(state.me.x).toBeGreaterThan(17);
  expect(state.over).toBe('');
});

it('開いてから門をくぐると next', () => {
  const { state, run } = make();
  state.food = [];
  state.open = true;
  Object.assign(state.me, { x: 14, z: 0, h: 0 });
  expect(run(1.2)).toEqual(['next']);
  expect(state.over).toBe('next');
});

it('敵は、正面の近くに自分がいると、気づいてから追う', () => {
  const { state, run } = make(HIDE);
  state.food = [];
  state.foes.splice(1);
  const foe = Object.assign(foeAt(state, 0), { x: 6, y: 2, z: 0, h: Math.PI, left: 0 });
  expect(run(DT)).toEqual(['seen']);
  expect(foe.mode).toBe('warn');
  run(HIDE.tuning.warn + DT * 2);
  expect(foe.mode).toBe('chase');
});

it('隠れ場所の中では追われず、追っていた敵は見失う', () => {
  const { state, run } = make(HIDE, { ...EMPTY, hides: [{ x: 0, z: 0, r: 3 }] });
  state.food = [];
  state.foes.splice(1);
  const foe = Object.assign(foeAt(state, 0), { x: -5, y: 2, z: 0, h: 0, mode: 'chase', left: 4 });
  expect(run(DT)).toEqual(['lost']);
  expect(state.hidden).toBe(true);
  expect(foe.mode).toBe('walk');
  expect(foe.lost).toBeGreaterThan(1);
  foe.left = 0;
  expect(run(0.3)).toEqual([]);
  expect(foe.mode).toBe('walk');
});

it('かまれるとハートが 1 減り、3 秒間はかまれない。大きさは変わらない', () => {
  const { state, run } = make(HIDE);
  state.food = [];
  state.got = 4;
  const size = sizeOf(state);
  aboutToBite(state);
  expect(run(DT)).toEqual(['bite']);
  expect(state.hp).toBe(HEARTS - 1);
  expect(sizeOf(state)).toBe(size);
  for (let i = 0; i < Math.floor(SAFE_SECONDS / DT) - 2; i++) {
    aboutToBite(state);
    expect(run(DT)).toEqual([]);
  }
  run(DT * 4);
  aboutToBite(state);
  expect(run(DT)).toEqual(['bite']);
  expect(state.hp).toBe(HEARTS - 2);
});

it('ハートが 0 になると lose。以後の tick は何も起こさない', () => {
  const { state, run } = make(HIDE);
  state.food = [];
  state.hp = 1;
  aboutToBite(state);
  expect(run(DT)).toEqual(['bite', 'lose']);
  expect(state.over).toBe('lose');
  const before = structuredClone(state);
  expect(run(1)).toEqual([]);
  expect(state).toEqual(before);
});

it('門が開いたのと同じ tick でハートが 0 になったら、over は lose', () => {
  const { state, run } = make(HIDE);
  Object.assign(state.me, { x: 16, z: 0 });
  state.food.splice(1);
  Object.assign(state.food[0] ?? {}, mouth(state));
  state.got = HIDE.need - 1;
  state.hp = 1;
  aboutToBite(state);
  expect(run(DT)).toEqual(['eat', 'open', 'bite', 'lose']);
  expect(state.over).toBe('lose');
  expect(run(1)).toEqual([]);
  expect(state.over).toBe('lose');
});

it('hunt では近づくと敵が flee になり、食べると gone と eatfoe', () => {
  const { state, run } = make(HUNT);
  state.foes.splice(1);
  const foe = Object.assign(foeAt(state, 0), { x: 5, y: 2, z: 0, h: 0 });
  run(DT);
  expect(foe.mode).toBe('flee');
  Object.assign(foe, mouth(state));
  expect(run(DT)).toEqual(['eatfoe']);
  expect(foe.gone).toBe(true);
  expect(state.got).toBe(1);
  expect(state.hp).toBe(HEARTS);
});

it('同じ種なら、100 秒進めても同じ結果になる', () => {
  const play = (seed: number) => {
    const { state, run } = make(HIDE, EMPTY, seed);
    for (let i = 0; i < 100; i++) run(1, { turn: Math.sin(i), rise: Math.cos(i * 0.7) });
    return state;
  };
  expect(play(5)).toEqual(play(5));
  expect(play(5)).not.toEqual(play(6));
});

describe('泳ぎ回る群れ', () => {
  const SHOALS = { ...HIDE, shoals: 4 };

  it('新しく始めた場面の群れは、いつも同じ所から始まる', () => {
    expect(make(SHOALS).state.hides).toEqual(shoalsAt(4, 0));
  });

  it('群れの中では見失われる。群れが離れると、隠れていない扱いに戻る', () => {
    const { state, run } = make(SHOALS);
    state.food = [];
    state.foes = [];
    const spot = { ...(state.hides[0] ?? { x: 0, z: 0 }) };
    const stay = () => Object.assign(state.me, { x: spot.x, z: spot.z });
    stay();
    run(DT);
    expect(state.hidden).toBe(true);
    for (let i = 0; i < 60 * 20 && state.hidden; i++) {
      stay();
      run(DT);
    }
    expect(state.hidden).toBe(false);
  });

  it('コイの隠れ場所は、時間がたっても動かない', () => {
    const layout = makeLayout('river', seeded(1));
    const { state, run } = make(HIDE, layout);
    expect(state.hides).toEqual(layout.hides);
    run(3);
    expect(state.hides).toEqual(layout.hides);
  });
});
