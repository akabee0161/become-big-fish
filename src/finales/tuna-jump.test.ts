import { describe, expect, it } from 'vitest';
import { JUMP_TIMES, LOOP_SECONDS, flashAt, tunaAt } from './tuna-jump';

const DT = 1 / 60;
const isAbove = (t: number) => tunaAt(t).y > 0;

describe('ジャンプの時間割', () => {
  it('3.6 秒で水の上に出て、7.4 秒で水に戻る', () => {
    expect(JUMP_TIMES).toEqual({ out: 3.6, flash: 4.9, land: 7.4, end: 13 });
    expect([3.5, 3.7, 7.3, 7.5].map(isAbove)).toEqual([false, true, true, false]);
  });

  it('60 秒間、水の上にいる間は、1/60 秒の動きが 0.5 を超えない', () => {
    let most = 0;
    for (let i = 1; i <= 60 / DT; i++) {
      const [before, now] = [(i - 1) * DT, i * DT];
      if (!isAbove(before) && !isAbove(now)) continue;
      most = Math.max(most, tunaAt(now).distanceTo(tunaAt(before)));
    }
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(0.5);
  });

  it('飛び出す 3.6 秒の前後で、場所が跳ばない', () => {
    const { out } = JUMP_TIMES;
    expect(tunaAt(out - 1e-6).distanceTo(tunaAt(out + 1e-6))).toBeLessThan(0.001);
  });

  it('4.9 秒だけ真っ白になり、3 秒と 13 秒では白くない', () => {
    expect(flashAt(JUMP_TIMES.flash)).toBe(1);
    expect(flashAt(JUMP_TIMES.out)).toBeLessThan(1);
    expect(flashAt(3)).toBe(0);
    expect(flashAt(JUMP_TIMES.end)).toBe(0);
  });

  it('終わりの後も、約 4.6 秒ごとに水の上へ跳ぶ', () => {
    expect(LOOP_SECONDS).toBe(4.6);
    const outs: number[] = [];
    for (let t = JUMP_TIMES.end; t < 60; t += DT) if (!isAbove(t) && isAbove(t + DT)) outs.push(t);
    expect(outs.length).toBeGreaterThanOrEqual(9);
    outs.slice(1).forEach((t, i) => {
      expect(Math.abs(t - (outs[i] ?? 0) - LOOP_SECONDS)).toBeLessThan(0.05);
    });
  });
});
