import * as THREE from 'three';
import type { Rnd } from '../rules/types';

export type Seed = [a: number, b: number, c: number, d: number];

interface PuffLook {
  count: number;
  size: number;
  opacity: number;
  color?: string;
}

/** しぶき・泡・光の粒。粒の場所は、粒ごとの種から place が決める */
export function makePuffs(look: PuffLook, map: THREE.Texture, rnd: Rnd) {
  const { count, size, opacity, color = '#fff' } = look;
  const seeds = Array.from({ length: count }, (): Seed => [rnd(), rnd(), rnd(), rnd()]);
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const material = new THREE.PointsMaterial({
    map,
    color,
    size,
    transparent: true,
    opacity,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', position),
    material,
  );
  mesh.frustumCulled = false;
  return {
    mesh,
    material,
    update(place: (seed: Seed) => readonly [number, number, number]) {
      seeds.forEach((seed, i) => position.setXYZ(i, ...place(seed)));
      position.needsUpdate = true;
    },
  };
}
