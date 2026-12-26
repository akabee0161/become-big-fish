import { expect, it } from 'vitest';
import { debugRows } from './fps-panel';

it('画面ごとに、止まった時間の内訳とコマ/秒を 1 行にまとめる', () => {
  const stall = {
    label: 'コイ 2 芝居',
    ms: 480.4,
    parts: { shape: 120.2, picture: 60, shader: 299.6 },
  };
  const rows = debugRows(
    [stall],
    [
      { label: 'コイ 2 芝居', average: 59.6, least: 31 },
      { label: 'コイ 2', average: 60, least: 58 },
    ],
  );
  expect([...rows]).toEqual([
    ['コイ 2 芝居', '480ms（形 120・絵 60・シェーダー 300） 60/31'],
    ['コイ 2', '60/58'],
  ]);
});
