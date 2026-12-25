import * as THREE from 'three';
import { makeKoi } from './models/koi';
import { makePlace } from './places';
import { makeLayout } from './places/layout';
import { seeded } from './rules/rnd';
import './style.css';
import { createRenderer, fitToWindow } from './view/renderer';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('#app がない');
const canvas = document.createElement('canvas');
app.append(canvas);
const renderer = createRenderer(canvas);

if (!renderer) {
  app.innerHTML = '<p class="message">このブラウザでは あそべません</p>';
} else {
  const rnd = seeded(7);
  const place = makePlace('pond', makeLayout('pond', rnd), rnd);
  const scene = new THREE.Scene();
  scene.background = place.water;
  scene.fog = new THREE.Fog(place.water, 15, 46);
  const white = makeKoi('white');
  const red = makeKoi('red');
  white.root.position.set(0, 2, 0);
  red.root.position.set(0, 2, -1.4);
  scene.add(place.root, white.root, red.root);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 60);
  fitToWindow(renderer, camera);
  const show = (time: number, eye: [number, number, number]) => {
    white.setPose({ beat: time * 1.1, turn: 0, amp: 0.19 });
    red.setPose({ beat: time * 1.1, turn: 0.1, amp: 0.15 });
    place.update(time, { x: 0, z: 0 });
    camera.position.set(...eye);
    camera.lookAt(0, 1.8, -0.5);
    renderer.render(scene, camera);
  };
  show(0, [1.5, 3, 3.5]);
  if (new URLSearchParams(location.search).has('debug')) {
    Object.assign(window, { game: { show, info: renderer.info } });
  }
}
