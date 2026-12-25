import { describe, expect, it } from 'vitest';
import { FALLS_TIMES, flashAt, koiAt } from './koi-falls';

const { flash: FLASH, end: END } = FALLS_TIMES;

describe('滝のぼりの時間割', () => {
  it('コイは、跳ぶ・のぼる・頂上で飛び出すの境目で、場所が跳ばない', () => {
    const dt = 1 / 60;
    let most = 0;
    for (let t = dt; t <= FLASH; t += dt) {
      most = Math.max(most, koiAt(t).distanceTo(koiAt(t - dt)));
    }
    expect(most).toBeLessThan(0.2);
  });
  it('竜に変わる瞬間だけ真っ白になり、のぼる間と終わりは白くない', () => {
    expect(flashAt(4)).toBe(0);
    expect(flashAt(FLASH)).toBe(1);
    expect(flashAt(END)).toBe(0);
  });
});
