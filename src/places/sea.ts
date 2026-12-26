import * as THREE from 'three';
import { disposeTree } from '../graphics/dispose';
import { softDot } from '../graphics/soft-dot';
import type { Layout, Rnd } from '../rules/types';
import {
  CLEAR_WATER,
  type PlaceView,
  makeFloor,
  makeMotes,
  makeRays,
  makeRocks,
  makeSun,
  makeSurface,
} from './common';
import { seaGroundHeight } from './layout';

const LOOKS = {
  morning: {
    water: '#2f9cc9',
    surface: { bright: '#c4f4ff', dark: '#3aa6d2' },
    floor: { a: '#cbb98a', b: '#8fae9a', light: '#d9fbff' },
    ray: '#eaffff',
    rocks: ['#7f8f8c', '#6c807f', '#94998a'],
  },
  day: {
    water: '#17618f',
    surface: { bright: '#8fd4f2', dark: '#1f6f9e' },
    floor: { a: '#7e9a90', b: '#4a7a88', light: '#a9e6ff' },
    ray: '#bfeaff',
    rocks: ['#51707a', '#456069', '#64808a'],
  },
  evening: {
    water: '#6b4b78',
    surface: { bright: '#ffd08a', dark: '#e0705a' },
    floor: { a: '#a9806a', b: '#6f5670', light: '#ffc890' },
    ray: '#ffb46a',
    rocks: ['#6e5664', '#5a4a5c', '#806270'],
  },
} as const;
const RAY = { count: 14, wide: 2.6, tall: 13, lean: 0.25, near: 6, spread: 15, y: 3.6 } as const;

/** 沖の海。まわりは深い青へ落ちていく */
export function makeSea(look: keyof typeof LOOKS): (layout: Layout, rnd: Rnd) => PlaceView {
  const { water, surface: shine, floor: ground, ray, rocks } = LOOKS[look];
  return (layout, rnd) => {
    const root = new THREE.Group();
    const floor = makeFloor(seaGroundHeight, ground, rnd);
    const surface = makeSurface(shine.bright, shine.dark);
    const motes = makeMotes(rnd, { color: ground.light, size: 0.04 });
    const rays = makeRays(ray, softDot(), RAY, rnd);
    const sun = makeSun();
    root.add(floor.mesh, surface.mesh, motes.mesh, makeRocks(layout, rocks, rnd), rays.mesh);
    root.add(...sun.lights);
    return {
      root,
      water: new THREE.Color(water),
      fog: CLEAR_WATER,
      groundAt: seaGroundHeight,
      update(time, center) {
        floor.update(time);
        surface.update(time * 1.6);
        motes.update(time, center);
        rays.material.opacity = 0.15 + 0.05 * Math.sin(time * 0.7);
        sun.update(center);
      },
      dispose: () => disposeTree(root),
    };
  };
}
