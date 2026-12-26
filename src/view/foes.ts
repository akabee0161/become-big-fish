import type * as THREE from 'three';
import { type FishModel, makeFish } from '../models';
import { moveForward } from '../rules/swim';
import type { Fish, FishId, Foe, SceneState, StageConfig } from '../rules/types';
import { type MarkKind, makeMark } from './marks';

/** 体当たりされた敵が、見えなくなるまでの秒数 */
export const KNOCK_SECONDS = 2;
/** 飛ばされた敵が「！」を出している秒数 */
const KNOCK_MARK_SECONDS = 1;

/** 体当たりから t 秒後の、ずれ（away の向き）・高さの増え方・回り方・濃さ。描画だけで使う */
export function knockAt(t: number): {
  push: number;
  lift: number;
  spin: number;
  roll: number;
  opacity: number;
} {
  const turning = Math.exp(-t * 1.8);
  return {
    // 1 秒に 11 進む勢いが弱まっていき、その後も 3 で逃げ続ける
    push: (11 / 1.2) * (1 - Math.exp(-t * 1.2)) + 3 * t,
    lift: 2.4 * Math.min(t, 0.5) + 0.4 * Math.max(0, t - 0.5),
    spin: 9 * turning,
    roll: 7 * turning,
    opacity: Math.min(1, Math.max(0, (KNOCK_SECONDS - t) * 1.5)),
  };
}

/** 敵の泳ぎ方。scale は大きさの倍率、lean・bend は曲がるときの傾き・反り、beats は 1 秒に尾を振る回数 */
interface FoeLook {
  scale: readonly [x: number, y: number, z: number];
  lean: number;
  bend: number;
  beats: { walk: number; hurry: number };
}
const KOI_LOOK: FoeLook = {
  scale: [1.15, 0.9, 1.15],
  lean: 0.1,
  bend: 0.15,
  beats: { walk: 0.6, hurry: 1.5 },
};
const SEA_LOOK: FoeLook = {
  scale: [1, 1, 1],
  lean: 0.12,
  bend: 0.12,
  beats: { walk: 0.55, hurry: 1.3 },
};
const LOOKS: Record<FishId, FoeLook> = {
  'white-koi': KOI_LOOK,
  'red-koi': KOI_LOOK,
  tuna: SEA_LOOK,
  'gold-tuna': SEA_LOOK,
  shark: SEA_LOOK,
  'kid-shark': SEA_LOOK,
  'big-shark': SEA_LOOK,
  orca: { ...SEA_LOOK, scale: [1.06, 1.06, 1.06] },
  megalodon: SEA_LOOK,
};

/** 敵の見た目の大きさ。hunt では、自分より小さく見せる */
const sizeIn = ({ config }: SceneState) => (config.kind === 'hunt' ? 1.25 : 1.9);

/** 模型を、泳ぐ物の位置と向きに置く */
export function placeFish(model: FishModel, fish: Fish, lean: number): void {
  model.root.position.set(fish.x, fish.y, fish.z);
  model.root.rotation.set(-fish.rate * lean, fish.h, fish.p);
}

function markOf(foe: Foe, over: SceneState['over']): MarkKind {
  if (over) return 'none';
  if (foe.lost > 0) return 'lost';
  return foe.mode === 'warn' || foe.mode === 'chase' ? 'seen' : 'none';
}

interface FoeView {
  model: FishModel;
  mark: ReturnType<typeof makeMark>;
  beat: number;
  /** 自分がやられた後に、泳ぎ去る位置 */
  leaving?: Fish;
  /** 体当たりされた所と、飛ばされる向き */
  knocked?: { from: Fish; away: number; time: number };
}

/** 場面にいる敵の描画。泳ぐ・泳ぎ去る・飛ばされる */
export function makeFoes({ fish, foeExit }: StageConfig, first: SceneState) {
  const look = LOOKS[fish.foe];
  const size = sizeIn(first);
  const willFade = first.config.kind === 'hunt' && foeExit === 'knocked';
  const views = first.foes.map((_, i): FoeView => {
    const model = makeFish(fish.foe);
    model.root.scale.set(...look.scale).multiplyScalar(size);
    // 始めから透ける材質にしておき、当たった瞬間にシェーダーを作り直さない
    if (willFade) model.setOpacity(1);
    return { model, mark: makeMark(), beat: i * 0.3 };
  });

  function drawSwimming(view: FoeView, foe: Fish, mark: MarkKind, beats: number): void {
    view.beat += beats;
    placeFish(view.model, foe, look.lean);
    view.model.setPose({ beat: view.beat, turn: -foe.rate * look.bend, amp: 0.15 });
    view.mark.show(mark, foe);
  }

  /** 自分がやられた後。その場に重ならないよう、曲がりながら泳ぎ去る */
  function drawLeaving(view: FoeView, foe: Foe, dt: number): void {
    view.leaving ??= { ...foe, p: 0, rate: 1 };
    view.leaving.h += dt * 0.8;
    moveForward(view.leaving, dt * 5);
    drawSwimming(view, view.leaving, 'none', dt * look.beats.hurry);
  }

  /** 体当たりされた後。回りながら飛ばされ、薄くなって消える */
  function drawKnocked(view: FoeView, foe: Foe, me: Fish, dt: number): void {
    const away = Math.atan2(foe.z - me.z, foe.x - me.x);
    view.knocked ??= { from: { ...foe }, away, time: 0 };
    const knocked = view.knocked;
    knocked.time += dt;
    const { push, lift, spin, roll, opacity } = knockAt(knocked.time);
    const at = {
      ...knocked.from,
      x: knocked.from.x + Math.cos(knocked.away) * push,
      y: knocked.from.y + lift,
      z: knocked.from.z + Math.sin(knocked.away) * push,
    };
    placeFish(view.model, at, 0);
    view.model.root.rotation.x = roll;
    view.model.root.rotation.y = spin - knocked.away;
    view.model.setPose({ beat: knocked.time * 3, turn: 0, amp: 0.22 });
    view.model.setOpacity(opacity);
    view.model.root.visible = opacity > 0;
    view.mark.root.visible = opacity > 0;
    view.mark.show(knocked.time < KNOCK_MARK_SECONDS ? 'seen' : 'none', at);
  }

  return {
    roots: views.flatMap(({ model, mark }): THREE.Object3D[] => [model.root, mark.root]),
    update(state: SceneState, dt: number): void {
      views.forEach((view, i) => {
        const foe = state.foes[i];
        const visible = !!foe && !foe.gone;
        view.model.root.visible = visible;
        view.mark.root.visible = visible;
        if (!foe) return;
        if (foe.gone) {
          if (foeExit === 'knocked') drawKnocked(view, foe, state.me, dt);
        } else if (state.over === 'lose') drawLeaving(view, foe, dt);
        else {
          const beats = foe.mode === 'walk' ? look.beats.walk : look.beats.hurry;
          drawSwimming(view, foe, markOf(foe, state.over), dt * beats);
        }
      });
    },
    /** 芝居に出る 1 匹目を、決まった所に描く。beats は 1 秒に尾を振る回数 */
    drawActor(actor: Fish, mark: MarkKind, beats: number, dt: number): void {
      const [view] = views;
      if (view) drawSwimming(view, actor, mark, dt * beats);
    },
  };
}
