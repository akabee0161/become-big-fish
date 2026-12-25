import type * as THREE from 'three';
import { stepSeconds } from './clock';
import { createInput } from './input';
import { makeLayout } from './places/layout';
import { RESCUE_SECONDS, SCARE_SECONDS, rescueAt, scareAt, settleFoe } from './rules/intro';
import { newScene, tick } from './rules/scene';
import type { SceneState, Want } from './rules/types';
import { KOI } from './stages/koi';
import './style.css';
import { type Hud, createHud } from './ui/hud';
import { createRenderer } from './view/renderer';
import { type SceneView, createSceneView } from './view/scene-view';

const FINGER_SECONDS = 8;

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('#app がない');
const canvas = document.createElement('canvas');
app.append(canvas);
const renderer = createRenderer(canvas);
if (renderer) start(app, renderer);
else app.innerHTML = '<p class="message">このブラウザでは あそべません</p>';

function start(app: HTMLElement, renderer: THREE.WebGLRenderer): void {
  const input = createInput(canvas);
  const rnd = Math.random;
  let no = 0;
  let state: SceneState;
  let view: SceneView | undefined;
  let hud: Hud | undefined;
  let intro: number | null = null;

  function load(next: number, withIntro = true): void {
    const config = KOI.scenes[next];
    if (!config) return;
    no = next;
    input.reset();
    view?.dispose();
    hud?.root.remove();
    state = newScene(config, makeLayout(config.place, rnd), rnd);
    view = createSceneView(renderer, state, rnd);
    hud = createHud(state);
    app.append(hud.root);
    intro = withIntro && config.kind !== 'eat' ? 0 : null;
    if (withIntro && config.kind === 'eat') {
      hud.showFinger();
      input.onFirstMove(() => hud?.hideFinger());
    }
  }

  function endIntro(): void {
    const [hide] = state.layout.hides;
    if (state.config.kind === 'hide' && hide) {
      settleFoe(state, rescueAt(RESCUE_SECONDS, hide).hunter);
    } else settleFoe(state, scareAt(SCARE_SECONDS, state.me).foe);
    intro = null;
    input.reset();
  }

  function step(dt: number, want: Want | null): void {
    if (!view || !hud) return;
    if (intro !== null) {
      intro += dt;
      view.updateIntro(state, intro, dt);
      if (intro >= (state.config.kind === 'hide' ? RESCUE_SECONDS : SCARE_SECONDS)) endIntro();
    } else {
      const events = tick(state, want, dt, rnd);
      view.update(state, events, dt);
      hud.react(events);
      if (state.time > FINGER_SECONDS) hud.hideFinger();
    }
    hud.update(state, view, input.touch());
    if (state.over === 'next') load((no + 1) % KOI.scenes.length);
    if (state.over === 'lose') load(no, false);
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
  canvas.addEventListener('pointerdown', () => {
    if (intro !== null) endIntro();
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
    const read = () => state;
    Object.assign(window, { game: { advance, load, pause, state: read, info: renderer.info } });
  }
}
