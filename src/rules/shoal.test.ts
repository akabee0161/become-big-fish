import { flatDistance } from './body';
import { shoalsAt } from './shoal';

const DT = 1 / 60;
const SECONDS = 600;
const COUNT = 4;

it('群れの位置は時刻だけで決まり、半径は 2.1', () => {
  const shoals = shoalsAt(COUNT, 30);
  expect(shoalsAt(COUNT, 30)).toEqual(shoals);
  expect(shoals).toHaveLength(COUNT);
  for (const { r } of shoals) expect(r).toBe(2.1);
  expect(shoalsAt(0, 30)).toEqual([]);
});

it('600 秒の間、群れは門から 4 以上、始めの自分から 2.1 以上離れている', () => {
  let nearGate = Number.POSITIVE_INFINITY;
  let nearStart = Number.POSITIVE_INFINITY;
  for (let i = 0; i <= SECONDS / DT; i++) {
    for (const shoal of shoalsAt(COUNT, i * DT)) {
      nearGate = Math.min(nearGate, flatDistance(shoal, { x: 16, z: 0 }));
      nearStart = Math.min(nearStart, flatDistance(shoal, { x: 0, z: 0 }));
    }
  }
  expect(nearGate).toBeGreaterThanOrEqual(4);
  expect(nearStart).toBeGreaterThanOrEqual(2.1);
});

it('群れは、どの 1/60 秒でも 0.05 より大きく動かない', () => {
  let most = 0;
  let before = shoalsAt(COUNT, 0);
  for (let i = 1; i <= SECONDS / DT; i++) {
    const now = shoalsAt(COUNT, i * DT);
    now.forEach((shoal, k) => {
      most = Math.max(most, flatDistance(shoal, before[k] ?? shoal));
    });
    before = now;
  }
  expect(most).toBeGreaterThan(0);
  expect(most).toBeLessThanOrEqual(0.05);
});
