// 沖の海と、小魚の群れ
import * as THREE from 'three';
import { softDot } from '../../src/graphics/soft-dot';
import { makeFloor, makeMotes, makeRocks, makeSun, makeSurface } from '../../src/places/common';
import type { Hide, Layout, Rnd } from '../../src/rules/types';

const LOOKS = {
  morning: { water: '#2f9cc9', surface: ['#c4f4ff', '#3aa6d2'], a: '#cbb98a', b: '#8fae9a', light: '#d9fbff', ray: '#eaffff', rocks: ['#7f8f8c', '#6c807f', '#94998a'] },
  day: { water: '#17618f', surface: ['#8fd4f2', '#1f6f9e'], a: '#7e9a90', b: '#4a7a88', light: '#a9e6ff', ray: '#bfeaff', rocks: ['#51707a', '#456069', '#64808a'] },
  evening: { water: '#6b4b78', surface: ['#ffd08a', '#e0705a'], a: '#a9806a', b: '#6f5670', light: '#ffc890', ray: '#ffb46a', rocks: ['#6e5664', '#5a4a5c', '#806270'] },
} as const;
export type SeaLook = keyof typeof LOOKS;

/** 沖の丘。まわりは深い海へ落ちていく */
export function seaGround(x: number, z: number): number {
  const dunes = 0.28 * Math.sin(x * 0.32 + z * 0.12) + 0.14 * Math.sin(z * 0.6 - x * 0.2);
  const edge = Math.max(0, Math.hypot(x, z) - 23);
  return dunes - 0.12 * edge ** 1.7;
}

export function seaLayout(rnd: Rnd): Layout {
  const rocks: [number, number, number, number][] = [];
  while (rocks.length < 34) {
    const angle = rnd() * Math.PI * 2;
    const far = 8 + rnd() * 15;
    const size = 0.3 + rnd() ** 2 * 1.2;
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    if (Math.hypot(x - 16, z) < 6 || (x > 0 && Math.abs(z) < 2.5)) continue;
    rocks.push([x, seaGround(x, z) + size * 0.2, z, size]);
  }
  for (const s of [1, -1]) rocks.push([16, 0.8, s * 3.3, 0.5]);
  return { rocks, hides: [], gate: { x: 16, z: 0 } };
}

export function makeSea(look: SeaLook, layout: Layout, rnd: Rnd) {
  const c = LOOKS[look];
  const root = new THREE.Group();
  const floor = makeFloor(seaGround, { a: c.a, b: c.b, light: c.light }, rnd);
  const surface = makeSurface(c.surface[0], c.surface[1]);
  const motes = makeMotes(rnd, { color: c.light, size: 0.04 });
  const sun = makeSun();
  const material = new THREE.MeshBasicMaterial({
    map: softDot(),
    color: c.ray,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  });
  const rays = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.6, 13).rotateZ(0.25), material, 14);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < 14; i++) {
    const [angle, far] = [rnd() * 6.28, 6 + rnd() * 15];
    matrix.makeRotationY(rnd() * 3).setPosition(Math.cos(angle) * far, 3.6, Math.sin(angle) * far);
    rays.setMatrixAt(i, matrix);
  }
  root.add(floor.mesh, surface.mesh, motes.mesh, makeRocks(layout, c.rocks, rnd), rays, ...sun.lights);
  return {
    root,
    water: new THREE.Color(c.water),
    update(time: number, center: { x: number; z: number }) {
      floor.update(time);
      surface.update(time * 1.6);
      motes.update(time, center);
      material.opacity = 0.15 + 0.05 * Math.sin(time * 0.7);
      sun.update(center);
    },
  };
}

/** 小魚 1 匹。鼻先が +x */
function sardine() {
  const g = new THREE.BufferGeometry();
  const p = [[0.2, 0, 0], [0, 0.055, 0], [0, 0, 0.03], [0, -0.055, 0], [0, 0, -0.03], [-0.15, 0, 0], [-0.24, 0.07, 0], [-0.24, -0.07, 0]];
  const [back, belly] = [new THREE.Color('#2f6b8f'), new THREE.Color('#f4fbff')];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(p.flatMap((_, i) => (i === 1 ? back : belly).toArray()), 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1, 5, 2, 1, 5, 3, 2, 5, 4, 3, 5, 1, 4, 5, 6, 7]);
  g.computeVertexNormals();
  return g;
}

const PER_BALL = 280;
/** 泳ぎ回る小魚の群れ。群れの中が隠れ場所になる */
export function makeShoals(count: number, rnd: Rnd) {
  const hides: Hide[] = Array.from({ length: count }, () => ({ x: 0, z: 0, r: 2.1 }));
  const mesh = new THREE.InstancedMesh(
    sardine(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, side: THREE.DoubleSide, emissive: '#5f8aa0', emissiveIntensity: 0.35 }),
    count * PER_BALL,
  );
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const seeds = Array.from({ length: count * PER_BALL }, () => ({
    angle: rnd() * 6.283,
    lift: (rnd() * 2 - 1) * 0.95,
    far: 0.55 + 0.45 * Math.sqrt(rnd()),
    speed: 1 + rnd() * 0.5,
    size: 1 + rnd() * 0.5,
  }));
  const [matrix, turn, at, scale] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
  const up = new THREE.Vector3(0, 1, 0);
  return {
    mesh,
    hides,
    update(time: number, me: { x: number; y: number; z: number }) {
      hides.forEach((hide, i) => {
        const a = time * 0.085 * (i % 2 ? -1 : 1) + (i * 6.283) / count + 0.7;
        const r = 9.5 + 3 * Math.sin(time * 0.11 + i * 2);
        hide.x = Math.cos(a) * r - 1.5;
        hide.z = Math.sin(a) * r;
        for (let k = 0; k < PER_BALL; k++) {
          const s = seeds[i * PER_BALL + k] as (typeof seeds)[number];
          const angle = s.angle + time * s.speed;
          const ring = Math.sqrt(1 - s.lift * s.lift) * s.far * 2.2;
          at.set(hide.x + Math.cos(angle) * ring, 2.1 + s.lift * 1.7 * s.far + 0.1 * Math.sin(angle * 3), hide.z + Math.sin(angle) * ring);
          // 自分が入ると、よけて道を空ける
          const [dx, dy, dz] = [at.x - me.x, at.y - me.y, at.z - me.z];
          const d = Math.hypot(dx, dy, dz) || 1;
          if (d < 1.1) at.addScaledVector(scale.set(dx / d, dy / d, dz / d), 1.1 - d);
          turn.setFromAxisAngle(up, -angle - Math.PI / 2);
          matrix.compose(at, turn, scale.setScalar(s.size));
          mesh.setMatrixAt(i * PER_BALL + k, matrix);
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
