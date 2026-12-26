import * as THREE from 'three';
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
import { groundHeight } from './layout';

const FLOOR = { a: '#8c8560', b: '#6d7350', light: '#c9d9a0' } as const;
const ROCKS = ['#7d8478', '#6a7069', '#8f8a78'] as const;

/** 浅くて明るい池。敵がいないので、隠れ場所の茂みは生やさない */
export function makePond(layout: Layout, rnd: Rnd): PlaceView {
  const root = new THREE.Group();
  const floor = makeFloor(groundHeight, FLOOR, rnd);
  const surface = makeSurface('#9fd3b4', '#5c9f88');
  const weeds = makeWeeds([], groundHeight, { shade: FLOOR.b }, rnd);
  const motes = makeMotes(rnd);
  const sun = makeSun();
  root.add(floor.mesh, surface.mesh, makeRocks(layout, ROCKS, rnd), ...weeds.meshes, motes.mesh);
  root.add(...sun.lights);
  return {
    root,
    water: new THREE.Color('#4f8f7a'),
    fog: CLEAR_WATER,
    groundAt: groundHeight,
    update(time, center) {
      floor.update(time);
      surface.update(time);
      weeds.update(time);
      motes.update(time, center);
      sun.update(center);
    },
    dispose: () => disposeTree(root),
  };
}
