import { formatSeconds } from './time';

it('分と秒で、1:23 の形にする', () => {
  expect(formatSeconds(83.9)).toBe('1:23');
  expect(formatSeconds(5)).toBe('0:05');
  expect(formatSeconds(600)).toBe('10:00');
});
