import { stepSeconds } from './clock';

it('ふつうのコマは、経った秒数をそのまま返す', () => {
  expect(stepSeconds(1016, 1000)).toBeCloseTo(0.016);
});

it('5 分空いても 0.05、時計が戻っても 0', () => {
  expect(stepSeconds(300_000, 0)).toBe(0.05);
  expect(stepSeconds(1000, 2000)).toBe(0);
});
