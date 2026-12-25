import * as THREE from 'three';
import { disposeTree } from '../graphics/dispose';
import { makeFish } from '../models';
import type { FishModel } from '../models';
import { makePlace } from '../places';
import { makeLayout } from '../places/layout';
import type { Warmable } from '../prepare';
import { seeded } from '../rules/rnd';
import { fitToWindow } from './renderer';
import { createWarmer } from './warmer';

export interface LobbyView extends Warmable {
  /** 題ではコイだけを下の方に、選ぶ画面では 2 匹を、それぞれのボタンの所に見せる */
  setMode(mode: 'title' | 'select'): void;
  update(dt: number): void;
  render(): void;
  resize(): void;
  dispose(): void;
}

/** 魚が泳ぐ円の半径と、1 秒に進む角度 */
const CIRCLE = 3.2;
const PACE = 0.35;
/** spread は、魚をボタンの方へ離した割合。0 のとき、マグロは画面の外にいる */
const FRAMES = {
  title: { distance: 6, lookUp: 0.5, spread: 0 },
  select: { distance: 5.2, lookUp: 0.3, spread: 1 },
} as const;
/** 選ぶ画面での、題の場所からのずれ。縦画面では上下、横画面では左右。下の札をよけて、少し上げる */
const APART = { tall: { koi: 2, tuna: -0.85 }, wide: { side: 2.75, up: 0.7 } } as const;
/** マグロが泳いで入ってくる距離 */
const ENTER = 9;

/** 題と選ぶ画面の後ろ。円をえがいて泳ぐ魚を、円の内側から横向きに見る */
export function createLobbyView(renderer: THREE.WebGLRenderer): LobbyView {
  const rnd = seeded(7);
  const scene = new THREE.Scene();
  const placeView = makePlace('pond', makeLayout('pond', rnd), rnd);
  scene.background = placeView.water;
  scene.fog = new THREE.Fog(placeView.water, 15, 46);
  const koi = makeFish('white-koi');
  const tuna = makeFish('tuna');
  scene.add(placeView.root, koi.root, tuna.root);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 60);
  let time = 0;
  let frame: { distance: number; lookUp: number; spread: number } = FRAMES.title;
  let { distance, lookUp, spread } = frame;

  /** along は泳いでいく向き、up は上へのずれ */
  function place(fish: FishModel, angle: number, along: number, up: number): void {
    const [ax, az] = [Math.cos(angle), Math.sin(angle)];
    const y = 2.3 + up + 0.12 * Math.sin(time * 1.3);
    fish.root.position.set(ax * CIRCLE - az * along, y, az * CIRCLE + ax * along);
    fish.root.rotation.set(0, -angle - Math.PI / 2, 0.06 * Math.cos(time * 1.3));
  }

  const view: LobbyView = {
    ...createWarmer(renderer, scene, camera),
    setMode(mode) {
      frame = FRAMES[mode];
    },
    update(dt) {
      time += dt;
      const ease = 1 - Math.exp(-dt * 4);
      distance += (frame.distance - distance) * ease;
      lookUp += (frame.lookUp - lookUp) * ease;
      spread += (frame.spread - spread) * ease;
      const angle = time * PACE;
      const [ax, az] = [Math.cos(angle), Math.sin(angle)];
      const isWide = camera.aspect > 1;
      const side = isWide ? APART.wide.side * spread : 0;
      const enter = (1 - spread) * ENTER;
      place(koi, angle, -side, (isWide ? APART.wide.up : APART.tall.koi) * spread);
      place(tuna, angle, side - enter, (isWide ? APART.wide.up : APART.tall.tuna) * spread);
      tuna.root.visible = spread > 0;
      koi.setPose({ beat: time * 1.1, turn: 0.05, amp: 0.19 });
      tuna.setPose({ beat: time * 1.4, turn: 0.05, amp: 0.17 });
      const back = CIRCLE - distance;
      camera.position.set(ax * back, 2.9, az * back);
      camera.lookAt(ax * CIRCLE, 2.3 + lookUp, az * CIRCLE);
      placeView.update(time, { x: 0, z: 0 });
    },
    render: () => renderer.render(scene, camera),
    resize: () => fitToWindow(renderer, camera),
    dispose() {
      placeView.dispose();
      disposeTree(scene);
    },
  };
  view.resize();
  view.update(0);
  return view;
}
