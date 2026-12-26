import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { disposeTree } from '../graphics/dispose';
import { type BendUniforms, bendAngle, bendAt, bendUniforms, bendable } from './bend';
import { type FishModel, ball, painted, placed } from './koi';
import { NOSE, type Ring, ringAt, sheet, tube } from './koi-shape';

/** 背（0）から腹（1）への色 */
export type Rows = readonly (readonly [at: number, color: string])[];

/** 沖の魚の体つき。tail は尾の付け根の x、stiff は体の硬さ */
export interface BodyPlan {
  rings: readonly Ring[];
  tail: number;
  stiff: number;
}

/** 左右に付くひれ。at は鼻先からの割合、tilt は付け根での傾き */
export interface Wing {
  at: number;
  y: number;
  z: number;
  tilt: number;
  geometry: THREE.BufferGeometry;
}

export interface SeaFishParts {
  plan: BodyPlan;
  skin: THREE.Texture;
  /** 体と一緒に波打つひれ。色を塗った形で渡す */
  fins: THREE.BufferGeometry[];
  wings: Wing[];
  eye: { at: number; y: number; z: number; size: number; white: string };
  /** 自分で光る色 */
  glow?: string;
}

const SIDES = [1, -1] as const;
const PUPIL = '#0b0d14';
const STILL = new THREE.Matrix4();

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 形に 1 色を塗る */
export const colored = (geometry: THREE.BufferGeometry, color: string) =>
  painted(geometry, color, STILL);

/** 鼻先からの割合 → x */
export const along = (plan: BodyPlan, at: number) => NOSE + (plan.tail - NOSE) * at;

/** 体の筒。slices は、鼻先から尾までの輪切りの数 */
export function bodyShape(plan: BodyPlan, slices = 54): THREE.BufferGeometry {
  const last = plan.rings.at(-1)?.[0] ?? 1;
  return tube(slices, last, (at, up, side) => [
    along(plan, at),
    up * ringAt(plan.rings, at, up > 0 ? 1 : 2),
    side * ringAt(plan.rings, at, 3),
  ]);
}

interface SickleShape {
  /** 付け根の始めと終わり（鼻先からの割合） */
  from: number;
  to: number;
  height: number;
  /** 先が後ろへ流れる長さ */
  sweep: number;
}

/** 鎌の形のひれ。side が 1 なら背、-1 なら腹に付く */
export function sickle(
  plan: BodyPlan,
  side: 1 | -1,
  { from, to, height, sweep }: SickleShape,
): THREE.BufferGeometry {
  return sheet(6, 6, (u, v) => {
    const base = ringAt(plan.rings, lerp(from, to, u), side > 0 ? 1 : 2) - 0.02;
    const front = along(plan, from) - sweep * v ** 1.4;
    const width = (along(plan, from) - along(plan, to)) * (1 - v) ** 0.75 + 0.008;
    return [front - u * width, side * (base * (1 - v * 0.3) + height * v), 0];
  });
}

/** 三日月形の尾びれの、上下どちらかの先。height は長さ、back は後ろへの流れ */
interface TailTip {
  height: number;
  back: number;
}

export function crescent(
  plan: BodyPlan,
  up: TailTip,
  down: TailTip,
  width: number,
): THREE.BufferGeometry {
  return sheet(28, 4, (u, v) => {
    const side = 1 - 2 * u;
    const edge = Math.abs(side);
    const { height, back } = side > 0 ? up : down;
    const front = plan.tail + 0.05 - back * edge ** 1.3;
    return [front - v * (width * (1 - edge ** 1.6) + 0.012), side * height, 0];
  });
}

/** 横へ張り出すひれ */
export const wing = (length: number, width: number, sweep: number) =>
  sheet(6, 6, (u, v) => [
    -sweep * v ** 1.3 - u * width * (1 - v) ** 0.7,
    -0.05 * v * v,
    length * v,
  ]);

/** 目。白目・黒目・光 */
function makeEyes({ y, z, size, white }: SeaFishParts['eye']): THREE.BufferGeometry {
  const parts = SIDES.flatMap((side) => {
    const at = (x: number, up: number, out: number, scale: [number, number, number]) =>
      placed(x, y + up, side * (z + out), scale);
    const light = size * 0.17;
    return [
      painted(ball(), white, at(0, 0, 0, [size, size, size * 0.5])),
      painted(ball(), PUPIL, at(0.003, 0, size * 0.32, [size * 0.62, size * 0.62, size * 0.35])),
      painted(
        ball(),
        '#ffffff',
        at(size * 0.25, size * 0.28, size * 0.6, [light, light, size * 0.1]),
      ),
    ];
  });
  return mergeGeometries(parts);
}

function makeMaterials({ skin, glow }: SeaFishParts) {
  const common = {
    side: THREE.DoubleSide,
    // 透けている間も、面を 1 回だけ描く
    forceSinglePass: true,
    ...(glow ? { emissive: glow, emissiveIntensity: 0.55 } : {}),
  };
  return {
    body: new THREE.MeshStandardMaterial({ map: skin, roughness: 0.38, ...common }),
    fins: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, ...common }),
    /** 波打たない、左右のひれと目 */
    still: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, ...common }),
  };
}

/** 泳ぎの波と影が付く部品 */
export function bendingMesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  depth: THREE.Material,
  uniforms: BendUniforms,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, bendable(material, uniforms));
  mesh.customDepthMaterial = depth;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** 部品を組み立てる。鼻先が +x で、長さはおよそ 2.2 */
export function assemble(parts: SeaFishParts): FishModel {
  const { plan, fins, wings, eye } = parts;
  const uniforms = bendUniforms(plan.stiff);
  const materials = makeMaterials(parts);
  const depth = bendable(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), uniforms);
  const root = new THREE.Group();
  root.rotation.order = 'YZX';
  root.add(bendingMesh(bodyShape(plan), materials.body, depth, uniforms));
  root.add(bendingMesh(mergeGeometries(fins), materials.fins, depth, uniforms));

  // 波に合わせて、付け根ごと動かす部品
  const riders: { x: number; pivot: THREE.Group }[] = [];
  const ride = (at: number, part: THREE.Object3D) => {
    const pivot = new THREE.Group();
    pivot.add(part);
    riders.push({ x: along(plan, at), pivot });
    root.add(pivot);
  };
  const flaps: { mesh: THREE.Mesh; tilt: number }[] = [];
  for (const { at, y, z, tilt, geometry } of wings) {
    for (const side of SIDES) {
      const mesh = new THREE.Mesh(geometry, materials.still);
      mesh.castShadow = true;
      const holder = new THREE.Group();
      holder.position.set(0, y, z * side);
      holder.scale.z = side;
      holder.add(mesh);
      ride(at, holder);
      flaps.push({ mesh, tilt });
    }
  }
  ride(eye.at, new THREE.Mesh(makeEyes(eye), materials.still));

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
      for (const { mesh, tilt } of flaps) {
        mesh.rotation.x = tilt + 0.07 * Math.sin(beat * 2.4) + Math.abs(turn) * 0.4;
      }
    },
    setOpacity(opacity) {
      for (const material of Object.values(materials)) {
        material.transparent = true;
        material.opacity = opacity;
      }
    },
    dispose: () => disposeTree(root),
  };
}

/** 体の絵に、背（0）から腹（1）への色を塗る */
export function shadeRows(
  g: CanvasRenderingContext2D,
  width: number,
  height: number,
  rows: Rows,
): void {
  const shade = g.createLinearGradient(0, 0, 0, height);
  for (const [at, color] of rows) shade.addColorStop(at, color);
  g.fillStyle = shade;
  g.fillRect(0, 0, width, height);
}
