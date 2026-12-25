import * as THREE from 'three';
import type { Fish } from '../rules/types';

const STARS = 4;

function starShape(): THREE.Shape {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const radius = i % 2 === 0 ? 0.24 : 0.1;
    return new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);
  });
  return new THREE.Shape(points);
}

/** 目を回した魚の頭の上で回る星 */
export function makeDizzyStars() {
  const root = new THREE.Group();
  root.visible = false;
  const geometry = new THREE.ShapeGeometry(starShape());
  const material = new THREE.MeshBasicMaterial({
    color: '#ffe05a',
    side: THREE.DoubleSide,
    depthTest: false,
    fog: false,
  });
  const stars = Array.from({ length: STARS }, () => new THREE.Mesh(geometry, material));
  root.add(...stars);
  return {
    root,
    update(at: THREE.Vector3, { h }: Fish, size: number, camera: THREE.Camera, time: number) {
      root.visible = true;
      root.position.set(
        at.x + Math.cos(h) * size * 0.8,
        at.y + 0.7,
        at.z - Math.sin(h) * size * 0.8,
      );
      stars.forEach((star, i) => {
        const angle = time * 3.5 + (i / STARS) * Math.PI * 2;
        star.position.set(Math.cos(angle) * 0.75, 0, Math.sin(angle) * 0.75);
        star.quaternion.copy(camera.quaternion);
      });
    },
  };
}
