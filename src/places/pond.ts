import * as THREE from 'three';
import { disposeTree } from '../graphics/dispose';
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

const FLOOR = { a: '#8c8560', b: '#6d7350', light: '#c9d9a0' } as const;
const ROCKS = ['#7d8478', '#6a7069', '#8f8a78'] as const;

export interface PondLook {
  water: string;
  /** 隠れ場所の茂みを生やすか。敵のいない場面では生やさない */
  cover: boolean;
}

/** 浅くて明るい池 */
export function makePond(layout: Layout, rnd: Rnd, look: PondLook): PlaceView {
  const root = new THREE.Group();
  const floor = makeFloor(groundHeight, FLOOR, rnd);
  const surface = makeSurface('#9fd3b4', '#5c9f88');
  const weeds = makeWeeds(look.cover ? layout.hides : [], groundHeight, FLOOR.b, rnd);
  const motes = makeMotes(rnd);
  const sun = makeSun();
  root.add(floor.mesh, surface.mesh, makeRocks(layout, ROCKS, rnd), ...weeds.meshes, motes.mesh);
  root.add(...sun.lights);
  return {
    root,
    water: new THREE.Color(look.water),
    groundAt: groundHeight,
    update(time, center) {
      floor.update(time);
      surface.update(time);
      weeds.update(time);
      motes.update(center);
      sun.update(center);
    },
    dispose: () => disposeTree(root),
  };
}
