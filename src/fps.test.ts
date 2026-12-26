import { describe, expect, it } from 'vitest';
import { createFpsLog } from './fps';

/** fps コマ/秒で seconds 秒描いたことにして、終わりの時刻を返す */
function draw(
  log: ReturnType<typeof createFpsLog>,
  label: string,
  from: number,
  fps: number,
  seconds: number,
): number {
  const count = Math.round(fps * seconds);
  for (let i = 1; i <= count; i++) log.add(label, from + (i * 1000) / fps);
  return from + seconds * 1000;
}

describe('コマ/秒の記録', () => {
  it('場面ごとに、平均と、いちばん遅かった 1 秒を出す', () => {
    const log = createFpsLog();
    log.add('いけ', 0);
    let now = draw(log, 'いけ', 0, 60, 3);
    now = draw(log, 'いけ', now, 30, 3);
    draw(log, 'かわ', now, 50, 4);
    const [pond, river] = log.rows();
    expect(pond?.label).toBe('いけ');
    expect(pond?.average).toBeCloseTo(45, 0);
    expect(pond?.least).toBeCloseTo(30, 0);
    expect(river?.average).toBeCloseTo(50, 0);
    expect(river?.least).toBeCloseTo(50, 0);
  });

  it('場面が変わるまでの間は、次の場面の遅さに入れない', () => {
    const log = createFpsLog();
    log.add('いけ', 0);
    log.add('かわ', 1000);
    draw(log, 'かわ', 1000, 60, 2);
    const river = log.rows().find(({ label }) => label === 'かわ');
    expect(river?.average).toBeCloseTo(60, 0);
    expect(river?.least).toBeCloseTo(60, 0);
  });

  it('裏に回っていた間は、遅かったことにしない', () => {
    const log = createFpsLog();
    log.add('いけ', 0);
    const now = draw(log, 'いけ', 0, 60, 2);
    log.pause();
    log.add('いけ', now + 30_000);
    draw(log, 'いけ', now + 30_000, 60, 2);
    expect(log.rows()[0]?.average).toBeCloseTo(60, 0);
    expect(log.rows()[0]?.least).toBeCloseTo(60, 0);
  });
});
