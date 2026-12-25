import type { Fish, Rock, Want } from './types';

/** 泳げる広さ。半径と、深さの下限・上限 */
export const WORLD = { radius: 26, low: 0.75, high: 4 } as const;

const TURN_RATE = 1.7;
const MAX_PITCH = 0.6;
/** 岸からこの距離に入ると、内側へ向きなおし始める */
const SHORE = 5;

export const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(high, value));

export function wrap(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export function startFish(): Fish {
  return { x: 0, y: 2, z: 0, h: 0, p: 0, rate: 0 };
}

/** 岸の近くでは、本人の操作より内側へ向きなおす方を強くする */
function steerFromShore(fish: Fish, rate: number): number {
  const distance = Math.hypot(fish.x, fish.z);
  const strength = clamp((distance - WORLD.radius + SHORE) / 4, 0, 1);
  if (strength === 0) return rate;
  const inward = wrap(Math.atan2(fish.z, -fish.x) - fish.h);
  if (Math.abs(inward) <= 1) return rate;
  return rate * (1 - strength) + Math.sign(inward) * 2.4 * strength;
}

function levelNearLimits(fish: Fish, pitch: number): number {
  if (fish.y > WORLD.high - 0.5) return Math.min(pitch, (WORLD.high - fish.y) * 0.8);
  if (fish.y < WORLD.low + 0.5) return Math.max(pitch, (WORLD.low - fish.y) * 0.8);
  return pitch;
}

function pushOutOfRocks(fish: Fish, rocks: readonly Rock[], body: number): void {
  for (const [x, y, z, r] of rocks) {
    const dx = fish.x - x;
    const dy = fish.y - y;
    const dz = fish.z - z;
    const distance = Math.hypot(dx, dy, dz) || 1;
    const push = r + body - distance;
    if (push <= 0) continue;
    fish.x += (dx / distance) * push;
    fish.y = clamp(fish.y + (dy / distance) * push, WORLD.low, WORLD.high);
    fish.z += (dz / distance) * push;
  }
}

/** 向いている方へ進める */
export function moveForward(
  fish: Fish,
  distance: number,
  low: number = WORLD.low,
  high: number = WORLD.high,
): void {
  fish.x += Math.cos(fish.h) * Math.cos(fish.p) * distance;
  fish.z -= Math.sin(fish.h) * Math.cos(fish.p) * distance;
  fish.y = clamp(fish.y + Math.sin(fish.p) * distance, low, high);
}

/** 中心から radius より外へ出ていたら、円の上へ戻す */
export function keepInside(fish: Fish, radius: number): void {
  const distance = Math.hypot(fish.x, fish.z);
  if (distance <= radius) return;
  fish.x *= radius / distance;
  fish.z *= radius / distance;
}

/** 1 匹を dt 秒ぶん泳がせる。want が null ならまっすぐ進む */
export function swim(
  fish: Fish,
  want: Want | null,
  rocks: readonly Rock[],
  dt: number,
  speed: number,
  body: number,
): void {
  const rate = steerFromShore(fish, want ? -TURN_RATE * want.turn : 0);
  const pitch = levelNearLimits(fish, want ? MAX_PITCH * want.rise : 0);
  const ease = 1 - Math.exp(-dt * 6);
  fish.rate += (rate - fish.rate) * ease;
  fish.p += (pitch - fish.p) * ease * 0.7;
  fish.h = wrap(fish.h + fish.rate * dt);
  moveForward(fish, speed * dt);
  pushOutOfRocks(fish, rocks, body);
  keepInside(fish, WORLD.radius);
}
