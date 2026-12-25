import type { Hide } from './types';

const RADIUS = 2.1;
/** 回る円の中心を門から離すための、x のずれ */
const CENTER_X = -1.5;

/**
 * 泳ぎ回る小魚の群れの、time 秒目の位置。群れの中が隠れ場所になる。
 * となりどうしは反対に回り、円の大きさもゆっくり変わる
 */
export function shoalsAt(count: number, time: number): Hide[] {
  return Array.from({ length: count }, (_, i) => {
    const direction = i % 2 === 0 ? 1 : -1;
    const angle = 0.7 + (i / count) * Math.PI * 2 + time * 0.065 * direction;
    const far = 9.5 + 3 * Math.sin(time * 0.085 + i * 2);
    return { x: Math.cos(angle) * far + CENTER_X, z: Math.sin(angle) * far, r: RADIUS };
  });
}
