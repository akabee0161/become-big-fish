import type { Fish, SceneState } from './types';

interface Point {
  x: number;
  y: number;
  z: number;
}

/** 自分の体の大きさ。食べた数に応じて from から to まで大きくなる */
export function sizeOf({ config, got }: SceneState): number {
  return config.from + (config.to - config.from) * Math.min(1, got / config.need);
}

export function mySpeed(state: SceneState): number {
  return 2.7 + 0.75 * sizeOf(state);
}

export function flatDistance(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** 2 点の距離。depth を小さくすると、高さのずれを甘く見る */
export function distance(a: Point, b: Point, depth = 1): number {
  return Math.hypot(a.x - b.x, (a.y - b.y) * depth, a.z - b.z);
}

/** 体の中心から length だけ前の、口の位置 */
export function mouthOf(fish: Fish, length: number): Point {
  return {
    x: fish.x + Math.cos(fish.h) * Math.cos(fish.p) * length,
    y: fish.y + Math.sin(fish.p) * length,
    z: fish.z - Math.sin(fish.h) * Math.cos(fish.p) * length,
  };
}
