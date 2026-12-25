import * as THREE from 'three';
import { disposeTree } from '../graphics/dispose';

const RADIUS = 3.3;
const TUBE = 0.45;
const DARK = new THREE.Color('#2f3a34');
const BRIGHT = new THREE.Color('#ffe682');

export interface GateView {
  root: THREE.Group;
  /** i 番目のくぼみの位置（門の中での座標） */
  hollowAt(i: number): THREE.Vector3;
  setLit(count: number): void;
  setOpen(open: boolean): void;
  update(dt: number): void;
  dispose(): void;
}

/** くぼみの、アーチの上での角度。左の足元から右の足元へ等間隔に並べる */
export function hollowAngle(i: number, need: number): number {
  return Math.PI * (1 - (i + 0.5) / need);
}

/** 石の門。need 個のくぼみが、食べた数だけ光る */
export function makeGate(need: number): GateView {
  const root = new THREE.Group();
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(RADIUS, TUBE, 12, 32, Math.PI).rotateY(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#a3a697', roughness: 0.8 }),
  );
  arch.castShadow = true;
  arch.receiveShadow = true;

  const doorMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const door = new THREE.Mesh(
    new THREE.CircleGeometry(3, 32, 0, Math.PI).rotateY(Math.PI / 2),
    doorMaterial,
  );
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.6, 12, 28, 1, true).translate(0, 6, 0),
    new THREE.MeshBasicMaterial({
      color: '#ffe38a',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  // 門のどちら側からも見えるよう、アーチを前後に突き抜ける玉にする
  const hollows = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 14, 10),
    new THREE.MeshBasicMaterial(),
    need,
  );
  hollows.frustumCulled = false;
  const pops = new Array<number>(need).fill(0);
  const hollowAt = (i: number) => {
    const angle = hollowAngle(i, need);
    return new THREE.Vector3(0, Math.sin(angle) * RADIUS, Math.cos(angle) * RADIUS);
  };
  const placeHollow = (i: number) => {
    const grow = 1 + 0.8 * (pops[i] ?? 0);
    const { x, y, z } = hollowAt(i);
    const matrix = new THREE.Matrix4().makeScale(0.56 * grow, 0.3 * grow, 0.3 * grow);
    hollows.setMatrixAt(i, matrix.setPosition(x, y, z));
  };
  for (let i = 0; i < need; i++) {
    placeHollow(i);
    hollows.setColorAt(i, DARK);
  }
  root.add(arch, door, beam, hollows);

  let lit = 0;
  let open = false;
  let time = 0;
  return {
    root,
    hollowAt,
    setLit(count) {
      for (let i = 0; i < need; i++) {
        if (i >= lit && i < count) pops[i] = 1;
        hollows.setColorAt(i, i < count ? BRIGHT : DARK);
      }
      lit = count;
      if (hollows.instanceColor) hollows.instanceColor.needsUpdate = true;
    },
    setOpen(next) {
      open = next;
    },
    update(dt) {
      time += dt;
      for (let i = 0; i < need; i++) {
        pops[i] = Math.max(0, (pops[i] ?? 0) - dt * 2.5);
        placeHollow(i);
      }
      hollows.instanceMatrix.needsUpdate = true;
      doorMaterial.color.set(open ? '#ffe38a' : '#24382f');
      doorMaterial.opacity = open ? 0.65 + 0.25 * Math.sin(time * 5) : 0.6;
      beam.visible = open;
    },
    dispose: () => disposeTree(root),
  };
}
