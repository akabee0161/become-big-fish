import { seeded } from '../rules/rnd';
import { LOG, makeLayout, rocksToDraw } from './layout';

describe.each(['pond', 'river', 'basin'] as const)('%s', (place) => {
  const layouts = Array.from({ length: 20 }, (_, i) => makeLayout(place, seeded(i + 1)));

  it('門までの直線に石がない', () => {
    for (const { rocks } of layouts) {
      for (const [x, , z, r] of rocks) expect(x + r <= 0 || Math.abs(z) - r >= 2).toBe(true);
    }
  });

  it('石と隠れ場所が重ならない', () => {
    for (const { rocks, hides } of layouts) {
      for (const [x, , z, r] of rocks) {
        for (const hide of hides) {
          expect(Math.hypot(x - hide.x, z - hide.z)).toBeGreaterThanOrEqual(r + hide.r);
        }
      }
    }
  });

  it('隠れ場所が 9 か所ある', () => {
    for (const { hides } of layouts) expect(hides).toHaveLength(9);
  });
});

describe.each(['morning-sea', 'day-sea', 'evening-sea'] as const)('%s', (place) => {
  const layouts = Array.from({ length: 20 }, (_, i) => makeLayout(place, seeded(i + 1)));

  it('門までの直線に石がない', () => {
    for (const { rocks } of layouts) {
      for (const [x, , z, r] of rocks) expect(x + r <= 0 || Math.abs(z) - r >= 2).toBe(true);
    }
  });

  it('門のまわり 6 に、石の中心がない（門の柱を除く）', () => {
    for (const layout of layouts) {
      const stones = rocksToDraw(layout);
      expect(stones).toHaveLength(34);
      for (const { x, z } of stones) expect(Math.hypot(x - 16, z)).toBeGreaterThanOrEqual(6);
    }
  });

  it('沖には動かない隠れ場所がない', () => {
    for (const { hides } of layouts) expect(hides).toEqual([]);
  });
});

it('滝つぼの大きな石は、岸の近くだけにある', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { rocks } = makeLayout('basin', seeded(seed));
    const big = rocks.filter(([, , , r]) => r > 1.3);
    expect(big.length).toBeGreaterThan(3);
    for (const [x, , z] of big) expect(Math.hypot(x, z)).toBeGreaterThan(16);
  }
});

it('川の倒木は、当たりはあるが石としては描かない', () => {
  const layout = makeLayout('river', seeded(1));
  const middle = { x: (LOG.from.x + LOG.to.x) / 2, z: (LOG.from.z + LOG.to.z) / 2 };
  const near = ([x, , z]: readonly number[]) =>
    Math.hypot((x ?? 0) - middle.x, (z ?? 0) - middle.z) < 1;
  expect(layout.rocks.some(near)).toBe(true);
  expect(rocksToDraw(layout)).toHaveLength(rocksToDraw(makeLayout('pond', seeded(1))).length);
});
