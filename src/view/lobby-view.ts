import * as THREE from 'three';
import { disposeTree } from '../graphics/dispose';
import { makeFish } from '../models';
import type { FishModel } from '../models';
import { makePlace } from '../places';
import { makeLayout } from '../places/layout';
import { seeded } from '../rules/rnd';
import { fitToWindow } from './renderer';
import { type Warmer, createWarmer } from './warmer';

export interface LobbyView extends Warmer {
  /** 題ではコイだけを下の方に、選ぶ画面では 3 匹を、それぞれのボタンの所に見せる */
  setMode(mode: 'title' | 'select'): void;
  update(dt: number): void;
  render(): void;
  resize(): void;
  dispose(): void;
}

/** 魚が泳ぐ円の半径と、1 秒に進む角度 */
const CIRCLE = 3.2;
const PACE = 0.35;
/** spread は、魚をボタンの方へ離した割合。0 のとき、マグロとサメは画面の外にいる */
const FRAMES = {
  title: { distance: 6, lookUp: 0.5, spread: 0 },
  select: { distance: 5.2, lookUp: 0.3, spread: 1 },
} as const;
/** 選ぶ画面での、題の場所からの上へのずれ。縦画面では上下に並べる。下の札をよけて、少し上げる */
const UP = {
  tall: { koi: 2.5, tuna: 0.6, shark: -1.3 },
  wide: { koi: 0.7, tuna: 0.7, shark: 0.7 },
} as const;
/** 横画面で、1 匹分の幅がこれより狭くなるなら、カメラを離す */
const ROOM = 2.7;
/** マグロとサメが泳いで入ってくる距離 */
const ENTER = 9;

/** 題と選ぶ画面の後ろ。円をえがいて泳ぐ魚を、円の内側から横向きに見る */
export function createLobbyView(renderer: THREE.WebGLRenderer): LobbyView {
  const rnd = seeded(7);
  const scene = new THREE.Scene();
  const placeView = makePlace('pond', makeLayout('pond', rnd), rnd);
  scene.background = placeView.water;
  scene.fog = new THREE.Fog(placeView.water, placeView.fog.near, placeView.fog.far);
  const koi = makeFish('white-koi');
  const tuna = makeFish('tuna');
  const shark = makeFish('big-shark');
  scene.add(placeView.root, koi.root, tuna.root, shark.root);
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
      const isWide = camera.aspect > 1;
      /** 魚までの距離 1 あたりの、1 匹分の幅 */
      const room = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect) / 3;
      const away = isWide && frame.spread > 0 ? ROOM / room : 0;
      distance += (Math.max(frame.distance, away) - distance) * ease;
      lookUp += (frame.lookUp - lookUp) * ease;
      spread += (frame.spread - spread) * ease;
      const angle = time * PACE;
      const [ax, az] = [Math.cos(angle), Math.sin(angle)];
      const side = isWide ? distance * room * spread : 0;
      const enter = (1 - spread) * ENTER;
      const up = isWide ? UP.wide : UP.tall;
      place(koi, angle, -side, up.koi * spread);
      place(tuna, angle, -enter, up.tuna * spread);
      place(shark, angle, side - enter, up.shark * spread);
      tuna.root.visible = spread > 0;
      shark.root.visible = spread > 0;
      koi.setPose({ beat: time * 1.1, turn: 0.05, amp: 0.19 });
      tuna.setPose({ beat: time * 1.4, turn: 0.05, amp: 0.17 });
      shark.setPose({ beat: time * 1.2, turn: 0.05, amp: 0.17 });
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
