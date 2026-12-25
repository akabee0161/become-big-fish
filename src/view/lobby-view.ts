import * as THREE from 'three';
import { disposeTree } from '../graphics/dispose';
import { makeKoi } from '../models/koi';
import { makePlace } from '../places';
import { makeLayout } from '../places/layout';
import { seeded } from '../rules/rnd';
import { fitToWindow } from './renderer';

export interface LobbyView {
  /** 題では引いて下の方に、選ぶ画面では近づいて真ん中に見せる */
  setMode(mode: 'title' | 'select'): void;
  update(dt: number): void;
  render(): void;
  resize(): void;
  dispose(): void;
}

/** コイが泳ぐ円の半径と、1 秒に進む角度 */
const CIRCLE = 3.2;
const PACE = 0.35;
const FRAMES = {
  title: { distance: 6, lookUp: 0.5 },
  select: { distance: 4.9, lookUp: -0.1 },
} as const;

/** 題と選ぶ画面の後ろ。円をえがいて泳ぐコイを、円の内側から横向きに見る */
export function createLobbyView(renderer: THREE.WebGLRenderer): LobbyView {
  const rnd = seeded(7);
  const scene = new THREE.Scene();
  const placeView = makePlace('pond', makeLayout('pond', rnd), rnd);
  scene.background = placeView.water;
  scene.fog = new THREE.Fog(placeView.water, 15, 46);
  const koi = makeKoi('white');
  scene.add(placeView.root, koi.root);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 60);
  let time = 0;
  let frame: { distance: number; lookUp: number } = FRAMES.title;
  let { distance, lookUp } = frame;

  const view: LobbyView = {
    setMode(mode) {
      frame = FRAMES[mode];
    },
    update(dt) {
      time += dt;
      const ease = 1 - Math.exp(-dt * 4);
      distance += (frame.distance - distance) * ease;
      lookUp += (frame.lookUp - lookUp) * ease;
      const angle = time * PACE;
      const [ax, az] = [Math.cos(angle), Math.sin(angle)];
      const y = 2.3 + 0.12 * Math.sin(time * 1.3);
      koi.root.position.set(ax * CIRCLE, y, az * CIRCLE);
      koi.root.rotation.set(0, -angle - Math.PI / 2, 0.06 * Math.cos(time * 1.3));
      koi.setPose({ beat: time * 1.1, turn: 0.05, amp: 0.19 });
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
