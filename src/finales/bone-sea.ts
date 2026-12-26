import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { colored } from '../models/sea-fish-shape';
import { makeFloor, makeRockShape } from '../places/common';
import { makeShip } from '../places/ship';
import type { Rnd } from '../rules/types';
import { makePuffs } from './puffs';

const { lerp, smoothstep } = THREE.MathUtils;

/** あごの骨の真ん中 */
export const JAW = new THREE.Vector3(0, 3.6, 0);
/** メガロドンに変わった後の、カメラの場所 */
export const EYE = new THREE.Vector3(0, 3.2, -27);

const COLORS = {
  dark: '#0d1440',
  bright: '#175a8e',
  floor: { a: '#5a6a9c', b: '#36447c', light: '#79c4ff' },
  rock: '#46538c',
  bone: '#d9ceb0',
  tooth: '#fbf4dc',
  glow: '#5fe0ff',
} as const;
const ROCKS = 34;
/** サメが下りてくる道の、片側の幅 */
const PATH_WIDTH = 10;
const TEETH = 30;
/** くぐる前に、骨が光り始めてからの秒数 */
const GLOW_SECONDS = 3;

const groundAt = (x: number, z: number) =>
  0.35 * Math.sin(x * 0.2 + 1) * Math.cos(z * 0.17) + 0.15 * Math.sin(x * 0.7 + z * 0.4) - 0.6;

/** あごの輪の上の点。inward は、輪の内側へずらす長さ */
const jawPoint = (angle: number, inward = 0) =>
  new THREE.Vector3(
    Math.cos(angle) * (4.6 - inward),
    Math.sin(angle) * (4.1 - inward),
    0.9 * Math.sin(angle),
  );

function jawTeeth(): THREE.BufferGeometry[] {
  return Array.from({ length: TEETH }, (_, i) => ((i + 0.5) / TEETH) * Math.PI * 2)
    .filter((angle) => Math.abs(Math.sin(angle)) >= 0.2) // 口のはしには歯がない
    .map((angle) => {
      const tall = 1.35 * (0.55 + 0.45 * Math.abs(Math.sin(angle)));
      const { x, y, z } = jawPoint(angle, 0.45 + tall / 2);
      const tooth = new THREE.ConeGeometry(0.36, tall, 4)
        .rotateY(Math.PI / 4)
        .scale(1, 1, 0.45)
        .rotateZ(angle + Math.PI / 2)
        .translate(x, y, z);
      return colored(tooth, COLORS.tooth);
    });
}

/** 砂から立ち上がる、大きなあごの骨と歯 */
function makeJaw() {
  const points = Array.from({ length: 24 }, (_, i) => jawPoint((i / 24) * Math.PI * 2));
  const ring = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 90, 0.52, 9, true);
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.8,
    emissive: '#3fd8ff',
    emissiveIntensity: 0,
  });
  const mesh = new THREE.Mesh(
    mergeGeometries([colored(ring, COLORS.bone), ...jawTeeth()]),
    material,
  );
  mesh.position.copy(JAW);
  return { mesh, material };
}

/** 骨へ下りていくサメと、それを追うカメラの前を空ける */
function findRockSpot(rnd: Rnd): { x: number; z: number } {
  for (;;) {
    const [angle, far] = [rnd() * Math.PI * 2, 41 + rnd() * 13];
    const [x, z] = [EYE.x + Math.cos(angle) * far, EYE.z + Math.sin(angle) * far];
    if (z < JAW.z || Math.abs(x) > PATH_WIDTH) return { x, z };
  }
}

/** 泳ぎ回る所のまわりを囲む、大きな岩 */
function makeRockWall(rnd: Rnd): THREE.InstancedMesh {
  const material = new THREE.MeshStandardMaterial({ color: COLORS.rock, roughness: 0.95 });
  const mesh = new THREE.InstancedMesh(makeRockShape(3), material, ROCKS);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < ROCKS; i++) {
    const size = 1.4 + rnd() * 4.4;
    const { x, z } = findRockSpot(rnd);
    matrix
      .makeRotationY(rnd() * 6)
      .scale(new THREE.Vector3(size, size * 1.3, size))
      .setPosition(x, -0.4, z);
    mesh.setMatrixAt(i, matrix);
  }
  return mesh;
}

function makeSunkenShip(dot: THREE.Texture, rnd: Rnd): THREE.Group {
  const { root } = makeShip(rnd, dot);
  root.position.set(21, -0.6, -42);
  root.rotation.y = 0.9;
  return root;
}

/** 骨のまわりの、ぼんやりした光 */
function makeHalo(dot: THREE.Texture): THREE.Sprite {
  const material = new THREE.SpriteMaterial({
    map: dot,
    color: COLORS.glow,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const halo = new THREE.Sprite(material);
  halo.position.copy(JAW);
  halo.scale.setScalar(17);
  return halo;
}

function makeDrift(dot: THREE.Texture, rnd: Rnd): THREE.Points {
  const look = { count: 260, size: 0.22, color: '#9fdcff', opacity: 0.7 };
  const motes = makePuffs(look, dot, rnd);
  motes.update(([a, b, c]) => [(a - 0.5) * 60, b * 16, lerp(42, -58, c)]);
  return motes.mesh;
}

/** 巨大なあごの骨が立つ、いちばん深い海の底 */
export function makeBoneSea(scene: THREE.Scene, dot: THREE.Texture, rnd: Rnd) {
  const [dark, bright] = [new THREE.Color(COLORS.dark), new THREE.Color(COLORS.bright)];
  const water = dark.clone();
  const fog = new THREE.Fog(water, 14, 72);
  scene.background = water;
  scene.fog = fog;
  const top = new THREE.DirectionalLight('#d8ecff', 2);
  top.position.set(4, 20, 6);
  /** メガロドンの顔を照らす明かり。変わるまでは消えている */
  const front = new THREE.DirectionalLight('#9fe8ff', 0);
  front.position.copy(EYE).setY(9);
  const floor = makeFloor(groundAt, COLORS.floor, rnd);
  floor.mesh.scale.set(1.7, 1, 1.7);
  floor.mesh.position.z = -14;
  const jaw = makeJaw();
  const halo = makeHalo(dot);
  scene.add(new THREE.HemisphereLight('#a9c4ff', '#2a2f70', 1.7), top, front, front.target);
  scene.add(floor.mesh, jaw.mesh, halo, makeSunkenShip(dot, rnd));
  scene.add(makeRockWall(rnd), makeDrift(dot, rnd));

  return {
    /** since は、メガロドンに変わってからの秒数（変わる前は負）。hero は、照らす魚の位置 */
    update(time: number, since: number, hero: THREE.Vector3): void {
      floor.update(time);
      water.copy(dark).lerp(bright, 0.75 * smoothstep(since, 0, 4));
      fog.color.copy(water);
      const near = 0.75 * smoothstep(since, -GLOW_SECONDS, 0);
      const isAwake = since >= 0;
      jaw.material.emissiveIntensity = isAwake
        ? Math.max(0, 1 - since * 0.5)
        : near * (0.8 + 0.2 * Math.sin(time * 9));
      halo.material.opacity = isAwake ? Math.max(0, 0.9 - since * 0.6) : near;
      front.intensity = isAwake ? 2.2 : 0;
      front.target.position.copy(hero);
    },
  };
}
