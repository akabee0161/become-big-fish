import * as THREE from 'three';
import { disposeTree } from '../graphics/dispose';
import { type FishModel, makeKoi } from '../models/koi';
import { makePlace } from '../places';
import { type Actor, RESCUE_SECONDS, rescueAt, scareAt } from '../rules/intro';
import { sizeOf } from '../rules/scene';
import { moveForward } from '../rules/swim';
import type { Fish, Foe, GameEvent, Hide, Rnd, SceneState } from '../rules/types';
import { createFollowCamera } from './camera';
import { makeDizzyStars } from './dizzy';
import { makeDepthLines, makeEatRing, makeFoodView } from './food';
import { makeGate } from './gate';
import { makeLightPath, makeOrbs, makePointer } from './guides';
import { type MarkKind, makeMark } from './marks';
import { fitToWindow } from './renderer';

export interface SceneView {
  camera: THREE.PerspectiveCamera;
  /** 光が門に着いた数 */
  readonly lit: number;
  update(state: SceneState, events: GameEvent[], dt: number): void;
  /** 場面の始めの芝居の、time 秒目を描く */
  updateIntro(state: SceneState, time: number, dt: number): void;
  render(): void;
  resize(): void;
  dispose(): void;
}

/** 芝居の終わりに、いつもの視点へ戻り始める秒数 */
const RETURN_AT = RESCUE_SECONDS - 0.9;
const PREY_SIZE = 0.6;
const HIDDEN_OPACITY = 0.45;

/** 敵の見た目の大きさ。hunt では、自分より小さく見せる */
const foeSize = (state: SceneState) => (state.config.kind === 'hunt' ? 1.25 : 1.9);

function place(model: FishModel, fish: Fish, lean: number): void {
  model.root.position.set(fish.x, fish.y, fish.z);
  model.root.rotation.set(-fish.rate * lean, fish.h, fish.p);
}

/** 芝居の位置を、泳ぐ物の形にそろえる */
const swimmer = (actor: Actor, y: number): Fish => ({ ...actor, y, p: 0, rate: 0 });

function markOf(foe: Foe, over: SceneState['over']): MarkKind {
  if (over) return 'none';
  if (foe.lost > 0) return 'lost';
  return foe.mode === 'warn' || foe.mode === 'chase' ? 'seen' : 'none';
}

function makeFoes(state: SceneState) {
  const size = foeSize(state);
  return state.foes.map((_, i) => {
    const model = makeKoi('red');
    model.root.scale.set(size * 1.15, size * 0.9, size * 1.15);
    return { model, mark: makeMark(), beat: i * 0.3, leaving: undefined as Fish | undefined };
  });
}

/** 1 つの場面を描く。規則の状態は読むだけで、変えない */
export function createSceneView(
  renderer: THREE.WebGLRenderer,
  first: SceneState,
  rnd: Rnd,
): SceneView {
  const { config, layout } = first;
  const scene = new THREE.Scene();
  const placeView = makePlace(config.place, layout, rnd);
  const { groundAt } = placeView;
  scene.background = placeView.water;
  scene.fog = new THREE.Fog(placeView.water, 15, 46);
  const follow = createFollowCamera(first.me);
  const me = makeKoi('white');
  const foes = makeFoes(first);
  const food = makeFoodView(first.food.length);
  const lines = makeDepthLines(first.food.length + first.foes.length + 2, groundAt);
  const ring = makeEatRing();
  const gate = makeGate(config.need);
  gate.root.position.set(layout.gate.x, 0.1, layout.gate.z);
  const orbs = makeOrbs();
  const path = makeLightPath(groundAt);
  const pointer = makePointer();
  const stars = makeDizzyStars();
  scene.add(placeView.root, me.root, food.mesh, lines.mesh, ring.mesh);
  scene.add(gate.root, orbs.mesh, path.mesh, pointer.mesh, stars.root);
  for (const { model, mark } of foes) scene.add(model.root, mark.root);

  let time = 0;
  let beat = 0;
  let size = sizeOf(first);
  let launched = 0;
  let lit = 0;
  let prey: FishModel | undefined;
  /** 目を回してからの秒数 */
  let faint = 0;

  /** 食べた印の輪を出し、光の玉を次のくぼみへ飛ばす */
  function celebrate({ me: { x, y, z, h } }: SceneState): void {
    const mouth = new THREE.Vector3(x + Math.cos(h) * size, y, z - Math.sin(h) * size);
    ring.start(mouth);
    if (launched >= config.need) return;
    orbs.launch(mouth, gate.hollowAt(launched).add(gate.root.position));
    launched++;
  }

  function react(state: SceneState, events: GameEvent[]): void {
    for (const event of events) {
      if (event === 'eat' || event === 'eatfoe') celebrate(state);
      if (event === 'bite') follow.shake();
    }
  }

  function drawGate(state: SceneState, dt: number): void {
    const arrived = orbs.update(dt);
    if (arrived > 0) {
      lit += arrived;
      gate.setLit(lit);
    }
    gate.setOpen(state.open && lit >= config.need);
    gate.update(dt);
  }

  function drawMe({ me: fish, safe, hidden }: SceneState, dt: number): void {
    beat += dt * (1.1 + Math.abs(fish.rate) * 0.35);
    place(me, fish, 0.16);
    me.root.scale.setScalar(size * (1 + 0.1 * ring.strength()));
    me.root.visible = safe === 0 || Math.floor(time * 9) % 2 === 0;
    me.setPose({ beat, turn: -fish.rate * 0.13, amp: 0.19 });
    if (config.kind === 'hide') me.setOpacity(hidden ? HIDDEN_OPACITY : 1);
  }

  /** やられた後。横に傾いて、ゆっくり沈む */
  function drawFaint({ me: fish }: SceneState, dt: number): void {
    faint += dt;
    const floor = groundAt(fish.x, fish.z) + 0.2 * size;
    const { position, rotation } = me.root;
    me.root.visible = true;
    rotation.set(Math.min(1.9, faint * 1.6), fish.h, 0);
    position.y = floor + Math.max(0, fish.y - floor) * Math.exp(-faint * 0.9);
    me.setPose({ beat, turn: 0, amp: 0.03 });
    stars.update(position, fish, size, follow.camera, time);
  }

  function drawFoe(view: (typeof foes)[number], fish: Fish, mark: MarkKind, pace: number): void {
    view.beat += pace;
    place(view.model, fish, 0.1);
    view.model.setPose({ beat: view.beat, turn: -fish.rate * 0.15, amp: 0.15 });
    view.mark.show(mark, fish);
  }

  /** 自分がやられた後。その場に重ならないよう、曲がりながら泳ぎ去る */
  function drawLeaving(view: (typeof foes)[number], foe: Foe, dt: number): void {
    view.leaving ??= { ...foe, p: 0, rate: 1 };
    view.leaving.h += dt * 0.8;
    moveForward(view.leaving, dt * 5);
    drawFoe(view, view.leaving, 'none', dt * 1.5);
  }

  function drawFoes(state: SceneState, dt: number): void {
    foes.forEach((view, i) => {
      const foe = state.foes[i];
      const visible = !!foe && !foe.gone;
      view.model.root.visible = visible;
      view.mark.root.visible = visible;
      if (!visible) return;
      if (state.over === 'lose') drawLeaving(view, foe, dt);
      else drawFoe(view, foe, markOf(foe, state.over), dt * (foe.mode === 'walk' ? 0.6 : 1.5));
    });
  }

  function drawCommon(state: SceneState, others: Fish[], dt: number): void {
    time += dt;
    size += (sizeOf(state) - size) * (1 - Math.exp(-dt * 3));
    drawMe(state, dt);
    drawFoes(state, dt);
    drawGate(state, dt);
    food.update(state.food);
    lines.update([state.me, ...others, ...state.food.filter(({ wait }) => wait <= 0)]);
    follow.update(state.me, size, groundAt, dt);
    ring.update(size, follow.camera, dt);
    placeView.update(time, state.me);
    lines.mesh.visible = state.over !== 'lose';
    if (state.over === 'lose') drawFaint(state, dt);
  }

  function drawRescue(state: SceneState, hide: Hide, at: number, dt: number): void {
    const [hunterView] = foes;
    if (!prey) {
      prey = makeKoi('white');
      prey.root.scale.setScalar(PREY_SIZE);
      scene.add(prey.root);
    }
    const { prey: small, hunter, mark } = rescueAt(at, hide);
    const preyFish = swimmer(small, 1.5);
    const hunterFish = swimmer(hunter, 1.8);
    drawCommon(state, [preyFish, hunterFish, ...state.foes.slice(1)], dt);
    place(prey, preyFish, 0);
    prey.setPose({ beat: time * (mark === 'lost' ? 0.9 : 2.2), turn: 0, amp: 0.19 });
    if (hunterView) drawFoe(hunterView, hunterFish, mark === 'chase' ? 'seen' : mark, dt);

    const away = new THREE.Vector3(hide.x - state.me.x, 0, hide.z - state.me.z).normalize();
    const eye = new THREE.Vector3(state.me.x, 8, state.me.z).addScaledVector(away, -4);
    const target = new THREE.Vector3(hide.x, 0.8, hide.z).addScaledVector(away, -1.5);
    const back = THREE.MathUtils.smoothstep(at, RETURN_AT, RESCUE_SECONDS);
    follow.watch(eye, target, 1 - back);
  }

  function drawScare(state: SceneState, at: number, dt: number): void {
    const [foeView] = foes;
    const { foe, mark } = scareAt(at, state.me);
    const fish = swimmer(foe, 2);
    drawCommon(state, [fish, ...state.foes.slice(1)], dt);
    if (foeView) drawFoe(foeView, fish, mark, dt * 1.5);
  }

  const view: SceneView = {
    camera: follow.camera,
    get lit() {
      return lit;
    },
    update(state, events, dt) {
      if (prey) prey.root.visible = false;
      react(state, events);
      drawCommon(
        state,
        state.foes.filter(({ gone }) => !gone),
        dt,
      );
      path.update(state, time);
      pointer.update(state, size, time);
    },
    updateIntro(state, at, dt) {
      path.mesh.visible = false;
      pointer.mesh.visible = false;
      const [hide] = layout.hides;
      if (config.kind === 'hide' && hide) drawRescue(state, hide, at, dt);
      else drawScare(state, at, dt);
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
