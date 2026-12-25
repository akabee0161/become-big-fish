import * as THREE from 'three';
import { disposeTree } from '../graphics/dispose';
import { softDot } from '../graphics/soft-dot';
import { makeFish } from '../models';
import { makeSurface } from '../places/common';
import type { Rnd } from '../rules/types';
import { stopwatch } from '../stopwatch';
import { fitToWindow } from '../view/renderer';
import type { Finale } from './finale';
import { makePuffs } from './puffs';
import {
  makeGlints,
  makeGlow,
  makeSky,
  makeSunset,
  makeSunsetClouds,
  makeWaves,
} from './sunset-sea';

/** 水から飛び出す・金色に変わる・水に戻る・終わる時刻 */
export const JUMP_TIMES = { out: 3.6, flash: 4.9, land: 7.4, end: 13 } as const;
const { out: OUT, flash: FLASH, land: LAND, end: END } = JUMP_TIMES;
/** 金色になった後に、くり返し跳ぶ間隔 */
export const LOOP_SECONDS = 4.6;

/** 1 回の跳躍を 0（水から出る）〜1（水に入る）として、くり返しの始めの位置と、進む長さ */
const LOOP = { from: -0.42, length: 1.55 } as const;
/** くり返しの中で、水から出る所と、水に入る所（割合） */
const RISE = -LOOP.from / LOOP.length;
const FALL = (1 - LOOP.from) / LOOP.length;
const SPLASH_SECONDS = 2.2;

const { lerp, smoothstep } = THREE.MathUtils;

/** 跳躍の弓なりの道。k は 0（水から出る）〜1（水に入る） */
const arc = (k: number, high: number, wide: number) =>
  new THREE.Vector3(wide * (k - 0.5), high * 4 * k * (1 - k) - 0.4, 3 - 7 * k);

/** 水の中を、だんだん速く、最後に上へ */
function dashAt(t: number): THREE.Vector3 {
  const k = t / OUT;
  const x = lerp(-1.6, -3, smoothstep(k, 0.4, 1));
  const y = -5 + 0.4 * Math.sin(t * 2) * (1 - k) + 4.6 * smoothstep(k, 0.66, 1);
  return new THREE.Vector3(x, y, 28 - 25 * (k * k * 0.75 + k * 0.25));
}

/** マグロの通り道。時刻だけで決まる。y = 0 が水面 */
export function tunaAt(t: number): THREE.Vector3 {
  if (t < OUT) return dashAt(t);
  if (t < LAND) return arc((t - OUT) / (LAND - OUT), 10.5, 6);
  // 水の中を回って戻り、また跳ぶ。1 回ごとに、左右を入れかえる
  const loops = (t - LAND) / LOOP_SECONDS;
  const side = Math.floor(loops) % 2 ? 1 : -1;
  return arc((loops % 1) * LOOP.length + LOOP.from, 9, 9 * side);
}

/** 画面を白くする強さ。飛び出すときは少し、金色に変わるときは真っ白 */
export function flashAt(t: number): number {
  const burst = 0.9 * (1 - smoothstep(Math.abs(t - OUT), 0, 0.22));
  const change =
    t < FLASH ? smoothstep(t, FLASH - 0.3, FLASH) : 1 - smoothstep(t, FLASH + 0.08, FLASH + 0.9);
  return Math.max(burst, change);
}

/** 今見えている水しぶきの、始まった時刻・場所・強さ */
function splashAt(t: number): { start: number; at: THREE.Vector3; power: number } | undefined {
  if (t < OUT) return undefined;
  if (t < LAND) return { start: OUT, at: tunaAt(OUT), power: 1.1 };
  const loop = Math.floor((t - LAND) / LOOP_SECONDS);
  const timeOf = (no: number, part: number) => LAND + (no + part) * LOOP_SECONDS;
  const times = [timeOf(loop, FALL), timeOf(loop, RISE), timeOf(loop - 1, FALL)];
  const start = times.find((time) => time <= t && time >= LAND);
  if (start === undefined) return { start: LAND, at: arc(1, 10.5, 6), power: 2.1 };
  return { start, at: tunaAt(start), power: 1.9 };
}

/** 進む向きに鼻先を向ける */
function turnAt(t: number): THREE.Quaternion {
  const front = tunaAt(t + 0.03).sub(tunaAt(Math.max(0, t - 0.03)));
  front.normalize();
  const side = new THREE.Vector3().crossVectors(front, new THREE.Vector3(0, 1, 0.001)).normalize();
  const up = new THREE.Vector3().crossVectors(side, front);
  return new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(front, up, side),
  );
}

function makeLights(): THREE.Object3D[] {
  const sun = new THREE.DirectionalLight('#ffb478', 2.2);
  sun.position.set(0, 14, -30);
  const front = new THREE.DirectionalLight('#ffe9d2', 1.7);
  front.position.set(-6, 8, 18);
  return [new THREE.HemisphereLight('#ffd9c0', '#3a4a86', 1.7), sun, front];
}

/** 泡・水しぶき・体から落ちるしずく・金色の光の粒 */
function makeSprays(dot: THREE.Texture, rnd: Rnd) {
  const bubbles = makePuffs({ count: 120, size: 0.3, color: '#e8f4ff', opacity: 0.85 }, dot, rnd);
  const splash = makePuffs({ count: 520, size: 0.5, opacity: 0.9 }, dot, rnd);
  const drips = makePuffs({ count: 70, size: 0.35, opacity: 0.95 }, dot, rnd);
  const stars = makePuffs({ count: 120, size: 0.75, color: '#ffe98a', opacity: 1 }, dot, rnd);

  function drawBubbles(t: number, at: THREE.Vector3): void {
    bubbles.mesh.visible = t < OUT;
    bubbles.update(([a, b, c, d]) => {
      const k = (t * (1 + d) + a) % 1;
      const wide = 0.5 + k * 1.6;
      const y = at.y + (c - 0.5) * (0.5 + k) + k * 0.7;
      return [at.x + (b - 0.5) * wide, y, at.z + 1 + k * (2 + t * 1.6)];
    });
  }

  function drawSplash(t: number): void {
    const now = splashAt(t);
    splash.mesh.visible = !!now && t - now.start < SPLASH_SECONDS;
    if (!now || !splash.mesh.visible) return;
    const { at, power } = now;
    const since = t - now.start;
    splash.material.opacity = 0.9 * (1 - smoothstep(since, 1.2, SPLASH_SECONDS));
    splash.material.size = 0.5 * power;
    splash.update(([a, b, c, d]) => {
      const angle = a * Math.PI * 2;
      const far = (0.4 + b * 3.6) * power * since * 0.8;
      const y = (1 + c * (1.15 - b) * 11) * power * since - 6.5 * since * since;
      const x = at.x + Math.cos(angle) * far + (d - 0.5);
      return [x, Math.max(-0.4 - d, y), at.z + Math.sin(angle) * far];
    });
  }

  function drawDrips(t: number, at: THREE.Vector3): void {
    drips.mesh.visible = t >= OUT && at.y > 0.5;
    const wide = t >= FLASH ? 7 : 1.3;
    drips.update(([a, b, c, d]) => {
      const k = (t * 0.9 + a) % 1;
      const z = at.z + (d - 0.5) * wide + c * 0.4;
      return [at.x + (b - 0.5) * wide, at.y - 0.4 - 7 * k * k, z];
    });
  }

  function drawStars(t: number, at: THREE.Vector3): void {
    stars.mesh.visible = t >= FLASH;
    stars.update(([a, b, c]) => {
      const k = (t * 0.55 + a) % 1;
      const [angle, far] = [b * Math.PI * 2, 2 + k * 6];
      const y = at.y + (c - 0.5) * 6 - k * 1.6;
      return [at.x + Math.cos(angle) * far, y, at.z + Math.sin(angle) * far];
    });
  }

  return {
    meshes: [bubbles, splash, drips, stars].map(({ mesh }) => mesh),
    update(t: number, at: THREE.Vector3): void {
      drawBubbles(t, at);
      drawSplash(t);
      drawDrips(t, at);
      drawStars(t, at);
    },
  };
}

/** 海の中と、夕日の海の上。飛び出したときに入れかえる */
function makeWorld(scene: THREE.Scene, dot: THREE.Texture, rnd: Rnd) {
  const sky = makeSky();
  const deep = new THREE.Color('#3f4f8c');
  const deepFog = new THREE.Fog(deep, 6, 40);
  const airFog = new THREE.Fog('#ffb878', 45, 105);
  const waves = makeWaves();
  const glints = makeGlints(rnd);
  const above = [waves.mesh, glints.mesh, ...makeSunset(dot), ...makeSunsetClouds(dot, rnd)];
  // 水の中から見上げた海面と、そこから差す光
  const ceiling = makeSurface('#ffc860', '#c05a3c');
  ceiling.mesh.position.y = 0.6;
  const glow = makeGlow({ size: 26, color: '#ffd28c', opacity: 0.8 }, dot);
  glow.material.blending = THREE.AdditiveBlending;
  scene.add(...above, ceiling.mesh, glow);
  return {
    update(t: number, at: THREE.Vector3): void {
      const isUnder = t < OUT;
      scene.background = isUnder ? deep : sky;
      scene.fog = isUnder ? deepFog : airFog;
      for (const part of above) part.visible = !isUnder;
      ceiling.mesh.visible = isUnder;
      glow.visible = isUnder;
      if (isUnder) {
        ceiling.update(t * 2);
        glow.position.set(0, 0.5, at.z - 16);
      } else {
        waves.update(t * 1.2);
        glints.update(t);
      }
    },
    dispose: () => sky.dispose(),
  };
}

/** 水の中は斜め後ろから。飛び出したら、水面の近くから見上げる */
function moveCamera(camera: THREE.PerspectiveCamera, t: number, at: THREE.Vector3): void {
  if (t < OUT) {
    camera.position.set(at.x + 2.6, at.y + 0.9, at.z + 5.2 + t * 0.35);
    camera.lookAt(at.x, at.y + 0.3 + 1.2 * smoothstep(t, 2.4, OUT), at.z - 2);
    return;
  }
  const back = 15 + 6 * smoothstep(t, OUT, FLASH + 1);
  camera.position.set(0, 2.6, back * (camera.aspect < 1 ? 1 : 0.72) + 3);
  camera.lookAt(0, lerp(3.4, 6.2, smoothstep(t, OUT, FLASH)), 0);
}

/** マグロが夕日へ跳び、空中で金色の巨大なマグロになる */
export function createTunaJump(renderer: THREE.WebGLRenderer, rnd: Rnd): Finale {
  const scene = new THREE.Scene();
  const dot = softDot();
  const world = makeWorld(scene, dot, rnd);
  const sprays = makeSprays(dot, rnd);
  const tuna = makeFish('tuna');
  tuna.root.scale.setScalar(1.35);
  const giant = makeFish('gold-tuna');
  scene.add(...makeLights(), ...sprays.meshes, tuna.root, giant.root);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 140);
  let time = 0;

  function drawTuna(at: THREE.Vector3): void {
    const isGold = time >= FLASH;
    const isUnder = time < OUT;
    tuna.root.visible = !isGold;
    giant.root.visible = isGold;
    giant.root.scale.setScalar(1.5 + 3 * smoothstep(time, FLASH, FLASH + 0.7));
    const now = isGold ? giant : tuna;
    now.root.position.copy(at);
    now.root.quaternion.copy(turnAt(time));
    const beats = isUnder ? 1.6 + time * 0.7 : 1.4;
    now.setPose({ beat: time * beats, turn: 0, amp: isUnder ? 0.24 : 0.17 });
  }

  const finale: Finale = {
    cues: [
      { at: OUT, effect: 'splash' },
      { at: FLASH, effect: 'dragon' },
      { at: LAND, effect: 'splash' },
    ],
    update(dt) {
      time += dt;
      const at = tunaAt(time);
      world.update(time, at);
      drawTuna(at);
      sprays.update(time, at);
      moveCamera(camera, time, at);
      return { flash: flashAt(time), ended: time >= END };
    },
    render: () => renderer.render(scene, camera),
    resize: () => fitToWindow(renderer, camera),
    skip() {
      time = Math.max(time, END);
    },
    dispose() {
      world.dispose();
      disposeTree(scene);
    },
  };
  finale.resize();
  finale.update(0);
  // 飛び出す瞬間と、金色に変わる瞬間に止まらないよう、シェーダーを先に作る
  if (!renderer.getContext().isContextLost()) {
    stopwatch.time('shader', () => renderer.compile(scene, camera));
  }
  return finale;
}
