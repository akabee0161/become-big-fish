import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Layout, Rnd } from '../rules/types';
import { deepGroundHeight } from './layout';

const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);

/** 形に、下から上への 2 色を塗る */
function graded(geometry: THREE.BufferGeometry, low: string, high: string): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox ?? new THREE.Box3();
  const position = geometry.getAttribute('position');
  const [bottom, top, color] = [new THREE.Color(low), new THREE.Color(high), new THREE.Color()];
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    color.copy(bottom).lerp(top, ((position.getY(i) - min.y) / (max.y - min.y)) ** 1.6);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/** 1 株の枝。真ん中の 1 本と、まわりに開く 5 本。lean は倒れる角度、turn は向き */
const BRANCHES = [
  { lean: 0, turn: 0, tall: 1 },
  ...[0, 1, 2, 3, 4].map((i) => ({ lean: 0.55 + 0.1 * (i % 2), turn: i * 1.257, tall: 0.75 })),
];
const GLOWERS_PER_COLOR = 34;

const branchShape = () =>
  mergeGeometries(
    BRANCHES.map(({ lean, turn, tall }) =>
      new THREE.CylinderGeometry(0.035, 0.075, tall, 5, 1)
        .translate(0, tall / 2, 0)
        .rotateZ(lean)
        .rotateY(turn),
    ),
  );
const branchTips = () =>
  BRANCHES.map(({ lean, turn, tall }) =>
    new THREE.Vector3(0, tall, 0).applyAxisAngle(FORWARD, lean).applyAxisAngle(UP, turn),
  );

/** 門への道と隠れ場所を空けて、生える所を選ぶ */
function findSpot({ hides }: Layout, rnd: Rnd): { x: number; z: number } {
  for (;;) {
    const angle = rnd() * Math.PI * 2;
    const far = 4 + rnd() * 19;
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    const onPath = x > 0 && Math.abs(z) < 1.6;
    if (!onPath && hides.every((h) => Math.hypot(h.x - x, h.z - z) >= h.r)) return { x, z };
  }
}

/** 株の先に付く、ぼんやりしたあかり。色ごとに、ずれて明るくなる */
function makeHalos(
  lights: { at: THREE.Vector3; color: THREE.Color; phase: number }[],
  dot: THREE.Texture,
) {
  const position = new THREE.Float32BufferAttribute(
    lights.flatMap(({ at }) => at.toArray()),
    3,
  );
  // 4 つ目の数が濃さになる
  const color = new THREE.Float32BufferAttribute(
    lights.flatMap(({ color: { r, g, b } }) => [r, g, b, 1]),
    4,
  );
  const mesh = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', position).setAttribute('color', color),
    new THREE.PointsMaterial({
      map: dot,
      vertexColors: true,
      size: 0.5,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  return {
    mesh,
    update(time: number) {
      lights.forEach(({ phase }, i) => color.setW(i, 0.5 + 0.22 * Math.sin(time * 1.3 + phase)));
      color.needsUpdate = true;
    },
  };
}

/** 水底に生える、枝の形の光る生き物。描く回数を減らすため、全部の株を 1 つの形にまとめる */
export function makeGlowers(
  colors: readonly string[],
  layout: Layout,
  dot: THREE.Texture,
  rnd: Rnd,
): { root: THREE.Group; update(time: number): void } {
  const tips = branchTips();
  const branches: THREE.BufferGeometry[] = [];
  const lights: Parameters<typeof makeHalos>[0] = [];
  colors.forEach((name, no) => {
    const shape = graded(branchShape(), '#16324a', name);
    const color = new THREE.Color(name);
    for (let i = 0; i < GLOWERS_PER_COLOR; i++) {
      const { x, z } = findSpot(layout, rnd);
      const size = 0.45 + rnd() * 0.7;
      const matrix = new THREE.Matrix4().compose(
        new THREE.Vector3(x, deepGroundHeight(x, z) - 0.05, z),
        new THREE.Quaternion().setFromAxisAngle(UP, rnd() * 6),
        new THREE.Vector3(size, size, size),
      );
      branches.push(shape.clone().applyMatrix4(matrix));
      for (const tip of tips) {
        lights.push({ at: tip.clone().applyMatrix4(matrix), color, phase: no * 2 });
      }
    }
  });
  const halos = makeHalos(lights, dot);
  const root = new THREE.Group();
  root.add(
    new THREE.Mesh(mergeGeometries(branches), new THREE.MeshBasicMaterial({ vertexColors: true })),
    halos.mesh,
  );
  return { root, update: halos.update };
}

/** かさと、たれ下がる 7 本のひも */
function jellyShape(): THREE.BufferGeometry {
  const bell = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const strings = Array.from({ length: 7 }, (_, i) => {
    const angle = i * 0.898;
    const tall = 1.7 + 0.5 * (i % 3);
    return new THREE.PlaneGeometry(0.09, tall, 1, 5)
      .translate(0, -tall / 2, 0)
      .rotateY(angle)
      .translate(Math.cos(angle) * 0.55, 0, Math.sin(angle) * 0.55);
  });
  return mergeGeometries([bell.scale(1, 0.85, 1), ...strings]);
}

/** この距離より近いクラゲは消え、遠い方の距離で元の大きさになる */
const JELLY_NEAR = { gone: 6, whole: 8.5 } as const;

/** ふわふわ上下する、光るクラゲ。自分とカメラの近くでは小さくなり、画面をふさがない */
export function makeJellies(
  count: number,
  colors: readonly string[],
  rnd: Rnd,
): {
  mesh: THREE.InstancedMesh;
  update(time: number, center: { x: number; z: number }): void;
} {
  const material = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(jellyShape(), material, count);
  mesh.frustumCulled = false;
  const jellies = Array.from({ length: count }, (_, i) => {
    mesh.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    const angle = rnd() * Math.PI * 2;
    const far = 5 + rnd() * 18;
    return {
      x: Math.cos(angle) * far,
      z: Math.sin(angle) * far,
      y: 2.6 + rnd() * 3.4,
      size: 0.28 + rnd() * 0.4,
      phase: rnd() * 6,
    };
  });
  const axis = new THREE.Vector3(1, 0, 0.3).normalize();
  const matrix = new THREE.Matrix4();
  const [at, tilt, scale] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  return {
    mesh,
    update(time, center) {
      jellies.forEach(({ x, y, z, size, phase }, i) => {
        const away = Math.hypot(x - center.x, z - center.z);
        const shown = size * THREE.MathUtils.smoothstep(away, JELLY_NEAR.gone, JELLY_NEAR.whole);
        const pulse = 0.13 * Math.sin(time * 2 + phase);
        at.set(
          x + Math.sin(time * 0.2 + phase),
          y + 0.5 * Math.sin(time * 0.5 + phase),
          z + Math.cos(time * 0.17 + phase),
        );
        tilt.setFromAxisAngle(axis, 0.18 * Math.sin(time * 0.6 + phase));
        scale.set(shown * (1 + pulse), shown * (1 - pulse), shown * (1 + pulse));
        mesh.setMatrixAt(i, matrix.compose(at, tilt, scale));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
