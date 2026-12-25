import * as THREE from 'three';
import { type FishModel, makeKoi } from '../models/koi';
import { makePlace } from '../places';
import { sizeOf } from '../rules/scene';
import type { Fish, Foe, GameEvent, Rnd, SceneState } from '../rules/types';
import { createFollowCamera } from './camera';
import { disposeTree } from './dispose';
import { makeDepthLines, makeEatRing, makeFoodView } from './food';
import { type MarkKind, makeMark } from './marks';
import { fitToWindow } from './renderer';

export interface SceneView {
  camera: THREE.PerspectiveCamera;
  update(state: SceneState, events: GameEvent[], dt: number): void;
  render(): void;
  resize(): void;
  dispose(): void;
}

/** 敵の見た目の大きさ。hunt では、自分より小さく見せる */
const foeSize = (state: SceneState) => (state.config.kind === 'hunt' ? 1.25 : 1.9);

function place(model: FishModel, fish: Fish, lean: number): void {
  model.root.position.set(fish.x, fish.y, fish.z);
  model.root.rotation.set(-fish.rate * lean, fish.h, fish.p);
}

function markOf(foe: Foe): MarkKind {
  if (foe.lost > 0) return 'lost';
  return foe.mode === 'warn' || foe.mode === 'chase' ? 'seen' : 'none';
}

function makeFoes(state: SceneState) {
  const size = foeSize(state);
  return state.foes.map((_, i) => {
    const model = makeKoi('red');
    model.root.scale.set(size * 1.15, size * 0.9, size * 1.15);
    return { model, mark: makeMark(), beat: i * 0.3 };
  });
}

/** 1 つの場面を描く。規則の状態は読むだけで、変えない */
export function createSceneView(
  renderer: THREE.WebGLRenderer,
  first: SceneState,
  rnd: Rnd,
): SceneView {
  const scene = new THREE.Scene();
  const placeView = makePlace(first.config.place, first.layout, rnd);
  scene.background = placeView.water;
  scene.fog = new THREE.Fog(placeView.water, 15, 46);
  const follow = createFollowCamera(first.me);
  const me = makeKoi('white');
  const foes = makeFoes(first);
  const food = makeFoodView(first.food.length);
  const lines = makeDepthLines(first.food.length + first.foes.length + 1, placeView.groundAt);
  const ring = makeEatRing();
  scene.add(placeView.root, me.root, food.mesh, lines.mesh, ring.mesh);
  for (const { model, mark } of foes) scene.add(model.root, mark.root);

  let time = 0;
  let beat = 0;
  let size = sizeOf(first);

  function react(state: SceneState, events: GameEvent[]): void {
    if (events.includes('eat') || events.includes('eatfoe')) {
      const { x, y, z, h } = state.me;
      ring.start({ x: x + Math.cos(h) * size, y, z: z - Math.sin(h) * size });
    }
    if (events.includes('bite')) follow.shake();
  }

  function drawMe({ me: fish, safe }: SceneState, dt: number): void {
    beat += dt * (1.1 + Math.abs(fish.rate) * 0.35);
    place(me, fish, 0.16);
    me.root.scale.setScalar(size * (1 + 0.1 * ring.strength()));
    me.root.visible = safe === 0 || Math.floor(time * 9) % 2 === 0;
    me.setPose({ beat, turn: -fish.rate * 0.13, amp: 0.19 });
  }

  function drawFoes(state: SceneState, dt: number): void {
    foes.forEach((view, i) => {
      const foe = state.foes[i];
      const visible = !!foe && !foe.gone;
      view.model.root.visible = visible;
      view.mark.root.visible = visible;
      if (!visible) return;
      view.beat += dt * (foe.mode === 'walk' ? 0.6 : 1.5);
      place(view.model, foe, 0.1);
      view.model.setPose({ beat: view.beat, turn: -foe.rate * 0.15, amp: 0.15 });
      view.mark.show(markOf(foe), foe);
    });
  }

  const view: SceneView = {
    camera: follow.camera,
    update(state, events, dt) {
      time += dt;
      react(state, events);
      size += (sizeOf(state) - size) * (1 - Math.exp(-dt * 3));
      drawMe(state, dt);
      drawFoes(state, dt);
      food.update(state.food);
      lines.update([
        state.me,
        ...state.foes.filter((foe) => !foe.gone),
        ...state.food.filter(({ wait }) => wait <= 0),
      ]);
      follow.update(state.me, size, placeView.groundAt, dt);
      ring.update(size, follow.camera, dt);
      placeView.update(time, state.me);
    },
    render: () => renderer.render(scene, follow.camera),
    resize: () => fitToWindow(renderer, follow.camera),
    dispose() {
      placeView.dispose();
      disposeTree(scene);
    },
  };
  view.resize();
  view.update(first, [], 0);
  return view;
}
