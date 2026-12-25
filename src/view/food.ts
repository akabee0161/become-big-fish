import * as THREE from 'three';
import type { Food } from '../rules/types';

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** 水の中のエサ */
export function makeFoodView(count: number) {
  const mesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.17, 12, 8),
    new THREE.MeshStandardMaterial({
      color: '#ffb43c',
      emissive: '#d0640f',
      emissiveIntensity: 0.6,
      roughness: 0.5,
    }),
    count,
  );
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  return {
    mesh,
    update(food: Food[]) {
      food.forEach(({ x, y, z, wait }, i) => {
        mesh.setMatrixAt(i, wait > 0 ? HIDDEN : matrix.makeTranslation(x, y, z));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** 高さの目印。物から水底までの縦の線 */
export function makeDepthLines(most: number, groundAt: (x: number, z: number) => number) {
  const position = new THREE.BufferAttribute(new Float32Array(most * 6), 3);
  const geometry = new THREE.BufferGeometry().setAttribute('position', position);
  const mesh = new THREE.LineSegments(
    geometry,
    new THREE.LineBasicMaterial({ color: '#fff6cf', transparent: true, opacity: 0.55 }),
  );
  mesh.frustumCulled = false;
  return {
    mesh,
    update(points: { x: number; y: number; z: number }[]) {
      points.slice(0, most).forEach(({ x, y, z }, i) => {
        position.setXYZ(i * 2, x, y, z);
        position.setXYZ(i * 2 + 1, x, groundAt(x, z), z);
      });
      geometry.setDrawRange(0, Math.min(most, points.length) * 2);
      position.needsUpdate = true;
    },
  };
}

/** 食べたときに広がる輪 */
export function makeEatRing() {
  const material = new THREE.MeshBasicMaterial({ color: '#fff0b8', transparent: true });
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 8, 28), material);
  mesh.visible = false;
  let left = 0;
  return {
    mesh,
    /** 1（食べた瞬間）から 0 まで。体もこの分だけふくらませる */
    strength: () => left,
    start(at: { x: number; y: number; z: number }) {
      left = 1;
      mesh.position.set(at.x, at.y, at.z);
    },
    update(size: number, camera: THREE.Camera, dt: number) {
      left = Math.max(0, left - dt * 4);
      mesh.visible = left > 0;
      mesh.scale.setScalar((2 - left) * (0.6 + size * 0.7));
      material.opacity = left;
      mesh.quaternion.copy(camera.quaternion);
    },
  };
}
