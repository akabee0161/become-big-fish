import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { makeDragon } from './dragon';

describe('竜の通り道', () => {
  it('10 分たっても、止まったり跳んだりせずに回り続ける', () => {
    const dragon = makeDragon(new THREE.Texture());
    const dt = 1 / 30;
    let before = dragon.headAt(0);
    let [least, most] = [Number.POSITIVE_INFINITY, 0];
    for (let t = dt; t < 600; t += dt) {
      const now = dragon.headAt(t);
      const moved = now.distanceTo(before);
      least = Math.min(least, moved);
      most = Math.max(most, moved);
      before = now;
    }
    expect(least).toBeGreaterThan(0.1);
    expect(most).toBeLessThan(0.36);
  });
});
