import * as THREE from 'three';
import { createFpsLog } from '../../src/fps';
import { disposeTree } from '../../src/graphics/dispose';
import { createInput } from '../../src/input';
import type { FishModel } from '../../src/models/koi';
import { seeded } from '../../src/rules/rnd';
import '../../src/style.css';
import './sample.css';
import { type Hud, createHud } from '../../src/ui/hud';
import { createRenderer, fitToWindow } from '../../src/view/renderer';
import { makeShark, makeTuna } from './fish';
import { createJump } from './jump';
import { makeSea, seaLayout } from './sea';
import { createSwim } from './swim';

const MODES = { tuna: 'マグロ', shark: 'サメ', morning: '1 あさ', day: '2 むれ', evening: '3 ゆうがた', jump: 'ジャンプ' } as const;
type Mode = keyof typeof MODES;
const ORDER = Object.keys(MODES) as Mode[];

const app = document.querySelector('#app') as HTMLElement;
const canvas = document.createElement('canvas');
app.append(canvas);
const renderer = createRenderer(canvas) as THREE.WebGLRenderer;
const input = createInput(canvas);
const flash = document.createElement('div');
flash.className = 'flash';
const bar = document.createElement('nav');
const pace = document.createElement('p');
pace.className = 'pace';
app.append(flash, pace, bar);

interface Stage {
  scene: THREE.Scene;
  update(dt: number): void;
  render(): void;
  resize(): void;
  hud?: Hud;
}
let stage: Stage | undefined;
let swimming: ReturnType<typeof createSwim> | undefined;
let mode: Mode = 'tuna';
const fps = createFpsLog();

/** 魚を 1 匹だけ、指で回して見る */
function showFish(make: () => FishModel): Stage {
  const scene = new THREE.Scene();
  const rnd = seeded(5);
  const sea = makeSea('morning', seaLayout(rnd), rnd);
  scene.background = sea.water;
  scene.fog = new THREE.Fog(sea.water, 15, 46);
  const fish = make();
  fish.root.position.set(0, 2.6, 0);
  const light = new THREE.DirectionalLight('#ffffff', 1.4);
  light.position.set(3, 3, 6);
  scene.add(sea.root, fish.root, light);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 60);
  let [time, turn, tilt] = [0, 1.75, 0.16];
  const view: Stage = {
    scene,
    update(dt) {
      time += dt;
      const touch = input.touch();
      if (touch) {
        turn -= touch.dx * dt * 2.6;
        tilt = Math.max(-0.7, Math.min(1.3, tilt + touch.dy * dt * 1.6));
      } else turn += dt * 0.25;
      fish.setPose({ beat: time * 1.5, turn: 0, amp: 0.17 });
      sea.update(time, { x: 0, z: 0 });
      const far = camera.aspect < 1 ? 3.9 : 2.6;
      camera.position.set(Math.cos(turn) * Math.cos(tilt) * far, 2.6 + Math.sin(tilt) * far, Math.sin(turn) * Math.cos(tilt) * far);
      camera.lookAt(-0.12, 2.55, 0);
    },
    render: () => renderer.render(scene, camera),
    resize: () => fitToWindow(renderer, camera),
  };
  view.resize();
  view.update(0);
  return view;
}

function swimStage(look: 'morning' | 'day' | 'evening'): Stage {
  const swim = createSwim(renderer, look);
  swimming = swim;
  const hud = createHud(swim.state, () => {}, document.createElement('span'));
  app.append(hud.root);
  return {
    scene: swim.scene,
    hud,
    update(dt) {
      const hp = swim.state.hp;
      const next = swim.update(dt, input.read());
      if (swim.state.hp < hp) hud.react(['bite']);
      hud.update(swim.state, swim, input.touch());
      if (next) open(ORDER[ORDER.indexOf(look) + 1] as Mode);
    },
    render: swim.render,
    resize: swim.resize,
  };
}

function jumpStage(): Stage {
  const jump = createJump(renderer);
  return {
    ...jump,
    update(dt) {
      flash.style.opacity = String(jump.update(dt).flash);
    },
  };
}

function open(next: Mode) {
  const old = stage;
  old?.hud?.root.remove();
  mode = next;
  flash.style.opacity = '0';
  input.reset();
  if (next === 'tuna') stage = showFish(() => makeTuna('blue'));
  else if (next === 'shark') stage = showFish(makeShark);
  else if (next === 'jump') stage = jumpStage();
  else stage = swimStage(next);
  if (old) disposeTree(old.scene);
  [...bar.children].forEach((b, i) => b.setAttribute('aria-pressed', String(ORDER[i] === next)));
}
for (const id of ORDER) {
  const button = document.createElement('button');
  button.textContent = MODES[id];
  button.addEventListener('click', () => open(id));
  bar.append(button);
}

let last = performance.now();
let shown = 0;
const frame = (now: number) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  stage?.update(dt);
  stage?.render();
  fps.add(MODES[mode], now);
  if (now - shown < 500) return;
  shown = now;
  const row = fps.rows().find(({ label }) => label === MODES[mode]);
  if (row) pace.textContent = `${row.average.toFixed(0)} コマ/秒（最低 ${row.least.toFixed(0)}）`;
};
const run = () => {
  last = performance.now();
  renderer.setAnimationLoop(document.hidden ? null : frame);
  if (document.hidden) fps.pause();
};
document.addEventListener('visibilitychange', run);
window.addEventListener('resize', () => stage?.resize());
open('tuna');
run();
Object.assign(window, {
  sample: {
    open,
    state: () => swimming?.state,
    pause: () => renderer.setAnimationLoop(null),
    advance(seconds: number) {
      for (let i = 0; i < Math.round(seconds * 30); i++) stage?.update(1 / 30);
      stage?.render();
      return renderer.info.render;
    },
  },
});
