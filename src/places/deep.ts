import * as THREE from 'three';
import { disposeTree } from '../graphics/dispose';
import { softDot } from '../graphics/soft-dot';
import type { Layout, Rnd } from '../rules/types';
import { makeArches } from './arches';
import { type PlaceView, makeFloor, makeMotes, makeRays, makeRocks, makeSun } from './common';
import { makeGlowers, makeJellies } from './glowing';
import { SHIP, deepGroundHeight, shipToWorld } from './layout';
import { makeShip } from './ship';

interface DeepLook {
  water: string;
  /** glow は、水底でゆれる光の強さ */
  floor: { a: string; b: string; light: string; glow: number };
  ray: { color: string; opacity: number };
  rocks: readonly string[];
  sky: { above: string; below: string; power: number };
  sun: { color: string; power: number };
  /** 光る枝とクラゲの色 */
  glowers: readonly string[];
  jellies: number;
}

const LOOKS = {
  valley: {
    water: '#0f5488',
    floor: { a: '#6f94a4', b: '#41708c', light: '#9fe4ff', glow: 0.13 },
    ray: { color: '#a8e4ff', opacity: 0.2 },
    rocks: ['#4d6f85', '#3f5f78', '#5d7f90'],
    sky: { above: '#bfe6ff', below: '#2c5c80', power: 2.1 },
    sun: { color: '#d6f2ff', power: 2.4 },
    glowers: ['#54e0d0', '#ffd27a'],
    jellies: 0,
  },
  wreck: {
    water: '#0c4450',
    floor: { a: '#587469', b: '#30524c', light: '#8ff0d8', glow: 0.08 },
    ray: { color: '#8fe8d8', opacity: 0.13 },
    rocks: ['#45665f', '#385650', '#58756a'],
    sky: { above: '#b4eee0', below: '#27504c', power: 1.9 },
    sun: { color: '#d2fff0', power: 2.2 },
    glowers: ['#62f0b8', '#ffc86a'],
    jellies: 6,
  },
  abyss: {
    water: '#171c55',
    floor: { a: '#474989', b: '#292a5c', light: '#8f7cff', glow: 0.08 },
    ray: { color: '#8e9cff', opacity: 0.06 },
    rocks: ['#3d4080', '#33356e', '#4a4a8c'],
    sky: { above: '#b9c0ff', below: '#3a2f78', power: 2.1 },
    sun: { color: '#dfe2ff', power: 2.1 },
    glowers: ['#5cf2ff', '#ff6ad0'],
    jellies: 44,
  },
} as const satisfies Record<string, DeepLook>;

/** 光の筋。水面が見えないほど深いので、沖より長い */
const RAY = { count: 12, wide: 2.4, tall: 18, lean: 0.2, near: 7, spread: 15, y: 6 } as const;
/** 水底のますの数。まわりの物が多いので、ほかの場所（80）より粗くする */
const FLOOR_CELLS = 72;
/** 船の後ろ半分の真ん中からこの距離に入ると、船室が透け始める */
const CABIN_FADE = 4.5;

function makeLights({ sky, sun }: DeepLook) {
  const lights = makeSun();
  lights.sky.color.set(sky.above);
  lights.sky.groundColor.set(sky.below);
  lights.sky.intensity = sky.power;
  lights.sun.color.set(sun.color);
  lights.sun.intensity = sun.power;
  return lights;
}

/** 岩の門と沈没船。魚が隠れると、その上が透ける */
function makeCovers(rocks: readonly string[], dot: THREE.Texture, rnd: Rnd) {
  const arches = makeArches(rocks);
  const ship = makeShip(rnd, dot);
  ship.root.position.set(SHIP.x, 0, SHIP.z);
  ship.root.rotation.y = SHIP.turn;
  const stern = shipToWorld(SHIP.stern, 0);
  return {
    roots: [arches.root, ship.root],
    fade(hider: { x: number; z: number }, dt: number) {
      arches.fade(hider, dt);
      ship.fade(Math.hypot(stern.x - hider.x, stern.z - hider.z) < CABIN_FADE, dt);
    },
  };
}

/** 暗い深い海。水面は見えない */
export function makeDeep(place: keyof typeof LOOKS): (layout: Layout, rnd: Rnd) => PlaceView {
  const look: DeepLook = LOOKS[place];
  return (layout, rnd) => {
    const root = new THREE.Group();
    const dot = softDot();
    const floor = makeFloor(deepGroundHeight, look.floor, rnd, FLOOR_CELLS);
    floor.mesh.material.emissiveIntensity = look.floor.glow;
    const motes = makeMotes(rnd, { color: look.floor.light, size: 0.05, count: 170 });
    const rays = makeRays(look.ray.color, dot, RAY, rnd);
    const glowers = makeGlowers(look.glowers, layout, dot, rnd);
    const jellies = look.jellies > 0 ? makeJellies(look.jellies, look.glowers, rnd) : undefined;
    const sun = makeLights(look);
    root.add(floor.mesh, motes.mesh, rays.mesh, glowers.root);
    root.add(makeRocks(layout, look.rocks, rnd, 2), ...sun.lights);
    if (jellies) root.add(jellies.mesh);
    const covers = place === 'wreck' ? makeCovers(look.rocks, dot, rnd) : undefined;
    if (covers) root.add(...covers.roots);
    let last = 0;
    return {
      root,
      water: new THREE.Color(look.water),
      fog: { near: 13, far: 44 },
      groundAt: deepGroundHeight,
      update(time, center, hider = center) {
        floor.update(time);
        motes.update(time, center);
        glowers.update(time);
        jellies?.update(time, center);
        covers?.fade(hider, time - last);
        last = time;
        rays.material.opacity = look.ray.opacity * (0.85 + 0.25 * Math.sin(time * 0.6));
        sun.update(center);
      },
      dispose: () => disposeTree(root),
    };
  };
}
