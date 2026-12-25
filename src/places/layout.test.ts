import { seeded } from '../rules/rnd';
import { makeLayout } from './layout';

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
