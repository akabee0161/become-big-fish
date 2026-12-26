// 暗い深い海 3 か所。青い谷・沈没船・光る生き物の深海
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { softDot } from '../../src/graphics/soft-dot';
import { colored } from '../../src/models/sea-fish-shape';
import { makeFloor, makeMotes, makeRockShape, makeRocks, makeSun } from '../../src/places/common';
import type { Hide, Layout, Rnd, Rock } from '../../src/rules/types';

const LOOKS = {
  valley: { water: '#0f5488', a: '#6f94a4', b: '#41708c', light: '#9fe4ff', ray: '#a8e4ff', rays: 0.2, rocks: ['#4d6f85', '#3f5f78', '#5d7f90'], sky: ['#bfe6ff', '#2c5c80', 2.1], sun: ['#d6f2ff', 2.4], glow: ['#54e0d0', '#ffd27a'], jelly: 0 },
  wreck: { water: '#0c4450', a: '#587469', b: '#30524c', light: '#8ff0d8', ray: '#8fe8d8', rays: 0.13, rocks: ['#45665f', '#385650', '#58756a'], sky: ['#b4eee0', '#27504c', 1.9], sun: ['#d2fff0', 2.2], glow: ['#62f0b8', '#ffc86a'], jelly: 6 },
  abyss: { water: '#171c55', a: '#474989', b: '#292a5c', light: '#8f7cff', ray: '#8e9cff', rays: 0.06, rocks: ['#3d4080', '#33356e', '#4a4a8c'], sky: ['#b9c0ff', '#3a2f78', 2.1], sun: ['#dfe2ff', 2.1], glow: ['#5cf2ff', '#ff6ad0'], jelly: 44 },
} as const;
export type DeepLook = keyof typeof LOOKS;

/** 谷。まわりは、深みへ落ちていく */
export function deepGround(x: number, z: number): number {
  const dunes = 0.3 * Math.sin(x * 0.28 + z * 0.17) + 0.16 * Math.sin(z * 0.55 - x * 0.23);
  const edge = Math.max(0, Math.hypot(x, z) - 23);
  return dunes - 0.12 * edge ** 1.7;
}

/** 岩の門。x・z と向き */
const ARCHES = [
  { x: -6, z: 6.5, turn: 0.4 },
  { x: 5.5, z: 8.5, turn: -0.5 },
  { x: -7.5, z: -7, turn: 1.1 },
  { x: 11.5, z: 11, turn: 0.2 },
] as const;
/** 沈没船。bow・stern は、割れた前半分と後ろ半分の、船の中での x */
const SHIP = { x: 7.5, z: -7.2, turn: 0.22, bow: 4.6, stern: -4.6, half: 3.3, wide: 2.35 } as const;

function shipToWorld(x: number, z: number) {
  const [c, s] = [Math.cos(SHIP.turn), Math.sin(SHIP.turn)];
  return { x: SHIP.x + x * c + z * s, z: SHIP.z - x * s + z * c };
}

export function deepLayout(look: DeepLook, rnd: Rnd): Layout {
  const rocks: Rock[] = [];
  const hides: Hide[] = [];
  const withCover = look === 'wreck';
  if (withCover) {
    for (const { x, z } of ARCHES) hides.push({ x, z, r: 1.9 });
    for (const x of [SHIP.bow, SHIP.stern]) hides.push({ ...shipToWorld(x, 0), r: 2.2 });
  }
  while (rocks.length < 34) {
    const [angle, far, size] = [rnd() * Math.PI * 2, 7 + rnd() * 16, 0.35 + rnd() ** 2 * 1.5];
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    if (Math.hypot(x - 16, z) < 6 || (x > 0 && Math.abs(z) < 2.6 + size)) continue;
    if (hides.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + 1.6 + size)) continue;
    rocks.push([x, deepGround(x, z) + size * 0.2, z, size * 0.95]);
  }
  for (const s of [1, -1]) rocks.push([16, 0.8, s * 3.3, 0.5]);
  if (withCover) {
    for (const { x, z, turn } of ARCHES) {
      for (const s of [1, -1]) rocks.push([x + Math.sin(turn) * s * 2.3, 1, z + Math.cos(turn) * s * 2.3, 0.85]);
    }
    // 船の横腹。中へは、割れ目と上から入る
    for (const x of [-7, -5.6, -4.2, -2.8, 2.8, 4.2, 5.6, 7]) {
      for (const s of [1, -1]) {
        const at = shipToWorld(x, s * SHIP.wide);
        rocks.push([at.x, 0.9, at.z, 0.5]);
      }
    }
  }
  return { rocks, hides, gate: { x: 16, z: 0 } };
}

/** 形に、下から上への 2 色を塗る */
function graded(geometry: THREE.BufferGeometry, low: string, high: string) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox as THREE.Box3;
  const position = geometry.getAttribute('position');
  const [a, b, color] = [new THREE.Color(low), new THREE.Color(high), new THREE.Color()];
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    color.copy(a).lerp(b, ((position.getY(i) - min.y) / (max.y - min.y)) ** 1.6);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/** 自分で光る、枝の形の生き物 */
function makeGlowers(colors: readonly string[], rnd: Rnd, layout: Layout, dot: THREE.Texture) {
  const branch = (lean: number, turn: number, tall: number) =>
    new THREE.CylinderGeometry(0.035, 0.075, tall, 6, 3).translate(0, tall / 2, 0).rotateZ(lean).rotateY(turn);
  const shape = mergeGeometries([branch(0, 0, 1), ...[0, 1, 2, 3, 4].map((i) => branch(0.55 + 0.1 * (i % 2), i * 1.257, 0.75))]);
  const tips = [[0, 1, 0], ...[0, 1, 2, 3, 4].map((i) => {
    const lean = 0.55 + 0.1 * (i % 2);
    const v = new THREE.Vector3(0, 0.75, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), lean).applyAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.257);
    return v.toArray();
  })];
  const root = new THREE.Group();
  const materials: THREE.PointsMaterial[] = [];
  const m = new THREE.Matrix4();
  for (const color of colors) {
    const count = 34;
    const mesh = new THREE.InstancedMesh(graded(shape.clone(), '#16324a', color), new THREE.MeshBasicMaterial({ vertexColors: true }), count);
    const lights: number[] = [];
    for (let i = 0; i < count; i++) {
      let [x, z] = [0, 0];
      do {
        const [angle, far] = [rnd() * 6.283, 4 + rnd() * 19];
        [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
      } while ((x > 0 && Math.abs(z) < 1.6) || layout.hides.some((h) => Math.hypot(h.x - x, h.z - z) < h.r));
      const size = 0.45 + rnd() * 0.7;
      m.compose(new THREE.Vector3(x, deepGround(x, z) - 0.05, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6), new THREE.Vector3(size, size, size));
      mesh.setMatrixAt(i, m);
      for (const tip of tips) lights.push(...new THREE.Vector3(...(tip as [number, number, number])).applyMatrix4(m).toArray());
    }
    const material = new THREE.PointsMaterial({ map: dot, color, size: 0.5, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
    materials.push(material);
    root.add(mesh, new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lights, 3)), material));
  }
  return {
    root,
    update(time: number) {
      materials.forEach((material, i) => (material.opacity = 0.5 + 0.22 * Math.sin(time * 1.3 + i * 2)));
    },
  };
}

/** ふわふわ上下する、光るクラゲ */
function makeJellies(count: number, colors: readonly string[], rnd: Rnd) {
  const bell = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1, 0.85, 1);
  const strings = Array.from({ length: 7 }, (_, i) => {
    const [a, tall] = [i * 0.898, 1.7 + 0.5 * (i % 3)];
    return new THREE.PlaneGeometry(0.09, tall, 1, 5).translate(0, -tall / 2, 0).rotateY(a).translate(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
  });
  const mesh = new THREE.InstancedMesh(
    mergeGeometries([bell, ...strings]),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
    count,
  );
  mesh.frustumCulled = false;
  const seeds = Array.from({ length: count }, (_, i) => {
    mesh.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    const [angle, far] = [rnd() * 6.283, 5 + rnd() * 18];
    return { x: Math.cos(angle) * far, z: Math.sin(angle) * far, y: 2.6 + rnd() * 3.4, size: 0.28 + rnd() * 0.4, phase: rnd() * 6 };
  });
  const [m, turn] = [new THREE.Matrix4(), new THREE.Quaternion()];
  return {
    mesh,
    /** 自分とカメラの近くでは小さくなり、画面をふさがない */
    update(time: number, me: { x: number; z: number }) {
      seeds.forEach(({ x, y, z, size, phase }, i) => {
        const pulse = Math.sin(time * 2 + phase);
        const near = THREE.MathUtils.smoothstep(Math.hypot(x - me.x, z - me.z), 6, 8.5);
        const wide = size * near * (1 + 0.13 * pulse);
        m.compose(
          new THREE.Vector3(x + Math.sin(time * 0.2 + phase), y + 0.5 * Math.sin(time * 0.5 + phase), z + Math.cos(time * 0.17 + phase)),
          turn.setFromAxisAngle(new THREE.Vector3(1, 0, 0.3).normalize(), 0.18 * Math.sin(time * 0.6 + phase)),
          new THREE.Vector3(wide, size * near * (1 - 0.13 * pulse), wide),
        );
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** 岩の門。中に入ると、上の岩が透けて自分が見える */
function makeArches(colors: readonly string[], layout: Layout) {
  const root = new THREE.Group();
  const shape = makeRockShape(3);
  const tops = ARCHES.map(({ x, z, turn }, i) => {
    const group = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.95 });
    const rock = (at: [number, number, number], scale: [number, number, number], twist: number, own = material) => {
      const mesh = new THREE.Mesh(shape, own);
      mesh.position.set(...at);
      mesh.scale.set(...scale);
      mesh.rotation.y = twist;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    };
    rock([0, 1.1, 2.3], [1.15, 2.3, 0.85], 0.3);
    rock([0.1, 1, -2.35], [1.05, 2.2, 0.9], 1.7);
    rock([0.9, 0.2, 3], [0.8, 0.7, 0.7], 2);
    rock([-0.9, 0.2, -2.9], [0.7, 0.8, 0.8], 1);
    const top = material.clone();
    top.transparent = true;
    rock([0, 3, 0], [1.35, 0.8, 3.2], 0.05, top);
    group.position.set(x, deepGround(x, z), z);
    group.rotation.y = turn;
    root.add(group);
    return top;
  });
  return {
    root,
    update(me: { x: number; z: number }) {
      tops.forEach((top, i) => {
        const hide = layout.hides[i];
        const near = !!hide && Math.hypot(hide.x - me.x, hide.z - me.z) < hide.r + 1.6;
        top.opacity += ((near ? 0.28 : 1) - top.opacity) * 0.15;
        top.depthWrite = top.opacity > 0.9;
      });
    },
  };
}

/** 真ん中で割れて沈んだ木の船。上が開いているので、中に隠れても見える */
export function makeShip(rnd: Rnd, dot: THREE.Texture) {
  const root = new THREE.Group();
  const { half, wide } = SHIP;
  const wood = ['#7d6248', '#6a5340', '#5c5a46', '#8a7052', '#4f5f50'];
  const planks: THREE.Matrix4[] = [];
  const parts: THREE.BufferGeometry[] = [];
  const q = new THREE.Quaternion();
  for (const [middle, dir] of [[SHIP.bow, 1], [SHIP.stern, -1]] as const) {
    // out は、割れ目から先への距離（0〜1）。へさきは細く、とがる
    const widthAt = (out: number) => wide * (dir > 0 ? Math.sqrt(Math.max(0.02, 1 - out ** 3)) : 1 - 0.18 * out ** 2);
    const xAt = (out: number) => middle + dir * (out * 2 - 1) * half;
    const lift = (out: number) => (dir > 0 ? 0.9 : 0.5) * out ** 2;
    for (let i = 0; i <= 6; i++) {
      const out = i / 6;
      const r = widthAt(out);
      if (r < 0.5) continue;
      const rib = new THREE.TorusGeometry(1, 0.13 / r, 6, 18, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2).scale(1, 2.15, r);
      parts.push(colored(rib.translate(xAt(out), 2.05 + lift(out), 0), '#59452f'));
    }
    for (let i = 0; i < 6; i++) {
      for (let row = 0; row < 11; row++) {
        const [out, a] = [(i + 0.5) / 6, ((row + 0.5) / 11) * Math.PI];
        // 割れ目に近い板ほど、はがれている
        if (rnd() < 0.42 * (1 - out) + 0.05) continue;
        const r = widthAt(out);
        const at = new THREE.Vector3(xAt(out), 2.05 + lift(out) - Math.sin(a) * 2.12, Math.cos(a) * r);
        const yaw = dir > 0 ? Math.atan2(widthAt(out - 0.08) - widthAt(out + 0.08), 0.32 * half) * Math.cos(a) : 0;
        q.setFromEuler(new THREE.Euler(a - Math.PI / 2 + (rnd() - 0.5) * 0.05, yaw, (rnd() - 0.5) * 0.05, 'YXZ'));
        planks.push(new THREE.Matrix4().compose(at, q, new THREE.Vector3(1.16 + rnd() * 0.25, 0.09, 0.6)));
      }
    }
    // ふちの手すり
    for (const s of [1, -1]) {
      const curve = new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 0.9, 1].map((out) => new THREE.Vector3(xAt(out), 2.12 + lift(out), s * widthAt(out))));
      parts.push(colored(new THREE.TubeGeometry(curve, 16, 0.12, 6), '#8f7450'));
    }
  }
  const pole = (from: [number, number, number], to: [number, number, number], r: number, color: string) => {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    parts.push(colored(new THREE.CylinderGeometry(r * 0.75, r, a.distanceTo(b), 8), color).applyMatrix4(m));
  };
  pole([SHIP.bow + half, 2.9, 0], [SHIP.bow + half + 2.6, 4.2, 0], 0.13, '#7a6044'); // へさきの棒
  pole([SHIP.stern + 1.4, 0.2, -2.2], [SHIP.stern + 0.2, 6.2, -3.4], 0.2, '#6d5740'); // 傾いた帆柱
  pole([SHIP.stern + 1.9, 4.4, -3.7], [SHIP.stern - 1.2, 4.7, -2.5], 0.11, '#6d5740');
  // 船の後ろの、窓のある部屋
  const cabin = colored(new THREE.BoxGeometry(1.7, 1.7, wide * 1.45), '#6b543e').translate(SHIP.stern - half + 0.75, 3.1, 0);
  const roof = colored(new THREE.BoxGeometry(2, 0.16, wide * 1.7), '#8a6d4c').translate(SHIP.stern - half + 0.75, 4, 0);
  const frame = new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  const boards = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.95 }), planks.length);
  planks.forEach((m, i) => {
    boards.setMatrixAt(i, m);
    boards.setColorAt(i, new THREE.Color(wood[Math.floor(rnd() * wood.length)]));
  });
  // 船室は、後ろ半分に隠れている間、透けて自分が見える
  const shell = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, transparent: true });
  const room = new THREE.Mesh(mergeGeometries([cabin, roof]), shell);
  for (const mesh of [frame, boards, room]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  // 窓と、宝箱のあかり
  const warm = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true });
  const lamps: [number, number, number][] = [];
  for (const z of [-1, 0, 1]) lamps.push([SHIP.stern - half + 1.62, 3.15, z * 1.05]);
  for (const s of [1, -1]) lamps.push([SHIP.stern - half + 0.75, 3.15, s * (wide * 0.725 + 0.01)]);
  lamps.forEach((at, i) => {
    const pane = new THREE.Mesh(new THREE.CircleGeometry(0.27, 16), warm);
    pane.position.set(...at);
    pane.rotation.y = i < 3 ? Math.PI / 2 : i === 3 ? 0 : Math.PI;
    root.add(pane);
  });
  const halo = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lamps.flat(), 3)),
    new THREE.PointsMaterial({ map: dot, color: '#ffc05a', size: 2.2, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  root.add(halo);
  return {
    root,
    fade(hide: boolean) {
      shell.opacity += ((hide ? 0.22 : 1) - shell.opacity) * 0.15;
      shell.depthWrite = shell.opacity > 0.9;
      warm.opacity = shell.opacity;
      halo.material.opacity = 0.45 * shell.opacity;
    },
  };
}

/** 上から差しこむ、細く長い光 */
function makeRays(color: string, dot: THREE.Texture, rnd: Rnd) {
  const material = new THREE.MeshBasicMaterial({ map: dot, color, transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.4, 18).rotateZ(0.2), material, 12);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 12; i++) {
    const [angle, far] = [rnd() * 6.283, 7 + rnd() * 15];
    mesh.setMatrixAt(i, m.makeRotationY(rnd() * 3).setPosition(Math.cos(angle) * far, 6, Math.sin(angle) * far));
  }
  return { mesh, material };
}

export function makeDeep(look: DeepLook, layout: Layout, rnd: Rnd) {
  const c = LOOKS[look];
  const root = new THREE.Group();
  const dot = softDot();
  const floor = makeFloor(deepGround, { a: c.a, b: c.b, light: c.light }, rnd);
  floor.mesh.material.emissiveIntensity = look === 'valley' ? 0.13 : 0.08;
  const motes = makeMotes(rnd, { color: c.light, size: 0.05, count: 170 });
  const rays = makeRays(c.ray, dot, rnd);
  const glowers = makeGlowers(c.glow, rnd, layout, dot);
  const jellies = c.jelly > 0 ? makeJellies(c.jelly, c.glow, rnd) : undefined;
  const sun = makeSun();
  const [sky, light] = sun.lights as [THREE.HemisphereLight, THREE.DirectionalLight];
  sky.color.set(c.sky[0]);
  sky.groundColor.set(c.sky[1]);
  sky.intensity = c.sky[2];
  light.color.set(c.sun[0]);
  light.intensity = c.sun[1];
  root.add(floor.mesh, motes.mesh, rays.mesh, glowers.root, makeRocks(layout, c.rocks, rnd, 2), ...sun.lights);
  if (jellies) root.add(jellies.mesh);
  const arches = look === 'wreck' ? makeArches(c.rocks, layout) : undefined;
  const ship = arches ? makeShip(rnd, dot) : undefined;
  if (arches && ship) {
    ship.root.position.set(SHIP.x, 0, SHIP.z);
    ship.root.rotation.y = SHIP.turn;
    root.add(arches.root, ship.root);
  }
  const stern = shipToWorld(SHIP.stern, 0);
  return {
    root,
    water: new THREE.Color(c.water),
    update(time: number, me: { x: number; z: number }) {
      floor.update(time);
      motes.update(time, me);
      glowers.update(time);
      jellies?.update(time, me);
      arches?.update(me);
      ship?.fade(Math.hypot(stern.x - me.x, stern.z - me.z) < 4.5);
      rays.material.opacity = c.rays * (0.85 + 0.25 * Math.sin(time * 0.6));
      sun.update(me);
    },
  };
}
