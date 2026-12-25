import * as THREE from 'three';
import type { Fish, Hide, Rnd } from '../rules/types';

const PER_SHOAL = 280;
/** 自分がこの距離より近づくと、よけて道を空ける */
const DODGE = 1.1;
/** 群れの真ん中の高さ、広がりの半径、上下の広がり */
const [MIDDLE, SPREAD, TALL] = [2.1, 2.2, 1.7];
const UP = new THREE.Vector3(0, 1, 0);

/** 小魚 1 匹の形。鼻先が +x。背だけ青い */
const SHAPE = {
  points: [
    [0.2, 0, 0],
    [0, 0.055, 0],
    [0, 0, 0.03],
    [0, -0.055, 0],
    [0, 0, -0.03],
    [-0.15, 0, 0],
    [-0.24, 0.07, 0],
    [-0.24, -0.07, 0],
  ],
  back: 1,
  faces: [
    [0, 1, 2],
    [0, 2, 3],
    [0, 3, 4],
    [0, 4, 1],
    [5, 2, 1],
    [5, 3, 2],
    [5, 4, 3],
    [5, 1, 4],
    [5, 6, 7],
  ],
} as const;

function sardineShape(): THREE.BufferGeometry {
  const [back, belly] = [new THREE.Color('#2f6b8f'), new THREE.Color('#f4fbff')];
  const colors = SHAPE.points.flatMap((_, i) => (i === SHAPE.back ? back : belly).toArray());
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(SHAPE.points.flat(), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(SHAPE.faces.flat());
  geometry.computeVertexNormals();
  return geometry;
}

/** 泳ぎ回る小魚の群れ。群れの真ん中は、規則の隠れ場所に合わせる */
export function makeShoals(count: number, rnd: Rnd) {
  const mesh = new THREE.InstancedMesh(
    sardineShape(),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.3,
      side: THREE.DoubleSide,
      emissive: '#5f8aa0',
      emissiveIntensity: 0.35,
    }),
    count * PER_SHOAL,
  );
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const sardines = Array.from({ length: count * PER_SHOAL }, () => {
    const lift = (rnd() * 2 - 1) * 0.95;
    const far = 0.55 + 0.45 * Math.sqrt(rnd());
    return {
      start: rnd() * Math.PI * 2,
      speed: 1 + rnd() * 0.5,
      size: 1 + rnd() * 0.5,
      ring: Math.sqrt(1 - lift * lift) * far * SPREAD,
      height: MIDDLE + lift * far * TALL,
    };
  });
  const [at, away, scale] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const turn = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  return {
    mesh,
    /** time は、小魚が群れの中を回る時刻 */
    update(time: number, hides: readonly Hide[], me: Fish): void {
      sardines.forEach(({ start, speed, size, ring, height }, i) => {
        const hide = hides[Math.floor(i / PER_SHOAL)];
        if (!hide) return;
        const angle = start + time * speed;
        const y = height + 0.1 * Math.sin(angle * 3);
        at.set(hide.x + Math.cos(angle) * ring, y, hide.z + Math.sin(angle) * ring);
        away.set(at.x - me.x, at.y - me.y, at.z - me.z);
        const distance = away.length() || 1;
        if (distance < DODGE) at.addScaledVector(away, (DODGE - distance) / distance);
        turn.setFromAxisAngle(UP, -angle - Math.PI / 2);
        mesh.setMatrixAt(i, matrix.compose(at, turn, scale.setScalar(size)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
