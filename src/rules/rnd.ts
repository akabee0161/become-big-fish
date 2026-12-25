import type { Rnd } from './types';

const MODULUS = 2147483647;

/** 種を固定した乱数。同じ種なら同じ並びになる */
export function seeded(seed: number): Rnd {
  let value = (Math.abs(Math.trunc(seed)) % (MODULUS - 1)) + 1;
  return () => {
    value = (value * 16807) % MODULUS;
    return value / MODULUS;
  };
}
