// 本編の規則で泳ぐ 3 場面
import * as THREE from 'three';
import { newScene, sizeOf, tick } from '../../src/rules/scene';
import { seeded } from '../../src/rules/rnd';
import type { Fish, FoeTuning, GameEvent, SceneConfig, SceneState, Want } from '../../src/rules/types';
import { createFollowCamera } from '../../src/view/camera';
import { makeDepthLines, makeEatRing, makeFoodView } from '../../src/view/food';
import { makeGate } from '../../src/view/gate';
import { makeLightPath, makeOrbs, makePointer } from '../../src/view/guides';
import { makeMark } from '../../src/view/marks';
import { fitToWindow } from '../../src/view/renderer';
import type { FishModel } from '../../src/models/koi';
import { makeShark, makeTuna } from './fish';
import { type SeaLook, makeSea, makeShoals, seaGround, seaLayout } from './sea';

const tuning: FoeTuning = { warn: 0.7, chase: 5, rest: 2, speed: 1.05, lead: 0.8 };
const base = { place: 'pond', tuning } as const;
const SCENES: Record<SeaLook, SceneConfig> = {
  morning: { ...base, kind: 'eat', need: 6, food: 14, foes: 0, from: 0.65, to: 0.9 },
  day: { ...base, kind: 'hide', need: 8, food: 18, foes: 2, from: 0.95, to: 1.2 },
  evening: { ...base, kind: 'hunt', need: 3, food: 0, foes: 3, from: 1.7, to: 1.9 },
};
/** コイに対する速さ */
const PACE = 1.3;
const KNOCK_SECONDS = 2;

export function createSwim(renderer: THREE.WebGLRenderer, look: SeaLook) {
  const rnd = seeded(Date.now() % 9999);
  const layout = seaLayout(rnd);
  const config = SCENES[look];
  const shoals = look === 'day' ? makeShoals(4, rnd) : undefined;
  if (shoals) layout.hides = shoals.hides;
  let state = newScene(config, layout, rnd);
  const scene = new THREE.Scene();
  const sea = makeSea(look, layout, rnd);
  scene.background = sea.water;
  scene.fog = new THREE.Fog(sea.water, 15, 46);
  const follow = createFollowCamera(state.me);
  const me = makeTuna('blue');
  const sharkSize = config.kind === 'hunt' ? 1.25 : 1.9;
  const sharks = state.foes.map((_, i) => {
    const model = makeShark();
    model.root.scale.setScalar(sharkSize);
    return { model, mark: makeMark(), beat: i * 0.3, knocked: undefined as undefined | { fish: Fish; time: number; away: number } };
  });
  const food = makeFoodView(state.food.length);
  const lines = makeDepthLines(state.food.length + sharks.length + 2, seaGround);
  const ring = makeEatRing();
  const gate = makeGate(config.need);
  gate.root.position.set(layout.gate.x, 0.1, layout.gate.z);
  const [orbs, path, pointer] = [makeOrbs(), makeLightPath(seaGround), makePointer()];
  scene.add(sea.root, me.root, food.mesh, lines.mesh, ring.mesh, gate.root, orbs.mesh, path.mesh, pointer.mesh);
  if (shoals) scene.add(shoals.mesh);
  for (const { model, mark } of sharks) scene.add(model.root, mark.root);

  let [time, beat, size, launched, lit, lost] = [0, 0, sizeOf(state), 0, 0, 0];
  const place = (model: FishModel, f: Fish, lean: number) => {
    model.root.position.set(f.x, f.y, f.z);
    model.root.rotation.set(-f.rate * lean, f.h, f.p);
  };

  function react(events: GameEvent[]) {
    for (const event of events) {
      if (event === 'bite') follow.shake();
      if (event !== 'eat' && event !== 'eatfoe') continue;
      const { x, y, z, h } = state.me;
      const mouth = new THREE.Vector3(x + Math.cos(h) * size, y, z - Math.sin(h) * size);
      ring.start(mouth);
      if (event === 'eatfoe') follow.shake();
      if (launched < config.need) orbs.launch(mouth, gate.hollowAt(launched++).add(gate.root.position));
    }
  }

  /** 体当たりされたサメ。くるくる回って飛ばされ、逃げていく */
  function drawKnocked(shark: (typeof sharks)[number], foe: Fish, dt: number) {
    shark.knocked ??= { fish: { ...foe }, time: 0, away: Math.atan2(foe.z - state.me.z, foe.x - state.me.x) };
    const k = shark.knocked;
    k.time += dt;
    const push = 11 * Math.exp(-k.time * 1.2) + 3;
    k.fish.x += Math.cos(k.away) * push * dt;
    k.fish.z += Math.sin(k.away) * push * dt;
    k.fish.y += (k.time < 0.5 ? 2.4 : 0.4) * dt;
    const { model, mark } = shark;
    place(model, k.fish, 0);
    model.root.rotation.y = -k.away + 9 * Math.exp(-k.time * 1.8);
    model.root.rotation.x = 7 * Math.exp(-k.time * 1.8);
    model.setPose({ beat: k.time * 3, turn: 0, amp: 0.22 });
    model.setOpacity(Math.min(1, (KNOCK_SECONDS - k.time) * 1.5));
    mark.show(k.time < 1 ? 'seen' : 'none', k.fish);
    model.root.visible = k.time < KNOCK_SECONDS;
    mark.root.visible = model.root.visible;
  }

  function draw(dt: number) {
    time += dt;
    size += (sizeOf(state) - size) * (1 - Math.exp(-dt * 3));
    beat += dt * (2.1 + Math.abs(state.me.rate) * 0.4);
    place(me, state.me, 0.28);
    me.root.scale.setScalar(size * (1 + 0.1 * ring.strength()));
    me.root.visible = state.safe === 0 || Math.floor(time * 9) % 2 === 0;
    me.setPose({ beat, turn: -state.me.rate * 0.07, amp: 0.2 });
    me.setOpacity(state.hidden ? 0.5 : 1);
    sharks.forEach((shark, i) => {
      const foe = state.foes[i];
      if (!foe) return;
      if (foe.gone) return drawKnocked(shark, foe, dt);
      shark.beat += dt * (foe.mode === 'walk' ? 0.55 : 1.3);
      place(shark.model, foe, 0.12);
      shark.model.setPose({ beat: shark.beat, turn: -foe.rate * 0.12, amp: 0.15 });
      const seen = foe.mode === 'warn' || foe.mode === 'chase';
      shark.mark.show(foe.lost > 0 ? 'lost' : seen ? 'seen' : 'none', foe);
    });
    const arrived = orbs.update(dt);
    if (arrived) gate.setLit((lit += arrived));
    gate.setOpen(state.open && lit >= config.need);
    gate.update(dt);
    food.update(state.food);
    const there = state.foes.filter(({ gone }) => !gone);
    lines.update([state.me, ...there, ...state.food.filter(({ wait }) => wait <= 0)]);
    follow.update(state.me, size, seaGround, dt);
    ring.update(size, follow.camera, dt);
    path.update(state, time);
    pointer.update(state, size, time);
    sea.update(time, state.me);
  }

  const view = {
    camera: follow.camera,
    get state() {
      return state;
    },
    get lit() {
      return lit;
    },
    /** 'next' は、門をくぐった */
    update(dt: number, want: Want | null): 'next' | '' {
      shoals?.update(time, state.me);
      const events = tick(state, want, dt * PACE, rnd);
      react(events);
      draw(dt);
      if (state.over === 'next') return 'next';
      if (state.over !== 'lose') return '';
      lost += dt;
      if (lost > 1.2) {
        state = newScene(config, layout, rnd);
        [lost, launched, lit] = [0, 0, 0];
        gate.setLit(0);
      }
      return '';
    },
    render: () => renderer.render(scene, follow.camera),
    resize: () => fitToWindow(renderer, follow.camera),
    scene,
  };
  view.resize();
  view.update(0, null);
  return view;
}
