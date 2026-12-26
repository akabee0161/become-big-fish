import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { disposeTree } from '../graphics/dispose';
import { type BendUniforms, bendAngle, bendAt, bendUniforms, bendable } from './bend';
import { NOSE, alongBody, analFin, bodyShape, dorsalFin, sideFin, tailFin } from './koi-shape';
import { koiSkin, useFinRow } from './koi-skin';

export interface FishPose {
  /** 尾を振った回数 */
  beat: number;
  /** 曲がる向きへの体の反り */
  turn: number;
  /** 尾の振れの大きさ */
  amp: number;
}

export interface FishModel {
  root: THREE.Group;
  setPose(pose: FishPose): void;
  /** 1 より小さいと、透けて見える */
  setOpacity(opacity: number): void;
  dispose(): void;
}

/** 絵の色にかける倍率 */
const LOOKS = { white: [5.2, 5, 5], red: [3.6, 0.62, 0.5] } as const;
type Look = keyof typeof LOOKS;

function tintOf(look: Look): THREE.Color {
  const [r, g, b] = LOOKS[look];
  return new THREE.Color().setRGB(r, g, b);
}

const COLORS = { eye: '#d8cfa6', pupil: '#1a1228', lip: '#85856d' } as const;

const SIDES = [1, -1] as const;
/** 胸びれと腹びれ。rest と swing は、付け根での傾きと振れ幅 */
const SIDE_FINS = [
  { at: 0.235, length: 0.34, y: -0.12, z: 0.125, rest: 0.5, swing: 0.22, delay: 0 },
  { at: 0.52, length: 0.2, y: -0.175, z: 0.075, rest: 0.85, swing: 0.08, delay: 1 },
] as const;

const HEAD_X = alongBody(0.1);

/** 形に 1 色を塗り、置く。色の違う小さな部品を 1 つにまとめるため */
export function painted(
  geometry: THREE.BufferGeometry,
  color: string,
  matrix: THREE.Matrix4,
): THREE.BufferGeometry {
  const { r, g, b } = new THREE.Color(color);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry.applyMatrix4(matrix);
}

export const placed = (x: number, y: number, z: number, scale: readonly [number, number, number]) =>
  new THREE.Matrix4().makeScale(...scale).setPosition(x, y, z);

export const ball = () => new THREE.SphereGeometry(1, 14, 10);

function eye(side: number): THREE.BufferGeometry[] {
  const socket = new THREE.Matrix4()
    .makeRotationY(side * 0.28)
    .setPosition(alongBody(0.105) - HEAD_X, 0.035, side * 0.108);
  const at = (z: number, scale: readonly [number, number, number]) =>
    socket.clone().multiply(placed(0, 0, z, scale));
  return [
    painted(ball(), COLORS.eye, at(0, [0.032, 0.032, 0.018])),
    painted(ball(), COLORS.pupil, at(side * 0.0125, [0.022, 0.022, 0.012])),
  ];
}

function whiskers(side: number): THREE.BufferGeometry[] {
  const kinds = [
    { dx: -0.045, dy: -0.015, length: 0.1 },
    { dx: -0.02, dy: 0.012, length: 0.055 },
  ];
  return kinds.map(({ dx, dy, length }) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.01, -length * 0.5, side * length * 0.3),
      new THREE.Vector3(-length * 0.45, -length, side * length * 0.4),
    ]);
    const z = side * (0.052 + dx * -0.3 - 0.008);
    return painted(
      new THREE.TubeGeometry(curve, 8, 0.006, 6),
      COLORS.lip,
      placed(NOSE + dx - HEAD_X, -0.07 + dy, z, [1, 1, 1]),
    );
  });
}

function mouthParts(): THREE.BufferGeometry[] {
  return [
    painted(
      new THREE.TorusGeometry(0.021, 0.011, 10, 20),
      COLORS.lip,
      new THREE.Matrix4().makeRotationY(Math.PI / 2),
    ),
    painted(ball(), COLORS.pupil, placed(0, 0, 0, [0.006, 0.016, 0.017])),
  ];
}

function makeHead(): { head: THREE.Group; mouth: THREE.Mesh } {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25 });
  const still = SIDES.flatMap((side) => [...eye(side), ...whiskers(side)]);
  const mouth = new THREE.Mesh(mergeGeometries(mouthParts()), material);
  mouth.position.set(NOSE - 0.006 - HEAD_X, -0.06, 0);
  const head = new THREE.Group();
  head.add(new THREE.Mesh(mergeGeometries(still), material), mouth);
  return { head, mouth };
}

function makeBody(look: Look, uniforms: BendUniforms): THREE.Mesh[] {
  const skin = koiSkin();
  const color = tintOf(look);
  const depth = bendable(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), uniforms);
  const fins = mergeGeometries([
    useFinRow(dorsalFin(), 0),
    useFinRow(tailFin(), 1),
    useFinRow(analFin(), 2),
  ]);
  const parts = [
    [bodyShape(), skin.body],
    [fins, skin.fins],
  ] as const;
  return parts.map(([geometry, map]) => {
    const material = new THREE.MeshStandardMaterial({
      map,
      color,
      roughness: 0.5,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, bendable(material, uniforms));
    mesh.customDepthMaterial = depth;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  });
}

/** コイを作る。鼻先が +x で、長さはおよそ 2.2 */
export function makeKoi(look: Look): FishModel {
  const uniforms = bendUniforms();
  const root = new THREE.Group();
  root.rotation.order = 'YZX';
  root.add(...makeBody(look, uniforms));

  // 波に合わせて、付け根ごと動かす部品
  const riders: { x: number; pivot: THREE.Group }[] = [];
  const ride = (x: number, pivot: THREE.Group) => {
    riders.push({ x, pivot });
    root.add(pivot);
  };

  const finMaterial = new THREE.MeshStandardMaterial({
    map: koiSkin().fins,
    color: tintOf(look),
    roughness: 0.5,
    side: THREE.DoubleSide,
  });
  const flaps: { mesh: THREE.Mesh; fin: (typeof SIDE_FINS)[number] }[] = [];
  for (const fin of SIDE_FINS) {
    const geometry = useFinRow(sideFin(fin.length), 2);
    for (const side of SIDES) {
      const mesh = new THREE.Mesh(geometry, finMaterial);
      mesh.castShadow = true;
      const holder = new THREE.Group();
      holder.position.set(0, fin.y, fin.z * side);
      holder.scale.z = side;
      holder.add(mesh);
      const pivot = new THREE.Group();
      pivot.add(holder);
      ride(alongBody(fin.at), pivot);
      flaps.push({ mesh, fin });
    }
  }
  const { head, mouth } = makeHead();
  ride(HEAD_X, head);

  return {
    root,
    setPose({ beat, turn, amp }) {
      uniforms.uBeat.value = beat;
      uniforms.uTurn.value = turn;
      uniforms.uAmp.value = amp;
      for (const { x, pivot } of riders) {
        pivot.position.set(x, 0, bendAt(uniforms, x));
        pivot.rotation.y = -bendAngle(uniforms, x);
      }
      const time = beat * 1.6;
      for (const { mesh, fin } of flaps) {
        mesh.rotation.x = fin.rest + fin.swing * Math.sin(time * 2.1 + fin.delay);
      }
      mouth.scale.y = 1 + 0.22 * Math.max(0, Math.sin(time * 1.7));
    },
    setOpacity(opacity) {
      root.traverse((part) => {
        if (!(part instanceof THREE.Mesh)) return;
        part.material.transparent = true;
        part.material.opacity = opacity;
      });
    },
    dispose: () => disposeTree(root),
  };
}
