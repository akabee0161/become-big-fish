import * as THREE from 'three';
import { disposeTree } from '../graphics/dispose';
import { softDot } from '../graphics/soft-dot';
import { makeFish } from '../models';
import { makeMegalodon } from '../models/megalodon';
import type { Rnd } from '../rules/types';
import { makeMark } from '../view/marks';
import { fitToWindow } from '../view/renderer';
import { createWarmer } from '../view/warmer';
import { EYE, JAW, makeBoneSea } from './bone-sea';
import type { Finale } from './finale';
import { makePuffs } from './puffs';

export { EYE };

const { lerp, smoothstep } = THREE.MathUtils;

/** 骨をくぐってメガロドンに変わる時刻と、終わる時刻 */
export const AWAKE_TIMES = { flash: 4.6, end: 14 } as const;
const { flash: FLASH, end: END } = AWAKE_TIMES;
/** ほえる時刻。開き始めた口が、大きく開くところ */
export const ROAR_AT = 5.9;
/** 骨が光り始め、カメラがサメの真後ろへ寄り始める時刻 */
const NEAR = 1.6;
/** メガロドンの大きさ。変わった瞬間と、大きくなった後 */
const SIZE = { from: 1.6, to: 6.4 } as const;
/** シャチが逃げ出す、変わってからの秒数 */
const ORCAS_AT = 4.4;
/** シャチの、メガロドンの道からの上下のずれ */
const ORCA_HEIGHTS = [-3, 3.2, 0.2] as const;
/** 光がはじけている秒数 */
const BURST_SECONDS = 3;

/** 大きいサメの通り道。骨へ向かって下りていく */
export function diveAt(t: number): THREE.Vector3 {
  const k = t / FLASH;
  return new THREE.Vector3(
    2.2 * Math.sin((1 - k) * 2.4) * (1 - k),
    lerp(11.5, JAW.y, smoothstep(k, 0, 0.92)),
    lerp(40, 0, k * 0.45 + k * k * 0.55),
  );
}

/** メガロドンの通り道。カメラへ向かって来て、すぐ横を通り、まわりを大きく回り続ける */
export function megalodonAt(t: number): THREE.Vector3 {
  const u = Math.max(0, t - FLASH);
  const far = 27 - 18.5 * smoothstep(u, 0.4, 3.4) + 25 * smoothstep(u, 3.5, 7.8);
  const angle =
    0.42 * smoothstep(u, 0.4, 2.4) + 1.9 * smoothstep(u, 2, 5) + 0.17 * Math.max(0, u - 3.4);
  const rise = lerp(JAW.y, 5.6, smoothstep(u, 0.5, 3)) + 1.6 * smoothstep(u, 4, 7);
  return new THREE.Vector3(
    EYE.x + Math.sin(angle) * far,
    rise + 0.7 * Math.sin(u * 0.5),
    EYE.z + Math.cos(angle) * far,
  );
}

/** 口の開き。0（閉じる）〜1。カメラへ向かって来る間に大きく開き、その後は少しだけ開いて泳ぐ */
export function mouthAt(t: number): number {
  const u = Math.max(0, t - FLASH);
  const bite = smoothstep(u, 0.5, 1.5) * (1 - smoothstep(u, 2.7, 3.3));
  return Math.max(bite, 0.12 + 0.06 * Math.sin(u));
}

/** 画面を白くする強さ */
export function flashAt(t: number): number {
  return t < FLASH
    ? smoothstep(t, FLASH - 0.35, FLASH)
    : 1 - smoothstep(t, FLASH + 0.1, FLASH + 0.9);
}

/** no 番目のシャチの通り道。メガロドンの少し先を逃げる */
export function orcaAt(t: number, no: number): THREE.Vector3 {
  // 始めは余分に離れていて、だんだん追いつかれる。0.9 を掛けた速さが 1 に近いと、道を後ろへ戻ってしまう
  const start = 0.7 * Math.exp(-(t - FLASH - ORCAS_AT) * 0.9);
  const ahead = 1.75 + no * 0.3 + 0.12 * Math.sin(t * 1.1 + no * 2) + start;
  const at = megalodonAt(t + ahead);
  at.y += ORCA_HEIGHTS[no] ?? 0;
  return at;
}

/** 進む向き。変わった直後のメガロドンはまだ進まず、上下に揺れるだけなので、カメラの方を向かせる */
function headingOf(path: (t: number) => THREE.Vector3, t: number): THREE.Vector3 {
  const go = path(t + 0.05).sub(path(t));
  if (path === megalodonAt) go.z -= 0.05 * (1 - smoothstep(t, FLASH + 0.4, FLASH + 1.2));
  return go.normalize();
}

/** 通り道の t 秒目に置き、進む向きへ鼻先を向ける。roll は、体の傾き */
function putOnPath(
  root: THREE.Object3D,
  path: (t: number) => THREE.Vector3,
  t: number,
  roll = 0,
): void {
  const go = headingOf(path, t);
  const side = new THREE.Vector3().crossVectors(go, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(side, go);
  root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(go, up, side));
  root.rotateX(roll);
  root.position.copy(path(t));
}

/** 下りていくサメの泡と、変わった瞬間にはじける光 */
function makeSprays(dot: THREE.Texture, rnd: Rnd) {
  const bubbles = makePuffs({ count: 60, size: 0.16, color: '#dff4ff', opacity: 0.75 }, dot, rnd);
  const burst = makePuffs({ count: 260, size: 1.1, color: '#8ff0ff', opacity: 1 }, dot, rnd);
  burst.material.blending = THREE.AdditiveBlending;
  return {
    meshes: [bubbles.mesh, burst.mesh],
    update(t: number): void {
      const u = t - FLASH;
      bubbles.mesh.visible = u < 0;
      burst.mesh.visible = u >= 0 && u < BURST_SECONDS;
      if (bubbles.mesh.visible) {
        const at = diveAt(t);
        bubbles.update(([a, b, c, d]) => {
          const k = (t * (0.8 + d) + a) % 1;
          const y = at.y + (c - 0.5) * 0.8 + k * 2.2;
          return [at.x + (b - 0.5) * (1 + k * 2), y, at.z + 1.2 + k * 3];
        });
      }
      if (!burst.mesh.visible) return;
      burst.material.opacity = 1 - smoothstep(u, 0.8, BURST_SECONDS);
      burst.update(([a, b, c, d]) => {
        const [angle, high] = [a * Math.PI * 2, (b - 0.5) * 2.6];
        const far = (3 + c * 15) * (1 - Math.exp(-u * 1.5));
        const flat = Math.cos(high) * far;
        const y = JAW.y + Math.sin(high) * far * 0.8;
        return [JAW.x + Math.cos(angle) * flat, y, JAW.z + Math.sin(angle) * flat + d];
      });
    },
  };
}

/** 大きいサメと、変わった後のメガロドン */
function makeHero() {
  const shark = makeFish('big-shark');
  shark.root.scale.setScalar(1.45);
  const giant = makeMegalodon();
  return {
    roots: [shark.root, giant.root],
    update(t: number): void {
      const u = t - FLASH;
      shark.root.visible = u < 0;
      giant.root.visible = u >= 0;
      if (u < 0) {
        putOnPath(shark.root, diveAt, t);
        shark.setPose({ beat: t * (1.3 + t * 0.25), turn: 0, amp: 0.2 });
        return;
      }
      // カメラの横を通るときに体を傾け、その後も少し傾けたまま回る
      const roll = -0.22 * smoothstep(u, 2, 3.2) * (1 - 0.6 * smoothstep(u, 5, 7));
      putOnPath(giant.root, megalodonAt, t, roll);
      giant.root.scale.setScalar(lerp(SIZE.from, SIZE.to, smoothstep(u, 0, 1.3)));
      giant.setPose({ beat: u * 0.62, turn: 0, amp: 0.17 });
      giant.setMouth(mouthAt(t));
    },
  };
}

/** 「！」を出して、メガロドンの前を逃げるシャチ */
function makeOrcas() {
  const orcas = ORCA_HEIGHTS.map((_, no) => {
    const fish = makeFish('orca');
    fish.root.scale.setScalar(1.55);
    return { fish, mark: makeMark(), path: (t: number) => orcaAt(t, no) };
  });
  return {
    roots: orcas.flatMap(({ fish, mark }): THREE.Object3D[] => [fish.root, mark.root]),
    update(t: number): void {
      const isShown = t - FLASH > ORCAS_AT;
      orcas.forEach(({ fish, mark, path }, no) => {
        fish.root.visible = isShown;
        mark.root.visible = isShown;
        if (!isShown) return;
        putOnPath(fish.root, path, t);
        fish.setPose({ beat: t * 2.1 + no * 0.3, turn: 0, amp: 0.24 });
        mark.show('seen', fish.root.position);
      });
    },
  };
}

/** 変わる前はサメの後ろを追い、変わった後は 1 か所からメガロドンを目で追う */
function makeCameraWork(camera: THREE.PerspectiveCamera) {
  const look = new THREE.Vector3();
  /** 目で追っている途中か。変わった瞬間と、飛ばした後は、その場で向きを合わせる */
  let isTracking = false;

  function chase(t: number): void {
    const { x, y, z } = diveAt(t);
    const near = smoothstep(t, NEAR, FLASH);
    camera.position.set(x + 2.4 * (1 - near), y + 1.8 - 0.4 * near, z + 6.8);
    look.set(x, lerp(y - 0.6, JAW.y + 0.2, near), z - 6);
  }

  function watch(t: number, dt: number): void {
    const u = t - FLASH;
    // すぐ近くを通るときは、重さで画面がゆれる
    const shake = 0.13 * smoothstep(u, 2, 3.2) * (1 - smoothstep(u, 3.6, 4.8));
    camera.position.copy(EYE);
    camera.position.x += shake * Math.sin(t * 41);
    camera.position.y += shake * Math.sin(t * 53);
    const target = megalodonAt(t + 0.95 * smoothstep(u, 4.2, 6.5));
    look.lerp(target, isTracking ? 1 - Math.exp(-dt * 9) : 1);
    isTracking = true;
  }

  return {
    update(t: number, dt: number): void {
      if (t < FLASH) chase(t);
      else watch(t, dt);
      camera.lookAt(look);
    },
    cut(): void {
      isTracking = false;
    },
  };
}

/** 大きいサメが巨大なあごの骨をくぐり、メガロドンになる */
export function createAwake(renderer: THREE.WebGLRenderer, rnd: Rnd): Finale {
  const scene = new THREE.Scene();
  const dot = softDot();
  const sea = makeBoneSea(scene, dot, rnd);
  const sprays = makeSprays(dot, rnd);
  const hero = makeHero();
  const orcas = makeOrcas();
  scene.add(...sprays.meshes, ...hero.roots, ...orcas.roots);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 160);
  const cameraWork = makeCameraWork(camera);
  let time = 0;

  const finale: Finale = {
    ...createWarmer(renderer, scene, camera),
    cues: [
      { at: FLASH, effect: 'dragon' },
      { at: ROAR_AT, effect: 'roar' },
    ],
    update(dt) {
      time += dt;
      sea.update(time, time - FLASH, megalodonAt(time));
      sprays.update(time);
      hero.update(time);
      orcas.update(time);
      cameraWork.update(time, dt);
      return { flash: flashAt(time), ended: time >= END };
    },
    render: () => renderer.render(scene, camera),
    resize: () => fitToWindow(renderer, camera),
    skip() {
      if (time >= END) return;
      time = END;
      cameraWork.cut();
    },
    dispose: () => disposeTree(scene),
  };
  finale.resize();
  finale.update(0);
  return finale;
}
