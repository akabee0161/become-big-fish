import * as THREE from 'three';
import { wrap } from '../rules/swim';
import type { Fish } from '../rules/types';

/** 自分からの、高さ・後ろへの距離・見る先までの距離 */
const VIEW = { up: 3.8, back: 4.5, ahead: 2 } as const;
const SHAKE_SECONDS = 0.45;

export interface FollowCamera {
  camera: THREE.PerspectiveCamera;
  /** 画面をゆらす */
  shake(): void;
  /** update の後に呼ぶ。weight が 1 なら eye から at を見る。0 に近いほど、いつもの位置に戻る */
  watch(eye: THREE.Vector3, at: THREE.Vector3, weight: number): void;
  /** size は見た目の体の大きさ。大きいほど引く */
  update(me: Fish, size: number, groundAt: (x: number, z: number) => number, dt: number): void;
}

/** 少し遅れて自分の後ろに付く、見下ろすカメラ */
export function createFollowCamera(me: Fish): FollowCamera {
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 60);
  let heading = me.h;
  let height = me.y;
  let shaking = 0;
  return {
    camera,
    shake() {
      shaking = SHAKE_SECONDS;
    },
    watch(eye, at, weight) {
      const usual = { position: camera.position.clone(), turn: camera.quaternion.clone() };
      camera.position.copy(eye);
      camera.lookAt(at);
      camera.position.lerp(usual.position, 1 - weight);
      camera.quaternion.slerp(usual.turn, 1 - weight);
      camera.updateMatrixWorld();
    },
    update(target, size, groundAt, dt) {
      heading = wrap(heading + wrap(target.h - heading) * (1 - Math.exp(-dt * 2.4)));
      height += (target.y - height) * (1 - Math.exp(-dt * 3));
      shaking = Math.max(0, shaking - dt);
      const zoom = 0.85 + 0.3 * size;
      const [ax, az] = [Math.cos(heading) * zoom, -Math.sin(heading) * zoom];
      const lookY = height * 0.6 + 0.8;
      const x = target.x - ax * VIEW.back;
      const z = target.z - az * VIEW.back;
      const y = Math.max(lookY + VIEW.up * zoom, groundAt(x, z) + 0.8);
      const sway = 0.25 * (shaking / SHAKE_SECONDS) * Math.sin(shaking * 60);
      camera.position.set(x, y + sway, z);
      camera.lookAt(target.x + ax * VIEW.ahead, lookY + sway, target.z + az * VIEW.ahead);
      camera.updateMatrixWorld();
    },
  };
}
