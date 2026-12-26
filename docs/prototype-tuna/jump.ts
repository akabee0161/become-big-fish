// 最後の場面。夕日へ向かって速度を上げ、海から飛び出し、金色の巨大なマグロになる
import * as THREE from 'three';
import { softDot } from '../../src/graphics/soft-dot';
import { makeSurface } from '../../src/places/common';
import { seeded } from '../../src/rules/rnd';
import { fitToWindow } from '../../src/view/renderer';
import { makeTuna } from './fish';

const { smoothstep, lerp } = THREE.MathUtils;
/** 飛び出す・金色に変わる・着水する・終わる */
const T = { out: 3.6, flash: 4.9, land: 7.4, end: 13 };
/** 変わった後に、くり返し跳ぶ間隔 */
const LOOP = 4.6;
const SUN = new THREE.Vector3(0, 9, -60);

function skyTexture() {
  const stops: [number, string][] = [[0, '#ffe7a0'], [0.12, '#ffc46a'], [0.32, '#ff8f5e'], [0.6, '#b0567e'], [1, '#3a3a78']];
  const [h, data] = [256, new Uint8Array(4 * 256 * 4)];
  const [a, b] = [new THREE.Color(), new THREE.Color()];
  for (let y = 0; y < h; y++) {
    // 画面の下半分は海にかくれるので、水平線から上へ色を割り当てる
    const v = Math.max(0, (y / (h - 1) - 0.36) / 0.64);
    const i = Math.max(1, stops.findIndex(([at]) => at >= v));
    const [from, to] = [stops[i - 1], stops[i]] as [[number, string], [number, string]];
    a.set(from[1]).lerp(b.set(to[1]), (v - from[0]) / (to[0] - from[0])).convertLinearToSRGB();
    for (let x = 0; x < 4; x++) data.set([a.r * 255, a.g * 255, a.b * 255, 255], (y * 4 + x) * 4);
  }
  const texture = new THREE.DataTexture(data, 4, h);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** 波のある海面。上からも下からも見える */
function makeWaves() {
  const n = 70;
  const geometry = new THREE.PlaneGeometry(150, 150, n, n).rotateX(-Math.PI / 2).translate(0, 0, -35);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const normal = geometry.getAttribute('normal') as THREE.BufferAttribute;
  const material = new THREE.MeshStandardMaterial({ color: '#3a4f8e', roughness: 0.62, metalness: 0, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  const waves = [[0.5, 0.22, 1.3, 0.3], [-0.31, 0.62, 1.7, 0.2], [0.9, -0.75, 2.3, 0.09]] as const;
  return {
    mesh,
    material,
    update(t: number) {
      for (let i = 0; i < position.count; i++) {
        const [x, z] = [position.getX(i), position.getZ(i)];
        let [y, nx, nz] = [0, 0, 0];
        for (const [kx, kz, speed, high] of waves) {
          const phase = x * kx + z * kz + t * speed;
          y += Math.sin(phase) * high;
          nx -= Math.cos(phase) * high * kx;
          nz -= Math.cos(phase) * high * kz;
        }
        const l = Math.hypot(nx, 1, nz);
        position.setY(i, y);
        normal.setXYZ(i, nx / l, 1 / l, nz / l);
      }
      position.needsUpdate = true;
      normal.needsUpdate = true;
    },
  };
}

function makePuffs(count: number, size: number, color: string, opacity: number, map: THREE.Texture) {
  const rnd = seeded(count);
  const seeds = Array.from({ length: count }, () => [rnd(), rnd(), rnd(), rnd()] as const);
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const material = new THREE.PointsMaterial({ map, color, size, transparent: true, opacity, depthWrite: false, fog: false });
  const mesh = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', position), material);
  mesh.frustumCulled = false;
  return {
    mesh,
    material,
    update(place: (seed: readonly [number, number, number, number]) => readonly [number, number, number]) {
      seeds.forEach((s, i) => position.setXYZ(i, ...place(s)));
      position.needsUpdate = true;
    },
  };
}

/** 1 回の跳躍。k は 0（水から出る）〜1（水に入る） */
const arc = (k: number, high: number, wide: number, side: number) =>
  new THREE.Vector3(side * wide * (k - 0.5), high * 4 * k * (1 - k) - 0.4, 3 - 7 * k);

function placeAt(t: number): THREE.Vector3 {
  if (t < T.out) {
    // 水の中を、だんだん速く、最後に上へ
    const k = t / T.out;
    const run = k * k * 0.75 + k * 0.25;
    const y = -5 + 0.4 * Math.sin(t * 2) * (1 - k) + 4.6 * smoothstep(k, 0.66, 1);
    return new THREE.Vector3(lerp(-1.6, -3, smoothstep(k, 0.4, 1)), y, 28 - 25 * run);
  }
  if (t < T.land) return arc((t - T.out) / (T.land - T.out), 10.5, 6, 1);
  const n = (t - T.land) / LOOP;
  const k = (n % 1) * 1.55 - 0.42; // 水の中を回って戻り、また跳ぶ
  return arc(k, 9, 9, Math.floor(n) % 2 ? 1 : -1);
}

export function createJump(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const sky = skyTexture();
  const deep = new THREE.Color('#3f4f8c');
  const seaFog = new THREE.Fog(deep, 6, 40);
  const airFog = new THREE.Fog('#ffb878', 45, 105);
  const dot = softDot();
  const sunLight = new THREE.DirectionalLight('#ffb478', 2.2);
  sunLight.position.set(0, 14, -30);
  const front = new THREE.DirectionalLight('#ffe9d2', 1.7);
  front.position.set(-6, 8, 18);
  scene.add(new THREE.HemisphereLight('#ffd9c0', '#3a4a86', 1.7), sunLight, front);
  const waves = makeWaves();
  // 水の中から見上げた海面
  const ceiling = makeSurface('#ffc860', '#c05a3c');
  ceiling.mesh.position.set(0, 0.6, 0);
  const sprite = (size: number, color: string, opacity: number, at: THREE.Vector3, blending: THREE.Blending = THREE.NormalBlending) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, opacity, fog: false, depthWrite: false, blending }));
    s.scale.setScalar(size);
    s.position.copy(at);
    return s;
  };
  const disc = new THREE.Mesh(new THREE.CircleGeometry(9.5, 48), new THREE.MeshBasicMaterial({ color: '#fff3c4', fog: false }));
  disc.position.copy(SUN);
  const halo = sprite(70, '#ffcf7a', 0.7, SUN.clone().setZ(-85));
  // 海から見上げた光
  const glow = sprite(26, '#ffd28c', 0.8, new THREE.Vector3(0, 1.5, -14), THREE.AdditiveBlending);
  // 夕日の道
  const rnd = seeded(3);
  const glints = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.3, 0.24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: 0.8, depthWrite: false, fog: false }),
    260,
  );
  const spots = Array.from({ length: 260 }, () => {
    const z = 8 - rnd() ** 0.8 * 62;
    return { x: (rnd() + rnd() - 1) * (3 + (8 - z) * 0.09), z, phase: rnd() * 6.3, size: 0.6 + rnd() * 1.6 };
  });
  const clouds = Array.from({ length: 6 }, (_, i) => {
    const group = new THREE.Group();
    for (let k = -3; k <= 3; k++) {
      const s = sprite(1, i % 2 ? '#ffc0a0' : '#ffe0c0', 0.65, new THREE.Vector3(k * 2.6, rnd() * 1.1, 0));
      s.scale.set(9 - Math.abs(k) * 1.3, 2.6, 1);
      group.add(s);
    }
    group.position.set((rnd() - 0.5) * 44, 20 + i * 5.5, -56);
    return group;
  });
  const bubbles = makePuffs(120, 0.3, '#e8f4ff', 0.85, dot);
  const splash = makePuffs(520, 0.5, '#ffffff', 0.9, dot);
  const drips = makePuffs(70, 0.35, '#ffffff', 0.95, dot);
  const stars = makePuffs(120, 0.75, '#ffe98a', 1, dot);
  const tuna = makeTuna('blue');
  const giant = makeTuna('gold');
  scene.add(waves.mesh, ceiling.mesh, disc, halo, glow, glints, ...clouds, bubbles.mesh, splash.mesh, drips.mesh, stars.mesh, tuna.root, giant.root);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 140);
  let t = 0;

  function turnTo(root: THREE.Object3D, at: THREE.Vector3) {
    const go = placeAt(t + 0.03).sub(placeAt(Math.max(0, t - 0.03))).normalize();
    const side = new THREE.Vector3().crossVectors(go, new THREE.Vector3(0, 1, 0.001)).normalize();
    const up = new THREE.Vector3().crossVectors(side, go);
    root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(go, up, side));
    root.position.copy(at);
  }

  /** 水しぶき。since は、水に出入りしてからの秒数 */
  function drawSplash(since: number, at: THREE.Vector3, power: number) {
    splash.mesh.visible = since >= 0 && since < 2.2;
    if (!splash.mesh.visible) return;
    splash.material.opacity = 0.9 * (1 - smoothstep(since, 1.2, 2.2));
    splash.material.size = 0.5 * power;
    splash.update(([a, b, c, d]) => {
      const [angle, speed] = [a * 6.283, (0.4 + b * 3.6) * power];
      const y = (1 + (c * (1.15 - b)) * 11) * power * since - 6.5 * since * since;
      return [at.x + Math.cos(angle) * speed * since * 0.8 + (d - 0.5), Math.max(-0.4 - d, y), at.z + Math.sin(angle) * speed * since * 0.8];
    });
  }

  const view = {
    camera,
    scene,
    update(dt: number): { flash: number; ended: boolean } {
      t += dt;
      const at = placeAt(t);
      const under = t < T.out;
      scene.background = under ? deep : sky;
      scene.fog = under ? seaFog : airFog;
      waves.mesh.visible = !under;
      ceiling.mesh.visible = under;
      ceiling.update(t * 2);
      for (const one of [disc, halo, glints, ...clouds]) one.visible = !under;
      glow.visible = under;
      glow.position.set(0, 0.5, at.z - 16);
      waves.update(t * 1.2);
      const m = new THREE.Matrix4();
      spots.forEach(({ x, z, phase, size }, i) => {
        const s = size * Math.max(0.05, Math.sin(t * 2.6 + phase)) * (1 + (8 - z) * 0.03);
        glints.setMatrixAt(i, m.makeScale(s, 1, s).setPosition(x, 0.62, z));
      });
      glints.instanceMatrix.needsUpdate = true;

      const gold = t >= T.flash;
      tuna.root.visible = !gold;
      giant.root.visible = gold;
      turnTo(gold ? giant.root : tuna.root, at);
      const grow = smoothstep(t, T.flash, T.flash + 0.7);
      tuna.root.scale.setScalar(1.35);
      giant.root.scale.setScalar(1.5 + 3 * grow);
      const speed = under ? 1.6 + t * 0.7 : 1.4;
      (gold ? giant : tuna).setPose({ beat: t * speed, turn: 0, amp: under ? 0.24 : 0.17 });

      bubbles.mesh.visible = under;
      bubbles.update(([a, b, c, d]) => {
        const k = (t * (1 + d) + a) % 1;
        return [at.x + (b - 0.5) * (0.5 + k * 1.6), at.y + (c - 0.5) * (0.5 + k) + k * 0.7, at.z + 1 + k * (2 + t * 1.6)];
      });
      const loops = Math.max(0, (t - T.land) / LOOP);
      if (t < T.land) drawSplash(t - T.out, placeAt(T.out + 0.01), 1.1);
      else {
        // くり返しの中の、出る時刻（k=0）と入る時刻（k=1）
        const [n, part] = [Math.floor(loops), loops % 1];
        const [rise, fall] = [0.42 / 1.55, 1.42 / 1.55];
        if (part >= fall) drawSplash((part - fall) * LOOP, placeAt(T.land + (n + fall) * LOOP), 1.9);
        else if (part >= rise) drawSplash((part - rise) * LOOP, placeAt(T.land + (n + rise) * LOOP), 1.9);
        else if (n === 0) drawSplash(part * LOOP, arc(1, 10.5, 6, 1), 2.1);
        else drawSplash((part + 1 - fall) * LOOP, placeAt(T.land + (n - 1 + fall) * LOOP), 1.9);
      }
      drips.mesh.visible = !under && at.y > 0.5;
      drips.update(([a, b, c, d]) => {
        const k = (t * 0.9 + a) % 1;
        const wide = gold ? 7 : 1.3;
        return [at.x + (b - 0.5) * wide, at.y - 0.4 - 7 * k * k, at.z + (d - 0.5) * wide + c * 0.4];
      });
      stars.mesh.visible = gold;
      stars.update(([a, b, c]) => {
        const k = (t * 0.55 + a) % 1;
        const [angle, far] = [b * 6.283, 2 + k * 6];
        return [at.x + Math.cos(angle) * far, at.y + (c - 0.5) * 6 - k * 1.6, at.z + Math.sin(angle) * far];
      });

      // カメラ。水の中は斜め後ろから、飛び出したら水面の近くから見上げる
      const wide = camera.aspect < 1 ? 1 : 0.72;
      if (under) {
        camera.position.set(at.x + 2.6, at.y + 0.9, at.z + 5.2 + t * 0.35);
        camera.lookAt(at.x, at.y + 0.3 + 1.2 * smoothstep(t, 2.4, T.out), at.z - 2);
      } else {
        const back = 15 + 6 * smoothstep(t, T.out, T.flash + 1);
        camera.position.set(0, 2.6, back * wide + 3);
        camera.lookAt(0, lerp(3.4, 6.2, smoothstep(t, T.out, T.flash)), 0);
      }
      const burst = 1 - smoothstep(Math.abs(t - T.out), 0, 0.22);
      const change = t < T.flash ? smoothstep(t, T.flash - 0.3, T.flash) : 1 - smoothstep(t, T.flash + 0.08, T.flash + 0.9);
      return { flash: Math.max(burst * 0.9, change), ended: t >= T.end };
    },
    render: () => renderer.render(scene, camera),
    resize: () => fitToWindow(renderer, camera),
  };
  view.resize();
  view.update(0);
  return view;
}
