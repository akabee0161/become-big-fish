import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { colored } from '../models/sea-fish-shape';
import { makeRockShape } from './common';
import { fadeTo } from './fade';
import { ARCHES, deepGroundHeight } from './layout';

type Triple = readonly [x: number, y: number, z: number];

/** 柱 2 本と、足元の石 2 つ。turn は石の向き */
const FEET: readonly { at: Triple; size: Triple; turn: number }[] = [
  { at: [0, 1.1, 2.3], size: [1.15, 2.3, 0.85], turn: 0.3 },
  { at: [0.1, 1, -2.35], size: [1.05, 2.2, 0.9], turn: 1.7 },
  { at: [0.9, 0.2, 3], size: [0.8, 0.7, 0.7], turn: 2 },
  { at: [-0.9, 0.2, -2.9], size: [0.7, 0.8, 0.8], turn: 1 },
];
const TOP = { at: [0, 3, 0], size: [1.35, 0.8, 3.2], turn: 0.05 } as const;
/** 隠れている間の、上の岩の濃さ */
const CLEAR = 0.28;
/** 門の真ん中からこの距離に入ると透け始める。隠れ場所の半径より少し広い */
const FADE_DISTANCE = 3.5;

function placeOf({ at, size, turn }: { at: Triple; size: Triple; turn: number }): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)),
    new THREE.Vector3(...size),
  );
}

/** 岩の門。中に入ると、上の岩が透けて魚が見える */
export function makeArches(colors: readonly string[]): {
  root: THREE.Group;
  /** hider は、隠れ場所に入る魚の位置 */
  fade(hider: { x: number; z: number }, dt: number): void;
} {
  const root = new THREE.Group();
  const shape = makeRockShape(2);
  const colorOf = (i: number) => colors[i % colors.length] ?? '#ffffff';
  const standAt = ({ x, z, turn }: (typeof ARCHES)[number]) =>
    new THREE.Matrix4().makeRotationY(turn).setPosition(x, deepGroundHeight(x, z), z);
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };

  const feet = ARCHES.flatMap((arch, i) =>
    FEET.map((foot) =>
      colored(shape.clone(), colorOf(i)).applyMatrix4(standAt(arch).multiply(placeOf(foot))),
    ),
  );
  add(
    mergeGeometries(feet),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
  );
  const tops = ARCHES.map((arch, i) => {
    const material = new THREE.MeshStandardMaterial({
      color: colorOf(i),
      roughness: 0.95,
      transparent: true,
    });
    const mesh = add(shape, material);
    mesh.applyMatrix4(standAt(arch).multiply(placeOf(TOP)));
    return { arch, material };
  });
  return {
    root,
    fade(hider, dt) {
      for (const { arch, material } of tops) {
        const isHiding = Math.hypot(arch.x - hider.x, arch.z - hider.z) < FADE_DISTANCE;
        fadeTo(material, isHiding ? CLEAR : 1, dt);
      }
    },
  };
}
