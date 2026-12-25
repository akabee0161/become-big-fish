import * as THREE from 'three';
import type { SceneState } from '../rules/types';

/** 光の玉が、食べた所から門まで飛ぶ秒数 */
const FLIGHT_SECONDS = 0.8;
const MOST_ORBS = 10;
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

interface Orb {
  from: THREE.Vector3;
  to: THREE.Vector3;
  time: number;
}

/** 食べた所から門のくぼみへ飛ぶ、光の玉 */
export function makeOrbs() {
  const mesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.22, 12, 8),
    new THREE.MeshBasicMaterial({ color: '#fff0a8', fog: false }),
    MOST_ORBS,
  );
  mesh.frustumCulled = false;
  let orbs: Orb[] = [];
  const point = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  return {
    mesh,
    launch(from: THREE.Vector3, to: THREE.Vector3) {
      orbs.push({ from, to, time: 0 });
    },
    /** この間に門へ着いた数を返す */
    update(dt: number): number {
      for (const orb of orbs) orb.time += dt;
      const flying = orbs.filter(({ time }) => time < FLIGHT_SECONDS);
      const arrived = orbs.length - flying.length;
      orbs = flying;
      for (let i = 0; i < MOST_ORBS; i++) {
        const orb = orbs[i];
        if (!orb) {
          mesh.setMatrixAt(i, HIDDEN);
          continue;
        }
        const t = orb.time / FLIGHT_SECONDS;
        point.lerpVectors(orb.from, orb.to, t * t * (3 - 2 * t));
        point.y += Math.sin(t * Math.PI) * 1.5;
        mesh.setMatrixAt(i, matrix.makeTranslation(point.x, point.y, point.z));
      }
      mesh.instanceMatrix.needsUpdate = true;
      return arrived;
    },
  };
}

const MOST_DOTS = 48;

/** 門が開いた後、自分から門まで水底に続く光の点。門の方へ流れる */
export function makeLightPath(groundAt: (x: number, z: number) => number) {
  const mesh = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.2, 12).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: '#ffe38a',
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    }),
    MOST_DOTS,
  );
  mesh.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  return {
    mesh,
    update({ me, layout: { gate }, open }: SceneState, time: number) {
      mesh.visible = open;
      if (!open) return;
      const length = Math.hypot(gate.x - me.x, gate.z - me.z);
      const gap = Math.max(0.9, length / (MOST_DOTS - 1));
      const flow = (time * 2.4) % gap;
      for (let i = 0; i < MOST_DOTS; i++) {
        const along = i * gap + flow;
        if (along > length) {
          mesh.setMatrixAt(i, HIDDEN);
          continue;
        }
        const x = me.x + ((gate.x - me.x) * along) / length;
        const z = me.z + ((gate.z - me.z) * along) / length;
        mesh.setMatrixAt(i, matrix.makeTranslation(x, groundAt(x, z) + 0.12, z));
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** いちばん近い、食べる物 */
function nearestGoal({ me, config, foes, food }: SceneState) {
  const goals =
    config.kind === 'hunt'
      ? foes.filter(({ gone }) => !gone)
      : food.filter(({ wait }) => wait <= 0);
  let best: { x: number; z: number; distance: number } | undefined;
  for (const { x, z } of goals) {
    const distance = Math.hypot(x - me.x, z - me.z);
    if (!best || distance < best.distance) best = { x, z, distance };
  }
  return best;
}

const ARROW_OUTLINE = [
  [0.7, 0],
  [0, 0.55],
  [0, 0.2],
  [-0.6, 0.2],
  [-0.6, -0.2],
  [0, -0.2],
  [0, -0.55],
] as const;

/** 食べる物が遠いとき、自分のそばでそちらを指す矢印 */
export function makePointer() {
  const outline = new THREE.Shape(ARROW_OUTLINE.map(([x, y]) => new THREE.Vector2(x, y)));
  const mesh = new THREE.Mesh(
    new THREE.ShapeGeometry(outline).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: '#ffd84a',
      fog: false,
      side: THREE.DoubleSide,
      depthTest: false,
      transparent: true,
    }),
  );
  return {
    mesh,
    update(state: SceneState, size: number, time: number) {
      const goal = state.open || state.over ? undefined : nearestGoal(state);
      mesh.visible = !!goal && goal.distance > 6.5;
      if (!goal || !mesh.visible) return;
      const { me } = state;
      const angle = Math.atan2(me.z - goal.z, goal.x - me.x);
      const reach = 1.5 * size + 0.8 + 0.15 * Math.sin(time * 6);
      mesh.position.set(me.x + Math.cos(angle) * reach, me.y + 0.3, me.z - Math.sin(angle) * reach);
      mesh.rotation.y = angle;
      mesh.scale.setScalar(0.5 + 0.35 * size);
    },
  };
}
