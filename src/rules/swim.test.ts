import { WORLD, startFish, swim, wrap } from './swim';
import type { Fish, Rock, Want } from './types';

const run = (fish: Fish, want: Want | null, sec: number, rocks: Rock[] = []) => {
  for (let i = 0; i < sec * 60; i++) swim(fish, want, rocks, 1 / 60, 3.1, 0.45);
  return fish;
};

it('何もしなければ +x へまっすぐ進む', () => {
  const f = run(startFish(), null, 1);
  expect(f.x).toBeCloseTo(3.1, 1);
  expect(f.z).toBeCloseTo(0, 5);
});

it('右へ曲がると h が減る', () => {
  expect(run(startFish(), { turn: 1, rise: 0 }, 0.5).h).toBeLessThan(-0.3);
});

it('上へ向けると上がり、深さの上限を超えない', () => {
  const f = run(startFish(), { turn: 0, rise: 1 }, 5);
  expect(f.y).toBeGreaterThan(3);
  expect(f.y).toBeLessThanOrEqual(WORLD.high);
});

it('下へ向けると下がり、深さの下限を下回らない', () => {
  const f = run(startFish(), { turn: 0, rise: -1 }, 5);
  expect(f.y).toBeLessThan(1.3);
  expect(f.y).toBeGreaterThanOrEqual(WORLD.low);
});

it('まっすぐ進み続けても岸の外へ出ない', () => {
  const f = startFish();
  for (let i = 0; i < 30; i++) {
    run(f, null, 1);
    expect(Math.hypot(f.x, f.z)).toBeLessThanOrEqual(WORLD.radius + 1e-9);
  }
});

it('石にめり込まない', () => {
  const f = run(startFish(), null, 3, [[4, 2, 0, 1]]);
  expect(Math.hypot(f.x - 4, f.y - 2, f.z)).toBeGreaterThanOrEqual(1.44);
});

it('wrap は角度を -π..π にそろえる', () => {
  expect(wrap(Math.PI * 2 + 0.5)).toBeCloseTo(0.5);
  expect(wrap(-Math.PI * 2 - 0.5)).toBeCloseTo(-0.5);
});
