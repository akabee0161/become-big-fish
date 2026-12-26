import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { disposeTree } from '../graphics/dispose';
import { bendUniforms, bendable } from './bend';
import { type FishModel, painted, placed } from './koi';
import { paint } from './koi-skin';
import {
  type BodyPlan,
  along,
  bendingMesh,
  bodyShape,
  colored,
  crescent,
  sickle,
  wing,
} from './sea-fish-shape';

const PLAN: BodyPlan = {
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
const SIDES = [1, -1] as const;

/** あごから腹の白。わき腹で後ろ上へはね上がる */
function drawBelly(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#f7fafa';
  g.beginPath();
  g.moveTo(0, h * 0.62);
  g.bezierCurveTo(w * 0.1, h * 0.6, w * 0.2, h * 0.62, w * 0.27, h * 0.78);
  g.bezierCurveTo(w * 0.34, h * 0.9, w * 0.42, h * 0.86, w * 0.5, h * 0.78);
  g.bezierCurveTo(w * 0.57, h * 0.68, w * 0.63, h * 0.5, w * 0.74, h * 0.5);
  g.bezierCurveTo(w * 0.7, h * 0.62, w * 0.68, h * 0.78, w * 0.76, h);
  g.lineTo(0, h);
  g.fill();
}

/** 目の後ろの白と、背びれの後ろの灰色 */
function drawPatches(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.beginPath();
  g.ellipse(w * 0.185, h * 0.37, w * 0.05, h * 0.065, 0.12, 0, 7);
  g.fill();
  g.fillStyle = '#76828e';
  g.beginPath();
  g.ellipse(w * 0.6, h * 0.1, w * 0.055, h * 0.13, 0.3, 0, 7);
  g.fill();
}

function drawMouth(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.strokeStyle = 'rgba(30,38,50,.55)';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, h * 0.64);
  g.quadraticCurveTo(w * 0.06, h * 0.66, w * 0.115, h * 0.6);
  g.stroke();
}

let skin: THREE.CanvasTexture | undefined;
/** 全部のシャチで同じ絵を使う */
function orcaSkin(): THREE.CanvasTexture {
  const [w, h] = [1024, 512];
  skin ??= paint(w, h, (g) => {
    g.fillStyle = BLACK;
    g.fillRect(0, 0, w, h);
    drawBelly(g, w, h);
    drawPatches(g, w, h);
    drawMouth(g, w, h);
  });
  return skin;
}

const flipper = (side: number) =>
  colored(
    wing(0.36, 0.2, 0.13)
      .rotateX(0.55)
      .scale(1, 1, side)
      .translate(along(PLAN, 0.27), -0.13, side * 0.17),
    BLACK,
  );

/** 目はとても小さいので、粗い玉で足りる */
const dot = () => new THREE.SphereGeometry(1, 8, 6);

function eye(side: number): THREE.BufferGeometry[] {
  const at = (x: number, y: number, z: number, size: number) =>
    placed(along(PLAN, 0.115) + x, 0.018 + y, side * (0.147 + z), [size, size, size * 0.5]);
  return [
    painted(dot(), '#5d6a78', at(0, 0, 0, 0.026)),
    painted(dot(), '#05070b', at(0.002, 0, 0.007, 0.019)),
    painted(dot(), '#ffffff', at(0.008, 0.008, 0.015, 0.006)),
  ];
}

/** 背びれ・横向きの尾びれ・胸びれ・目 */
function partsShape(): THREE.BufferGeometry {
  const half = { height: 0.36, back: 0.22 };
  return mergeGeometries([
    colored(sickle(PLAN, 1, { from: 0.4, to: 0.55, height: 0.42, sweep: 0.2 }), BLACK),
    colored(crescent(PLAN, half, half, 0.2).rotateX(Math.PI / 2), BLACK),
    ...SIDES.map(flipper),
    ...SIDES.flatMap(eye),
  ]);
}

/** シャチ。体を上下に波打たせて泳ぐ（魚は左右）。setPose の turn は使わない */
export function makeOrca(): FishModel {
  const uniforms = bendUniforms(PLAN.stiff);
  const common = { side: THREE.DoubleSide, forceSinglePass: true } as const;
  const body = new THREE.MeshStandardMaterial({ map: orcaSkin(), roughness: 0.3, ...common });
  const parts = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, ...common });
  const depth = bendable(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), uniforms);
  // 泳ぎの波は z の向きにずれるので、体を寝かせて波を付け、外側で起こす
  const inner = new THREE.Group();
  inner.rotation.x = -Math.PI / 2;
  const lying = (geometry: THREE.BufferGeometry) => geometry.rotateX(Math.PI / 2);
  inner.add(
    bendingMesh(lying(bodyShape(PLAN, 36)), body, depth, uniforms),
    bendingMesh(lying(partsShape()), parts, depth, uniforms),
  );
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
      for (const material of [body, parts]) {
        material.transparent = true;
        material.opacity = opacity;
      }
    },
    dispose: () => disposeTree(root),
  };
}
