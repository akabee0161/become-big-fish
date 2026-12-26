// 子どものサメ・大きくなったサメ・シャチ・メガロドン
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { disposeTree } from '../../src/graphics/dispose';
import { bendUniforms, bendable } from '../../src/models/bend';
import { type FishModel, ball, painted, placed } from '../../src/models/koi';
import { ringAt, tube } from '../../src/models/koi-shape';
import { paint } from '../../src/models/koi-skin';
import { type BodyPlan, along, assemble, colored, crescent, shadeRows, sickle, wing } from '../../src/models/sea-fish-shape';

type Rows = readonly (readonly [number, string])[];

/** えらの筋と口。teeth が 0 なら、口は線だけ */
function sharkSkin(rows: Rows, teeth: number, marks?: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const [w, h] = [1024, 512];
  return paint(w, h, (g) => {
    shadeRows(g, w, h, rows);
    marks?.(g, w, h);
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(20,30,48,.7)';
    g.lineWidth = 5;
    for (let i = 0; i < 5; i++) {
      const x = w * (0.25 + i * 0.019);
      g.beginPath();
      g.moveTo(x, h * 0.42);
      g.quadraticCurveTo(x + 12, h * 0.5, x + 2, h * 0.6);
      g.stroke();
    }
    if (teeth === 0) return;
    g.fillStyle = '#6a1c28';
    g.beginPath();
    g.moveTo(w * 0.16, h * 0.62);
    g.quadraticCurveTo(w * 0.075, h * 0.76, w * 0.062, h);
    g.lineTo(w * 0.096, h);
    g.quadraticCurveTo(w * 0.108, h * 0.8, w * 0.16, h * 0.62);
    g.fill();
    g.fillStyle = '#fff';
    for (let i = 0; i < teeth; i++) {
      const t = i / teeth;
      const [x, y] = [w * (0.063 + 0.082 * t ** 1.8), h * (0.99 - 0.33 * t)];
      g.beginPath();
      g.moveTo(x - 1, y - 10);
      g.lineTo(x - 1, y + 8);
      g.lineTo(x + 15, y - 1);
      g.fill();
    }
  });
}

const KID: BodyPlan = {
  tail: -0.68,
  stiff: 0.25,
  rings: [
    [0, 0.03, 0.02, 0.045],
    [0.04, 0.12, 0.078, 0.14],
    [0.1, 0.198, 0.138, 0.208],
    [0.2, 0.266, 0.212, 0.258],
    [0.32, 0.282, 0.25, 0.264],
    [0.45, 0.242, 0.228, 0.224],
    [0.6, 0.168, 0.164, 0.154],
    [0.78, 0.08, 0.084, 0.072],
    [0.92, 0.046, 0.05, 0.04],
    [1, 0.036, 0.036, 0.026],
    [1.04, 0.012, 0.012, 0.004],
  ],
};
const BIG: BodyPlan = {
  tail: -0.95,
  stiff: 0.35,
  rings: [
    [0, 0.014, 0.012, 0.022],
    [0.04, 0.056, 0.04, 0.08],
    [0.1, 0.108, 0.078, 0.134],
    [0.2, 0.17, 0.142, 0.186],
    [0.32, 0.212, 0.188, 0.206],
    [0.45, 0.204, 0.186, 0.19],
    [0.6, 0.154, 0.146, 0.138],
    [0.78, 0.084, 0.088, 0.075],
    [0.92, 0.048, 0.052, 0.042],
    [1, 0.036, 0.036, 0.026],
    [1.04, 0.012, 0.012, 0.004],
  ],
};
const BLUE = { back: '#1f5f9c', side: '#3d8fcb', fin: '#1d5488', under: '#3a86bf' } as const;
const BLUE_ROWS: Rows = [
  [0, BLUE.back],
  [0.36, BLUE.side],
  [0.53, '#66b2dd'],
  [0.575, '#eef6f8'],
  [1, '#ffffff'],
];
let kidSkin: THREE.CanvasTexture | undefined;
let bigSkin: THREE.CanvasTexture | undefined;

/** 場面 1・2 の自分。頭と目が大きい */
export function makeKid(): FishModel {
  kidSkin ??= sharkSkin(BLUE_ROWS, 6);
  const small = { height: 0.06, sweep: 0.06 };
  return assemble({
    plan: KID,
    skin: kidSkin,
    fins: [
      colored(sickle(KID, 1, { from: 0.38, to: 0.57, height: 0.22, sweep: 0.17 }), BLUE.fin),
      colored(sickle(KID, 1, { from: 0.78, to: 0.83, ...small }), BLUE.fin),
      colored(sickle(KID, -1, { from: 0.76, to: 0.81, ...small }), BLUE.under),
      colored(crescent(KID, { height: 0.4, back: 0.38 }, { height: 0.24, back: 0.18 }, 0.19), BLUE.fin),
    ],
    wings: [
      { at: 0.35, y: -0.13, z: 0.21, tilt: 0.3, geometry: colored(wing(0.33, 0.2, 0.15), BLUE.under) },
      { at: 0.62, y: -0.1, z: 0.08, tilt: 0.5, geometry: colored(wing(0.14, 0.1, 0.08), BLUE.under) },
    ],
    eye: { at: 0.135, y: 0.05, z: 0.207, size: 0.07, white: '#f3f7f4' },
  });
}

/** 場面 3 と、最後の場面の始めの自分 */
export function makeBig(): FishModel {
  bigSkin ??= sharkSkin(BLUE_ROWS, 9);
  const small = { height: 0.07, sweep: 0.07 };
  return assemble({
    plan: BIG,
    skin: bigSkin,
    fins: [
      colored(sickle(BIG, 1, { from: 0.36, to: 0.54, height: 0.31, sweep: 0.27 }), BLUE.fin),
      colored(sickle(BIG, 1, { from: 0.78, to: 0.83, ...small }), BLUE.fin),
      colored(sickle(BIG, -1, { from: 0.76, to: 0.81, ...small }), BLUE.under),
      colored(crescent(BIG, { height: 0.47, back: 0.42 }, { height: 0.29, back: 0.2 }, 0.21), BLUE.fin),
    ],
    wings: [
      { at: 0.31, y: -0.1, z: 0.165, tilt: 0.28, geometry: colored(wing(0.5, 0.22, 0.28), BLUE.under) },
      { at: 0.62, y: -0.1, z: 0.08, tilt: 0.5, geometry: colored(wing(0.16, 0.11, 0.09), BLUE.under) },
    ],
    eye: { at: 0.12, y: 0.035, z: 0.13, size: 0.034, white: '#e6eef0' },
  });
}

const ORCA: BodyPlan = {
  tail: -0.9,
  stiff: 0.55,
  rings: [
    [0, 0.03, 0.03, 0.035],
    [0.03, 0.085, 0.075, 0.085],
    [0.1, 0.155, 0.135, 0.145],
    [0.2, 0.215, 0.2, 0.2],
    [0.35, 0.252, 0.245, 0.23],
    [0.5, 0.235, 0.235, 0.21],
    [0.65, 0.178, 0.182, 0.155],
    [0.8, 0.108, 0.112, 0.09],
    [0.92, 0.06, 0.06, 0.045],
    [1, 0.04, 0.04, 0.03],
    [1.04, 0.012, 0.012, 0.004],
  ],
};
const BLACK = '#10151f';
let orcaPaint: THREE.CanvasTexture | undefined;
function orcaSkin() {
  const [w, h] = [1024, 512];
  orcaPaint ??= paint(w, h, (g) => {
    g.fillStyle = BLACK;
    g.fillRect(0, 0, w, h);
    // あごから腹。わき腹で後ろ上へはね上がる
    g.fillStyle = '#f7fafa';
    g.beginPath();
    g.moveTo(0, h * 0.62);
    g.bezierCurveTo(w * 0.1, h * 0.6, w * 0.2, h * 0.62, w * 0.27, h * 0.78);
    g.bezierCurveTo(w * 0.34, h * 0.9, w * 0.42, h * 0.86, w * 0.5, h * 0.78);
    g.bezierCurveTo(w * 0.57, h * 0.68, w * 0.63, h * 0.5, w * 0.74, h * 0.5);
    g.bezierCurveTo(w * 0.7, h * 0.62, w * 0.68, h * 0.78, w * 0.76, h);
    g.lineTo(0, h);
    g.fill();
    // 目の後ろの白いもよう
    g.beginPath();
    g.ellipse(w * 0.185, h * 0.37, w * 0.05, h * 0.065, 0.12, 0, 7);
    g.fill();
    // 背びれの後ろの灰色
    g.fillStyle = '#76828e';
    g.beginPath();
    g.ellipse(w * 0.6, h * 0.1, w * 0.055, h * 0.13, 0.3, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(30,38,50,.55)';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, h * 0.64);
    g.quadraticCurveTo(w * 0.06, h * 0.66, w * 0.115, h * 0.6);
    g.stroke();
  });
  return orcaPaint;
}

/** シャチ。尾びれが横向きで、体を上下に波打たせて泳ぐ（魚は左右） */
export function makeOrca(): FishModel {
  const uniforms = bendUniforms(ORCA.stiff);
  const common = { side: THREE.DoubleSide, forceSinglePass: true } as const;
  const skin = new THREE.MeshStandardMaterial({ map: orcaSkin(), roughness: 0.3, ...common });
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, ...common });
  const depth = bendable(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), uniforms);
  const last = ORCA.rings.at(-1)?.[0] ?? 1;
  const body = tube(54, last, (at, up, side) => [
    along(ORCA, at),
    up * ringAt(ORCA.rings, at, up > 0 ? 1 : 2),
    side * ringAt(ORCA.rings, at, 3),
  ]);
  const flukes = crescent(ORCA, { height: 0.36, back: 0.22 }, { height: 0.36, back: 0.22 }, 0.2).rotateX(Math.PI / 2);
  const flipper = (side: number) =>
    colored(
      wing(0.36, 0.2, 0.13)
        .rotateX(0.55)
        .scale(1, 1, side)
        .translate(along(ORCA, 0.27), -0.13, side * 0.17),
      BLACK,
    );
  const eyes = [1, -1].flatMap((side) => {
    const at = (x: number, y: number, z: number, s: number) => placed(along(ORCA, 0.115) + x, 0.018 + y, side * (0.147 + z), [s, s, s * 0.5]);
    return [painted(ball(), '#5d6a78', at(0, 0, 0, 0.026)), painted(ball(), '#05070b', at(0.002, 0, 0.007, 0.019)), painted(ball(), '#ffffff', at(0.008, 0.008, 0.015, 0.006))];
  });
  const parts = mergeGeometries([
    colored(sickle(ORCA, 1, { from: 0.4, to: 0.55, height: 0.42, sweep: 0.2 }), BLACK),
    colored(flukes, BLACK),
    flipper(1),
    flipper(-1),
    ...eyes,
  ]);
  // 泳ぎの波は z の向きにずれるので、体を寝かせて波を付け、外側で起こす
  const inner = new THREE.Group();
  inner.rotation.x = -Math.PI / 2;
  for (const [geometry, material] of [[body, skin], [parts, plain]] as const) {
    const mesh = new THREE.Mesh(geometry.rotateX(Math.PI / 2), bendable(material, uniforms));
    mesh.customDepthMaterial = depth;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    inner.add(mesh);
  }
  const root = new THREE.Group();
  root.rotation.order = 'YZX';
  root.add(inner);
  return {
    root,
    setPose({ beat, amp }) {
      uniforms.uBeat.value = beat;
      uniforms.uAmp.value = amp;
    },
    setOpacity(opacity) {
      for (const material of [skin, plain]) {
        material.transparent = true;
        material.opacity = opacity;
      }
    },
    dispose: () => disposeTree(root),
  };
}

const MEGA: BodyPlan = {
  tail: -0.93,
  stiff: 0.45,
  rings: [
    [0, 0.03, 0.012, 0.045],
    [0.03, 0.092, 0.03, 0.125],
    [0.1, 0.165, 0.055, 0.19],
    [0.17, 0.215, 0.12, 0.225],
    [0.24, 0.245, 0.2, 0.248],
    [0.34, 0.265, 0.24, 0.258],
    [0.46, 0.25, 0.23, 0.236],
    [0.6, 0.19, 0.18, 0.172],
    [0.78, 0.1, 0.104, 0.092],
    [0.92, 0.056, 0.06, 0.05],
    [1, 0.042, 0.042, 0.03],
    [1.04, 0.012, 0.012, 0.004],
  ],
};
const STONE = { back: '#2c3644', side: '#566373', fin: '#28313e', under: '#4a5665', belly: '#e8e2d0' } as const;
let megaSkin: THREE.CanvasTexture | undefined;

/** 昔の戦いのきず */
function scars(g: CanvasRenderingContext2D, w: number, h: number) {
  g.strokeStyle = 'rgba(214,220,226,.6)';
  g.lineCap = 'round';
  g.lineWidth = 5;
  for (const [x, y] of [[0.36, 0.2], [0.385, 0.18], [0.41, 0.17], [0.62, 0.34], [0.64, 0.32]] as const) {
    g.beginPath();
    g.moveTo(w * x, h * y);
    g.lineTo(w * (x + 0.035), h * (y + 0.17));
    g.stroke();
  }
}

export interface Megalodon extends FishModel {
  /** 口の開き。0（閉じる）〜1 */
  setMouth(open: number): void;
}

/** 大昔の巨大ザメ。口が本当に開く */
export function makeMegalodon(): Megalodon {
  megaSkin ??= sharkSkin(
    [
      [0, STONE.back],
      [0.38, STONE.side],
      [0.54, '#76818e'],
      [0.6, STONE.belly],
      [1, '#f6f2e6'],
    ],
    0,
    scars,
  );
  const small = { height: 0.08, sweep: 0.08 };
  const fish = assemble({
    plan: MEGA,
    skin: megaSkin,
    fins: [
      colored(sickle(MEGA, 1, { from: 0.35, to: 0.56, height: 0.34, sweep: 0.26 }), STONE.fin),
      colored(sickle(MEGA, 1, { from: 0.78, to: 0.84, ...small }), STONE.fin),
      colored(sickle(MEGA, -1, { from: 0.76, to: 0.82, ...small }), STONE.under),
      colored(crescent(MEGA, { height: 0.5, back: 0.4 }, { height: 0.38, back: 0.28 }, 0.24), STONE.fin),
    ],
    wings: [
      { at: 0.33, y: -0.12, z: 0.2, tilt: 0.3, geometry: colored(wing(0.56, 0.27, 0.27), STONE.under) },
      { at: 0.62, y: -0.12, z: 0.1, tilt: 0.5, geometry: colored(wing(0.19, 0.14, 0.1), STONE.under) },
    ],
    eye: { at: 0.105, y: 0.062, z: 0.178, size: 0.026, white: '#0c1016' },
  });
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide });
  /** U の字に並ぶ歯。side が -1 なら下向き */
  const teeth = (count: number, long: number, wide: number, size: number, side: 1 | -1) =>
    Array.from({ length: count }, (_, i) => {
      const a = ((i / (count - 1)) * 2 - 1) * 1.45;
      const tall = size * (1 - 0.35 * Math.abs(a / 1.45));
      const cone = new THREE.ConeGeometry(tall * 0.42, tall, 4).scale(0.5, 1, 1).translate(0, tall / 2, 0);
      if (side < 0) cone.rotateX(Math.PI);
      cone.rotateY(-a).translate(Math.cos(a) * long, 0, Math.sin(a) * wide);
      return colored(cone, '#fffdf2');
    });
  // のどの奥
  const inside = painted(ball(), '#4b0d18', placed(0.6, -0.085, 0, [0.27, 0.075, 0.18]));
  const upper = mergeGeometries([inside.toNonIndexed(), ...teeth(17, 0.29, 0.172, 0.066, -1).map((g) => g.translate(0.56, -0.048, 0).toNonIndexed())]);
  const still = new THREE.Mesh(upper, material);
  const chin = painted(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), STONE.belly, placed(0.1, 0, 0, [0.3, 0.085, 0.185]));
  const gum = painted(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), '#7a2230', placed(0.1, -0.004, 0, [0.29, 1, 0.177]));
  const jaw = new THREE.Mesh(
    mergeGeometries([chin.toNonIndexed(), gum.toNonIndexed(), ...teeth(15, 0.27, 0.158, 0.052, 1).map((g) => g.translate(0.1, -0.006, 0).toNonIndexed())]),
    material,
  );
  jaw.castShadow = true;
  const hinge = new THREE.Group();
  hinge.position.set(0.44, -0.105, 0);
  hinge.add(jaw);
  fish.root.add(still, hinge);
  return {
    ...fish,
    setMouth(open) {
      hinge.rotation.z = -0.05 - 0.55 * open;
    },
  };
}
