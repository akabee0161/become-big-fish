import { KNOCK_SECONDS, knockAt } from './foes';

const times = Array.from({ length: 241 }, (_, i) => i / 120);

it('体当たりされたサメは、離れ続け、戻ってこない', () => {
  const pushes = times.map((t) => knockAt(t).push);
  expect(pushes[0]).toBe(0);
  pushes.slice(1).forEach((push, i) => expect(push).toBeGreaterThan(pushes[i] ?? 0));
});

it('始めは濃く、2 秒でちょうど消え、その後も 0 のまま', () => {
  expect(KNOCK_SECONDS).toBe(2);
  expect(knockAt(0).opacity).toBe(1);
  expect(knockAt(0.5).opacity).toBe(1);
  expect(knockAt(1.9).opacity).toBeGreaterThan(0);
  expect(knockAt(2).opacity).toBe(0);
  expect(knockAt(10).opacity).toBe(0);
});
