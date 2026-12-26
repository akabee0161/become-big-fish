import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { disposeTree } from '../graphics/dispose';
import type { Layout, Rnd } from '../rules/types';
import {
  CLEAR_WATER,
  type PlaceView,
  makeFloor,
  makeMotes,
  makeRocks,
  makeSun,
  makeSurface,
  makeWeeds,
} from './common';
import { LOG, groundHeight } from './layout';

const FLOOR = {
  a: '#7c918c',
  b: '#566f70',
  light: '#a6e6e2',
  drift: { x: 0.05, y: 0.004 },
} as const;
const ROCKS = ['#8a979a', '#6f7f86', '#a09f98'] as const;
const PEBBLES = ['#b9c0b6', '#8d9a9c', '#6d7f88', '#a59a88', '#d2d2c4'] as const;
const LEAVES = ['#a9bd52', '#7f9a3c', '#8a6b3a'] as const;
/** 水の流れる速さ。向きは、門から離れる方（-x） */
const FLOW = 1.6;
const UP = new THREE.Vector3(0, 1, 0);

/** 川底の丸い小石 */
function makePebbles(rnd: Rnd): THREE.InstancedMesh {
  const geometry = new THREE.IcosahedronGeometry(1, 0);
  geometry.setAttribute('normal', geometry.getAttribute('position').clone());
  const count = 320;
  const mesh = new THREE.InstancedMesh(
    geometry,
    new THREE.MeshStandardMaterial({ roughness: 0.7 }),
    count,
  );
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const angle = rnd() * Math.PI * 2;
    const far = Math.sqrt(rnd()) * 25;
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    const size = 0.12 + rnd() ** 2 * 0.32;
    matrix.compose(
      new THREE.Vector3(x, groundHeight(x, z) + size * 0.1, z),
      new THREE.Quaternion().setFromAxisAngle(UP, rnd() * 6),
      new THREE.Vector3(size * (1 + rnd() * 0.6), size * 0.5, size),
    );
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, new THREE.Color(PEBBLES[i % PEBBLES.length]));
  }
  mesh.receiveShadow = true;
  return mesh;
}

/** 岸へ向かって横たわる倒木。枝の折れ残りと、こけの付いた色 */
function makeLog(): THREE.Mesh {
  const from = new THREE.Vector3(LOG.from.x, LOG.from.y, LOG.from.z);
  const to = new THREE.Vector3(LOG.to.x, LOG.to.y, LOG.to.z);
  const length = from.distanceTo(to) + LOG.radius;
  const trunk = new THREE.CylinderGeometry(LOG.radius * 1.1, LOG.radius * 0.85, length, 14, 6);
  const branch = (y: number, turn: number, size: number) =>
    new THREE.CylinderGeometry(0.1, 0.22, size, 7)
      .translate(0, size / 2 + LOG.radius * 0.7, 0)
      .rotateZ(Math.PI / 2 - 0.4)
      .rotateY(turn)
      .translate(0, y, 0);
  const geometry = mergeGeometries([trunk, branch(1.8, 2.4, 1.6), branch(-2.4, 3.6, 1.1)]);
  const position = geometry.getAttribute('position');
  const [bark, moss, color] = [
    new THREE.Color('#6b4d34'),
    new THREE.Color('#7f9a4a'),
    new THREE.Color(),
  ];
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const patch = Math.sin(position.getY(i) * 2.1) * Math.cos(position.getX(i) * 3 + 1);
    color.copy(bark).lerp(moss, THREE.MathUtils.clamp(patch + 0.2, 0, 0.9));
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
  );
  mesh.position.addVectors(from, to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, to.clone().sub(from).normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** 水面の近くを流れていく葉 */
function makeLeaves(rnd: Rnd) {
  const box = 34;
  const leaves = Array.from({ length: 22 }, () => ({
    x: rnd() * box,
    y: 4.7 + rnd() * 1.6,
    z: (rnd() - 0.5) * box,
    size: 0.13 + rnd() * 0.12,
    turn: rnd() * 6,
    speed: FLOW * (0.7 + rnd() * 0.6),
  }));
  const mesh = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1, 8).scale(1.7, 0.75, 1).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }),
    leaves.length,
  );
  mesh.frustumCulled = false;
  leaves.forEach((_, i) => mesh.setColorAt(i, new THREE.Color(LEAVES[i % LEAVES.length])));
  const matrix = new THREE.Matrix4();
  const tilt = new THREE.Euler();
  return {
    mesh,
    update(time: number) {
      leaves.forEach(({ x, y, z, size, turn, speed }, i) => {
        const along = THREE.MathUtils.euclideanModulo(x - time * speed, box) - box / 2;
        tilt.set(0.4 * Math.sin(time + turn), turn + time * 0.5, 0.3 * Math.cos(time * 1.3 + turn));
        matrix.compose(
          new THREE.Vector3(along, y + 0.15 * Math.sin(time * 0.9 + turn), z),
          new THREE.Quaternion().setFromEuler(tilt),
          new THREE.Vector3(size, size, size),
        );
        mesh.setMatrixAt(i, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** 青緑の川。草・葉・泡が流れにそろう。見た目だけで、コイは流されない */
export function makeRiver(layout: Layout, rnd: Rnd): PlaceView {
  const root = new THREE.Group();
  const floor = makeFloor(groundHeight, FLOOR, rnd);
  const surface = makeSurface('#a4dfe6', '#4a93a4');
  const look = { shade: '#3f7a5a', clumps: 24, lean: 0.9 };
  const weeds = makeWeeds(layout.hides, groundHeight, look, rnd);
  const bubbles = makeMotes(rnd, {
    color: '#f2ffff',
    size: 0.075,
    opacity: 0.8,
    count: 110,
    drift: FLOW * 1.5,
  });
  const leaves = makeLeaves(rnd);
  const sun = makeSun();
  root.add(floor.mesh, surface.mesh, makeRocks(layout, ROCKS, rnd, 2), makePebbles(rnd));
  root.add(makeLog(), leaves.mesh, bubbles.mesh, ...weeds.meshes, ...sun.lights);
  return {
    root,
    water: new THREE.Color('#3f8f9a'),
    fog: CLEAR_WATER,
    groundAt: groundHeight,
    update(time, center) {
      floor.update(time);
      surface.update(time);
      weeds.update(time);
      bubbles.update(time, center);
      leaves.update(time);
      sun.update(center);
    },
    dispose: () => disposeTree(root),
  };
}
