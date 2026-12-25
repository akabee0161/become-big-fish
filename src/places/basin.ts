import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { disposeTree } from '../graphics/dispose';
import { seeded } from '../rules/rnd';
import type { Layout, Rnd } from '../rules/types';
import {
  type PlaceView,
  makeFloor,
  makeMotes,
  makeRocks,
  makeSun,
  makeSurface,
  makeWeeds,
} from './common';
import { groundHeight } from './layout';

const FLOOR = { a: '#66758c', b: '#435470', light: '#9fc4f0' } as const;
const ROCKS = ['#55617a', '#454f66', '#6b7488'] as const;
/** 滝が落ちる所。門の奥の岸 */
const FALLS = { radius: 25, halfAngle: 0.42, height: 8 } as const;

function paint(size: [number, number], draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = size;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D の描画ができません');
  draw(g);
  return new THREE.CanvasTexture(canvas);
}

/** 落ちる水の筋。上下がつながる */
function streaks(): THREE.CanvasTexture {
  const rnd = seeded(5);
  const [w, h] = [256, 256];
  const texture = paint([w, h], (g) => {
    g.fillStyle = 'rgba(190,226,250,.5)';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#fff';
    g.lineCap = 'round';
    for (let i = 0; i < 130; i++) {
      const [x, y, length] = [rnd() * w, rnd() * h, 40 + rnd() * 120];
      g.globalAlpha = 0.25 + rnd() * 0.6;
      g.lineWidth = 1 + rnd() * 5;
      for (const shift of [0, -h]) {
        g.beginPath();
        g.moveTo(x, y + shift);
        g.lineTo(x, y + shift + length);
        g.stroke();
      }
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 1);
  return texture;
}

const softDot = () =>
  paint([32, 32], (g) => {
    const shade = g.createRadialGradient(16, 16, 1, 16, 16, 15);
    shade.addColorStop(0, 'rgba(255,255,255,1)');
    shade.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = shade;
    g.fillRect(0, 0, 32, 32);
  });

/** 門の奥に落ちる滝と、白い泡 */
function makeFalls(rnd: Rnd) {
  const { radius, halfAngle, height } = FALLS;
  const map = streaks();
  const curtain = new THREE.Mesh(
    // CylinderGeometry の角度は +z から始まる。+x の方を中心にする
    new THREE.CylinderGeometry(
      radius,
      radius,
      height,
      20,
      1,
      true,
      Math.PI / 2 - halfAngle,
      halfAngle * 2,
    ).translate(0, height / 2 - 1, 0),
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    }),
  );
  const count = 90;
  const seeds = Array.from({ length: count }, () => ({
    angle: (rnd() - 0.5) * 2.2 * halfAngle,
    depth: rnd(),
    phase: rnd(),
    speed: 0.25 + rnd() * 0.3,
  }));
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const foam = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', position),
    new THREE.PointsMaterial({
      map: softDot(),
      size: 2.4,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      fog: false,
    }),
  );
  foam.frustumCulled = false;
  return {
    meshes: [curtain, foam],
    update(time: number) {
      map.offset.y = time * 0.9;
      seeds.forEach(({ angle, depth, phase, speed }, i) => {
        const age = (time * speed + phase) % 1;
        const far = radius - 0.3 - depth * 1.2 - age * 1.8;
        const y = 0.3 + Math.sin(age * Math.PI) * (1 + depth * 2);
        position.setXYZ(i, Math.cos(angle) * far, y, Math.sin(angle) * far);
      });
      position.needsUpdate = true;
    },
  };
}

/** 水面から差し込む光の筋。縁がぼけた板を 3 枚交差させる */
function makeShafts(rnd: Rnd) {
  const spots = Array.from({ length: 9 }, () => {
    const angle = rnd() * Math.PI * 2;
    const far = 5 + rnd() * 14;
    return { x: Math.cos(angle) * far, z: Math.sin(angle) * far, size: 0.7 + rnd() * 0.9 };
  });
  const material = new THREE.MeshBasicMaterial({
    map: softDot(),
    color: '#ffeeb0',
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(
    mergeGeometries(
      [0, 1, 2].map((i) => new THREE.PlaneGeometry(3, 11).rotateY((i * Math.PI) / 3)),
    ).rotateZ(0.22),
    material,
    spots.length,
  );
  const matrix = new THREE.Matrix4();
  spots.forEach(({ x, z, size }, i) => {
    mesh.setMatrixAt(i, matrix.makeScale(size, 1, size).setPosition(x, 3.2, z));
  });
  return {
    mesh,
    update: (time: number) => {
      material.opacity = 0.16 + 0.04 * Math.sin(time * 0.8);
    },
  };
}

/** 滝つぼ。深い青の水、大きな岩、門の奥の滝。背の高い物は岸に寄せ、中を広く空ける */
export function makeBasin(layout: Layout, rnd: Rnd): PlaceView {
  const root = new THREE.Group();
  const floor = makeFloor(groundHeight, FLOOR, rnd);
  const surface = makeSurface('#9cc8ea', '#4a7eb0');
  const weeds = makeWeeds([], groundHeight, { shade: '#2f5a6a', clumps: 14 }, rnd);
  const motes = makeMotes(rnd, { color: '#e6f4ff', size: 0.05 });
  const falls = makeFalls(rnd);
  const shafts = makeShafts(rnd);
  const sun = makeSun();
  root.add(floor.mesh, surface.mesh, makeRocks(layout, ROCKS, rnd), ...weeds.meshes, motes.mesh);
  root.add(...falls.meshes, shafts.mesh, ...sun.lights);
  return {
    root,
    water: new THREE.Color('#3d6c9c'),
    groundAt: groundHeight,
    update(time, center) {
      floor.update(time);
      surface.update(time);
      weeds.update(time);
      motes.update(time, center);
      falls.update(time);
      shafts.update(time);
      sun.update(center);
    },
    dispose: () => disposeTree(root),
  };
}
