import type * as THREE from 'three';
import { stepSeconds } from './clock';
import { createInput } from './input';
import { makeLayout } from './places/layout';
import { newScene, tick } from './rules/scene';
import type { SceneState, Want } from './rules/types';
import { KOI } from './stages/koi';
import './style.css';
import { createRenderer } from './view/renderer';
import { type SceneView, createSceneView } from './view/scene-view';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('#app がない');
const canvas = document.createElement('canvas');
app.append(canvas);
const renderer = createRenderer(canvas);
if (renderer) start(renderer);
else app.innerHTML = '<p class="message">このブラウザでは あそべません</p>';

function start(renderer: THREE.WebGLRenderer): void {
  const input = createInput(canvas);
  const rnd = Math.random;
  let no = 0;
  let state: SceneState;
  let view: SceneView | undefined;

  function load(next: number): void {
    no = next;
    const config = KOI.scenes[no];
    if (!config) return;
    input.reset();
    view?.dispose();
    state = newScene(config, makeLayout(config.place, rnd), rnd);
    view = createSceneView(renderer, state, rnd);
  }

  function step(dt: number, want: Want | null): void {
    view?.update(state, tick(state, want, dt, rnd), dt);
    if (state.over === 'next') load((no + 1) % KOI.scenes.length);
    if (state.over === 'lose') load(no);
  }

  let lastMs = performance.now();
  const frame = (nowMs: number) => {
    step(stepSeconds(nowMs, lastMs), input.read());
    lastMs = nowMs;
    view?.render();
  };
  const run = () => {
    lastMs = performance.now();
    renderer.setAnimationLoop(frame);
  };
  document.addEventListener('visibilitychange', () => {
    input.reset();
    if (document.hidden) renderer.setAnimationLoop(null);
    else run();
  });
  window.addEventListener('resize', () => view?.resize());
  load(0);
  run();

  if (new URLSearchParams(location.search).has('debug')) {
    const advance = (seconds: number, want: Want | null = null) => {
      for (let i = 0; i < Math.round(seconds * 60); i++) step(1 / 60, want);
      view?.render();
    };
    const pause = () => renderer.setAnimationLoop(null);
    const state_ = () => state;
    Object.assign(window, { game: { advance, load, pause, state: state_, info: renderer.info } });
  }
}
