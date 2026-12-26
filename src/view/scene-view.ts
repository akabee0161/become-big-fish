import * as THREE from 'three';
import { disposeTree } from '../graphics/dispose';
import { type FishModel, makeFish } from '../models';
import { makePlace } from '../places';
import type { Warmable } from '../prepare';
import { type Actor, RESCUE_SECONDS, rescueAt, scareAt } from '../rules/intro';
import { sizeOf } from '../rules/scene';
import type { Fish, FishId, GameEvent, Hide, Rnd, SceneState, StageConfig } from '../rules/types';
import { createFollowCamera } from './camera';
import { makeDizzyStars } from './dizzy';
import { makeFoes, placeFish } from './foes';
import { makeDepthLines, makeEatRing, makeFoodView } from './food';
import { makeGate } from './gate';
import { makeLightPath, makeOrbs, makePointer } from './guides';
import { fitToWindow } from './renderer';
import { makeShoals } from './shoals';
import { createWarmer } from './warmer';

export interface SceneView extends Warmable {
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

/**
 * 自分の泳ぎ方。beats は 1 秒に尾を振る回数で、曲がるときは moreBeats × 曲がる速さだけ増える。
 * lean・bend は曲がるときの傾き・反り、amp は尾の振れの大きさ、hidden は隠れたときの濃さ
 */
interface MyLook {
  beats: number;
  moreBeats: number;
  lean: number;
  bend: number;
  amp: number;
  hidden: number;
}
const KOI_LOOK: MyLook = {
  beats: 1.1,
  moreBeats: 0.35,
  lean: 0.16,
  bend: 0.13,
  amp: 0.19,
  hidden: 0.45,
};
const SEA_LOOK: MyLook = {
  beats: 2.1,
  moreBeats: 0.4,
  lean: 0.28,
  bend: 0.07,
  amp: 0.2,
  hidden: 0.5,
};
const BLUE_SHARK_LOOK: MyLook = { ...SEA_LOOK, beats: 1.5 };
const LOOKS: Record<FishId, MyLook> = {
  'white-koi': KOI_LOOK,
  'red-koi': KOI_LOOK,
  tuna: SEA_LOOK,
  'gold-tuna': SEA_LOOK,
  shark: SEA_LOOK,
  'kid-shark': BLUE_SHARK_LOOK,
  'big-shark': BLUE_SHARK_LOOK,
  orca: SEA_LOOK,
  megalodon: SEA_LOOK,
};

/** 芝居の位置を、泳ぐ物の形にそろえる */
const swimmer = (actor: Actor): Fish => ({ ...actor, p: 0, rate: 0 });

/** 1 つの場面を描く。規則の状態は読むだけで、変えない */
export function createSceneView(
  renderer: THREE.WebGLRenderer,
  stage: StageConfig,
  first: SceneState,
  rnd: Rnd,
): SceneView {
  const { config, layout } = first;
  const look = LOOKS[config.me];
  const scene = new THREE.Scene();
  const placeView = makePlace(config.place, layout, rnd);
  const { groundAt } = placeView;
  scene.background = placeView.water;
  scene.fog = new THREE.Fog(placeView.water, placeView.fog.near, placeView.fog.far);
  const follow = createFollowCamera(first.me);
  const me = makeFish(config.me);
  const foes = makeFoes(stage, first);
  const shoals = config.shoals > 0 ? makeShoals(config.shoals, rnd) : undefined;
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
  for (const root of foes.roots) scene.add(root);
  if (shoals) scene.add(shoals.mesh);
  /** 助ける芝居で追われる小さな仲間 */
  const prey = config.kind === 'hide' ? makeFish(config.me) : undefined;
  if (prey) {
    prey.root.scale.setScalar(PREY_SIZE);
    scene.add(prey.root);
  }

  let time = 0;
  let beat = 0;
  let size = sizeOf(first);
  let launched = 0;
  let lit = 0;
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
      const knocked = event === 'eatfoe' && stage.foeExit === 'knocked';
      if (event === 'bite' || knocked) follow.shake();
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
    beat += dt * (look.beats + Math.abs(fish.rate) * look.moreBeats);
    placeFish(me, fish, look.lean);
    me.root.scale.setScalar(size * (1 + 0.1 * ring.strength()));
    me.root.visible = safe === 0 || Math.floor(time * 9) % 2 === 0;
    me.setPose({ beat, turn: -fish.rate * look.bend, amp: look.amp });
    if (config.kind === 'hide') me.setOpacity(hidden ? look.hidden : 1);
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

  /** others は、自分のほかに泳いでいる物。hider は、群れの小魚がよけ、隠れ場所の上が透ける相手 */
  function drawCommon(state: SceneState, others: Fish[], hider: Fish, dt: number): void {
    time += dt;
    size += (sizeOf(state) - size) * (1 - Math.exp(-dt * 3));
    drawMe(state, dt);
    foes.update(state, dt);
    shoals?.update(time, state.hides, hider);
    drawGate(state, dt);
    food.update(state.food);
    lines.update([state.me, ...others, ...state.food.filter(({ wait }) => wait <= 0)]);
    follow.update(state.me, size, groundAt, dt);
    ring.update(size, follow.camera, dt);
    placeView.update(time, state.me, hider);
    lines.mesh.visible = state.over !== 'lose';
    if (state.over === 'lose') drawFaint(state, dt);
  }

  function drawRescue(
    state: SceneState,
    prey: FishModel,
    hide: Hide,
    at: number,
    dt: number,
  ): void {
    prey.root.visible = true;
    const { prey: small, hunter, mark } = rescueAt(at, hide);
    const preyFish = swimmer(small);
    const hunterFish = swimmer(hunter);
    drawCommon(state, [preyFish, hunterFish, ...state.foes.slice(1)], preyFish, dt);
    placeFish(prey, preyFish, 0);
    prey.setPose({ beat: time * (mark === 'lost' ? 0.9 : 2.2), turn: 0, amp: look.amp });
    foes.drawActor(hunterFish, mark === 'chase' ? 'seen' : mark, 1, dt);

    const away = new THREE.Vector3(hide.x - state.me.x, 0, hide.z - state.me.z).normalize();
    const eye = new THREE.Vector3(state.me.x, 8, state.me.z).addScaledVector(away, -4);
    const target = new THREE.Vector3(hide.x, 0.8, hide.z).addScaledVector(away, -1.5);
    const back = THREE.MathUtils.smoothstep(at, RETURN_AT, RESCUE_SECONDS);
    follow.watch(eye, target, 1 - back);
  }

  function drawScare(state: SceneState, at: number, dt: number): void {
    const { foe, mark } = scareAt(at, state.me);
    const fish = swimmer(foe);
    drawCommon(state, [fish, ...state.foes.slice(1)], state.me, dt);
    foes.drawActor(fish, mark, 1.5, dt);
  }

  const view: SceneView = {
    ...createWarmer(renderer, scene, follow.camera),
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
        state.me,
        dt,
      );
      path.update(state, time);
      pointer.update(state, size, time);
    },
    updateIntro(state, at, dt) {
      path.mesh.visible = false;
      pointer.mesh.visible = false;
      const [hide] = state.hides;
      if (prey && hide) drawRescue(state, prey, hide, at, dt);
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
