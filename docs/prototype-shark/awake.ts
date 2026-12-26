// 最後の場面。深い底の巨大なあごの骨をくぐり、メガロドンになる
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { softDot } from '../../src/graphics/soft-dot';
import { makePuffs } from '../../src/finales/puffs';
import { colored } from '../../src/models/sea-fish-shape';
import { makeFloor, makeRockShape } from '../../src/places/common';
import { seeded } from '../../src/rules/rnd';
import { makeMark } from '../../src/view/marks';
import { fitToWindow } from '../../src/view/renderer';
import { makeShip } from './deep';
import { makeBig, makeMegalodon, makeOrca } from './fish';

const { smoothstep, lerp } = THREE.MathUtils;
/** くぐって変わる・終わる */
const T = { flash: 4.6, end: 14 };
/** あごの骨の真ん中 */
const JAW = new THREE.Vector3(0, 3.6, 0);
/** 変わった後の、カメラの場所 */
const EYE = new THREE.Vector3(0, 3.2, -27);
/** メガロドンの大きさ。長さ 2.2 の何倍か */
const HUGE = 6.4;

const ground = (x: number, z: number) => 0.35 * Math.sin(x * 0.2 + 1) * Math.cos(z * 0.17) + 0.15 * Math.sin(x * 0.7 + z * 0.4) - 0.6;

/** 砂から立ち上がる、大きなあごの骨と歯 */
function makeJawBones() {
  const [w, h] = [4.6, 4.1];
  const point = (a: number, out = 0) => new THREE.Vector3(Math.cos(a) * (w + out), Math.sin(a) * (h + out), 0.9 * Math.sin(a));
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => point((i / 24) * Math.PI * 2)), true);
  const parts = [colored(new THREE.TubeGeometry(curve, 90, 0.52, 9, true), '#d9ceb0')];
  const count = 30;
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.5) / count) * Math.PI * 2;
    if (Math.abs(Math.sin(a)) < 0.2) continue; // 口のはしには歯がない
    const tall = 1.35 * (0.55 + 0.45 * Math.abs(Math.sin(a)));
    const tooth = new THREE.ConeGeometry(0.36, tall, 4).rotateY(Math.PI / 4).scale(1, 1, 0.45);
    tooth.rotateZ(a + Math.PI / 2).translate(...point(a, -0.45 - tall / 2).toArray());
    parts.push(colored(tooth, '#fbf4dc'));
  }
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: '#3fd8ff', emissiveIntensity: 0 });
  const mesh = new THREE.Mesh(mergeGeometries(parts.map((g) => g.toNonIndexed())), material);
  mesh.position.copy(JAW);
  return { mesh, material };
}

/** 子どもから大きくなったサメが、骨へ向かって下りていく */
function diveAt(t: number): THREE.Vector3 {
  const k = t / T.flash;
  const run = k * 0.45 + k * k * 0.55;
  return new THREE.Vector3(2.2 * Math.sin((1 - k) * 2.4) * (1 - k), lerp(11.5, JAW.y, smoothstep(k, 0, 0.92)), lerp(40, 0, run));
}

/** メガロドン。カメラへ向かって来て、すぐ横を通り、まわりを大きく回る */
function hugeAt(t: number): THREE.Vector3 {
  const u = Math.max(0, t - T.flash);
  const far = 27 - 18.5 * smoothstep(u, 0.4, 3.4) + 25 * smoothstep(u, 3.5, 7.8);
  const angle = 0.42 * smoothstep(u, 0.4, 2.4) + 1.9 * smoothstep(u, 2, 5) + 0.17 * Math.max(0, u - 3.4);
  const y = lerp(JAW.y, 5.6, smoothstep(u, 0.5, 3)) + 1.6 * smoothstep(u, 4, 7) + 0.7 * Math.sin(u * 0.5);
  return new THREE.Vector3(EYE.x + Math.sin(angle) * far, y, EYE.z + Math.cos(angle) * far);
}

function turnTo(root: THREE.Object3D, at: (t: number) => THREE.Vector3, t: number, roll = 0) {
  const go = at(t + 0.05).sub(at(t)).normalize();
  const side = new THREE.Vector3().crossVectors(go, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(side, go);
  root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(go, up, side));
  root.rotateX(roll);
  root.position.copy(at(t));
}

export function createAwake(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const rnd = seeded(8);
  const dot = softDot();
  const [dark, bright] = [new THREE.Color('#0d1440'), new THREE.Color('#175a8e')];
  const water = dark.clone();
  scene.background = water;
  const fog = new THREE.Fog(water, 14, 72);
  scene.fog = fog;
  const sky = new THREE.HemisphereLight('#a9c4ff', '#2a2f70', 1.7);
  const top = new THREE.DirectionalLight('#d8ecff', 2);
  top.position.set(4, 20, 6);
  const front = new THREE.DirectionalLight('#9fe8ff', 0);
  scene.add(sky, top, front, front.target);
  const floor = makeFloor(ground, { a: '#5a6a9c', b: '#36447c', light: '#79c4ff' }, rnd);
  floor.mesh.scale.set(1.7, 1, 1.7);
  floor.mesh.position.z = -14;
  const jaw = makeJawBones();
  const { root: ship } = makeShip(rnd, dot);
  ship.position.set(21, -0.6, -42);
  ship.rotation.y = 0.9;
  const rocks = new THREE.InstancedMesh(makeRockShape(3), new THREE.MeshStandardMaterial({ color: '#46538c', roughness: 0.95 }), 34);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 34; i++) {
    const [a, far, size] = [rnd() * 6.283, 41 + rnd() * 13, 1.4 + rnd() * 4.4];
    rocks.setMatrixAt(i, m.makeRotationY(rnd() * 6).scale(new THREE.Vector3(size, size * 1.3, size)).setPosition(EYE.x + Math.cos(a) * far, -0.4, EYE.z + Math.sin(a) * far));
  }
  const motes = makePuffs({ count: 260, size: 0.22, color: '#9fdcff', opacity: 0.7 }, dot, rnd);
  motes.update(([a, b, c]) => [(a - 0.5) * 60, b * 16, lerp(42, -58, c)]);
  const burst = makePuffs({ count: 260, size: 1.1, color: '#8ff0ff', opacity: 1 }, dot, rnd);
  burst.material.blending = THREE.AdditiveBlending;
  const bubbles = makePuffs({ count: 60, size: 0.16, color: '#dff4ff', opacity: 0.75 }, dot, rnd);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: '#5fe0ff', opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glow.position.copy(JAW);
  glow.scale.setScalar(17);
  const small = makeBig();
  small.root.scale.setScalar(1.45);
  const mega = makeMegalodon();
  const orcas = [0, 1, 2].map((i) => {
    const fish = makeOrca();
    fish.root.scale.setScalar(1.55);
    return { fish, mark: makeMark(), i };
  });
  scene.add(floor.mesh, jaw.mesh, ship, rocks, motes.mesh, burst.mesh, bubbles.mesh, glow, small.root, mega.root);
  for (const { fish, mark } of orcas) scene.add(fish.root, mark.root);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 160);
  const look = new THREE.Vector3();
  let t = 0;

  const view = {
    camera,
    scene,
    update(dt: number): { flash: number; ended: boolean } {
      t += dt;
      const awake = t >= T.flash;
      const u = t - T.flash;
      floor.update(t);
      water.copy(dark).lerp(bright, 0.75 * smoothstep(u, 0, 4));
      fog.color.copy(water);
      const near = smoothstep(t, 1.6, T.flash);
      jaw.material.emissiveIntensity = awake ? Math.max(0, 1 - u * 0.5) : 0.75 * near * (0.8 + 0.2 * Math.sin(t * 9));
      glow.material.opacity = awake ? Math.max(0, 0.9 - u * 0.6) : 0.75 * near;
      small.root.visible = !awake;
      mega.root.visible = awake;
      burst.mesh.visible = awake && u < 3;
      bubbles.mesh.visible = !awake;
      if (!awake) {
        const at = diveAt(t);
        turnTo(small.root, diveAt, t);
        small.setPose({ beat: t * (1.3 + t * 0.25), turn: 0, amp: 0.2 });
        bubbles.update(([a, b, c, d]) => {
          const k = (t * (0.8 + d) + a) % 1;
          return [at.x + (b - 0.5) * (1 + k * 2), at.y + (c - 0.5) * 0.8 + k * 2.2, at.z + 1.2 + k * 3];
        });
        camera.position.set(at.x + 2.4 * (1 - near), at.y + 1.8 - 0.4 * near, at.z + 6.8);
        look.set(at.x, lerp(at.y - 0.6, JAW.y + 0.2, near), at.z - 6);
      } else {
        const grow = smoothstep(u, 0, 1.3);
        const at = hugeAt(t);
        turnTo(mega.root, hugeAt, t, -0.22 * smoothstep(u, 2, 3.2) * (1 - 0.6 * smoothstep(u, 5, 7)));
        mega.root.scale.setScalar(lerp(1.6, HUGE, grow));
        mega.setPose({ beat: u * 0.62, turn: 0, amp: 0.17 });
        const bite = smoothstep(u, 0.5, 1.5) * (1 - smoothstep(u, 2.7, 3.3));
        mega.setMouth(Math.max(bite, 0.12 + 0.06 * Math.sin(u)));
        front.intensity = 2.2;
        front.position.copy(EYE).setY(9);
        front.target.position.copy(at);
        burst.material.opacity = 1 - smoothstep(u, 0.8, 3);
        burst.update(([a, b, c, d]) => {
          const [angle, high, far] = [a * 6.283, (b - 0.5) * 2.6, (3 + c * 15) * (1 - Math.exp(-u * 1.5))];
          return [JAW.x + Math.cos(angle) * Math.cos(high) * far, JAW.y + Math.sin(high) * far * 0.8, JAW.z + Math.sin(angle) * Math.cos(high) * far + d];
        });
        // すぐ近くを通るときは、重さで画面がゆれる
        const shake = 0.13 * smoothstep(u, 2, 3.2) * (1 - smoothstep(u, 3.6, 4.8));
        camera.position.set(EYE.x + shake * Math.sin(t * 41), EYE.y + shake * Math.sin(t * 53), EYE.z);
        const lead = 0.95 * smoothstep(u, 4.2, 6.5);
        look.lerp(hugeAt(t + lead), 1 - Math.exp(-dt * 9));
        if (u < 0.1) look.copy(at);
      }
      // シャチは、メガロドンの前を逃げていく
      for (const { fish, mark, i } of orcas) {
        const shown = u > 4.4;
        fish.root.visible = shown;
        mark.root.visible = shown;
        if (!shown) continue;
        const ahead = (at: number) => {
          const p = hugeAt(at + 1.75 + i * 0.3 + 0.12 * Math.sin(at * 1.1 + i * 2) + 2 * Math.exp(-(at - T.flash - 4.4) * 0.9));
          return p.add(new THREE.Vector3(0, [-3, 3.2, 0.2][i] ?? 0, 0));
        };
        turnTo(fish.root, ahead, t);
        fish.setPose({ beat: t * 2.1 + i * 0.3, turn: 0, amp: 0.24 });
        const { x, y, z } = fish.root.position;
        mark.show('seen', { x, y, z });
      }
      camera.lookAt(look);
      const flash = t < T.flash ? smoothstep(t, T.flash - 0.35, T.flash) : 1 - smoothstep(u, 0.1, 0.9);
      return { flash, ended: t >= T.end };
    },
    render: () => renderer.render(scene, camera),
    resize: () => fitToWindow(renderer, camera),
  };
  view.resize();
  view.update(0);
  return view;
}
