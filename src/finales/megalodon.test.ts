import { describe, expect, it } from 'vitest';
import { AWAKE_TIMES, EYE, diveAt, flashAt, megalodonAt, mouthAt, orcaAt } from './megalodon';

const DT = 1 / 60;
const { flash, end } = AWAKE_TIMES;
/** 変わってから 5 分間の、1 コマごとの時刻 */
const FRAMES = Array.from({ length: 300 / DT }, (_, i) => flash + i * DT);

describe('メガロドンになる場面の時間割', () => {
  it('4.6 秒に、サメもメガロドンも、あごの骨の真ん中（0, 3.6, 0）にいる', () => {
    expect(AWAKE_TIMES).toEqual({ flash: 4.6, end: 14 });
    for (const { x, y, z } of [diveAt(flash), megalodonAt(flash)]) {
      expect(x).toBeCloseTo(0);
      expect(y).toBeCloseTo(3.6);
      expect(z).toBeCloseTo(0);
    }
  });

  it('4.6 秒だけ真っ白になり、4 秒と 6 秒では白くない', () => {
    expect([4, flash, 6].map(flashAt)).toEqual([0, 1, 0]);
  });

  it('5 分間、メガロドンの 1/60 秒の動きが 0.25 を超えない', () => {
    const steps = FRAMES.map((t) => megalodonAt(t + DT).distanceTo(megalodonAt(t)));
    expect(Math.max(...steps)).toBeLessThanOrEqual(0.25);
    expect(megalodonAt(end).distanceTo(megalodonAt(end + 1))).toBeGreaterThan(1);
  });

  it('5 分間、カメラから 9〜34 の間を泳ぎ、水底より上にいる', () => {
    const away = FRAMES.map((t) => megalodonAt(t).distanceTo(EYE));
    expect(Math.min(...away)).toBeGreaterThanOrEqual(9);
    expect(Math.max(...away)).toBeLessThanOrEqual(34);
    expect(Math.min(...FRAMES.map((t) => megalodonAt(t).y))).toBeGreaterThanOrEqual(3.5);
  });

  it('口は、近づく 6.2〜7.2 秒に大きく開き、通り過ぎた後は閉じぎみ', () => {
    for (const t of [6.2, 6.7, 7.2]) expect(mouthAt(t)).toBeGreaterThanOrEqual(0.95);
    const later = FRAMES.filter((t) => t > 9).map(mouthAt);
    expect(Math.max(...later)).toBeLessThanOrEqual(0.2);
    expect(Math.min(...later)).toBeGreaterThanOrEqual(0);
  });
});

it('逃げるシャチは、現れてから 1 分間、後ろへ戻らない', () => {
  const step = 1 / 60;
  // メガロドンは同じ道の後ろから来る。道の先へ進む向きと、シャチの動く向きを比べる
  for (const no of [0, 1, 2]) {
    for (let t = 9; t < 69; t += step) {
      const go = orcaAt(t + step, no).sub(orcaAt(t, no));
      const way = megalodonAt(t + 3).sub(megalodonAt(t + 1.5));
      expect(go.dot(way)).toBeGreaterThan(0);
    }
  }
});
