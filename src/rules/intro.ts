import { clamp, wrap } from './swim';
import type { Fish, Hide, SceneState } from './types';

/** 芝居の間の魚の位置と向き */
export interface Actor {
  x: number;
  y: number;
  z: number;
  h: number;
}

/** 小魚が水草へ逃げ込んで助かる芝居と、赤い魚が驚いて逃げる芝居の長さ */
export const RESCUE_SECONDS = 4;
export const SCARE_SECONDS = 1.5;

const SPEED = 3.1;
const PREY_START = 7;
/** 小魚と赤い魚の間 */
const GAP = 2.4;
/** 赤い魚が見失ってから、止まるまでに進む長さと、止まりやすさ */
const SLIDE = 1.1;
const SLIDE_EASE = SLIDE / SPEED;
const LEAVE_AT = 2.7;

const SCARE_AT = 0.6;
const SCARE_DISTANCE = 5.5;

interface Direction {
  x: number;
  z: number;
}

const rotate = ({ x, z }: Direction, angle: number): Direction => ({
  x: x * Math.cos(angle) - z * Math.sin(angle),
  z: x * Math.sin(angle) + z * Math.cos(angle),
});
const headingOf = ({ x, z }: Direction) => Math.atan2(-z, x);
const turnBetween = (from: number, to: number, amount: number) =>
  wrap(from + wrap(to - from) * clamp(amount, 0, 1));

/**
 * 水草へ逃げ込む小魚と、見失う赤い魚の、t 秒目の位置。
 * 場面の始めの自分（中心）から見て、手前から奥の水草へ泳ぐ
 */
export function rescueAt(
  t: number,
  hide: Hide,
): { prey: Actor; hunter: Actor; mark: 'none' | 'chase' | 'lost' } {
  const time = clamp(t, 0, RESCUE_SECONDS);
  const far = Math.hypot(hide.x, hide.z);
  const away = far > 0 ? { x: hide.x / far, z: hide.z / far } : { x: 1, z: 0 };
  const inward = rotate(away, 0.4);
  const aside = rotate(inward, -Math.PI / 2);
  const at = (back: number, side: number): Direction => ({
    x: hide.x - inward.x * back + aside.x * side,
    z: hide.z - inward.z * back + aside.z * side,
  });

  const preyBack = Math.max(0.2, PREY_START - SPEED * time);
  const enteredAt = (PREY_START - hide.r) / SPEED;
  const since = Math.max(0, time - enteredAt);
  const slid = SLIDE * (1 - Math.exp(-since / SLIDE_EASE));
  const hunterBack = PREY_START + GAP - SPEED * Math.min(time, enteredAt) - slid;
  const leaving = Math.max(0, time - LEAVE_AT);

  const forward = headingOf(inward);
  const search = 0.5 * Math.sin(since * 5) * Math.min(1, since * 2);
  return {
    prey: { ...at(preyBack, 0), y: 1.5, h: forward },
    hunter: {
      ...at(hunterBack, 1.6 * leaving ** 2),
      y: 1.8,
      h: turnBetween(wrap(forward + search), headingOf(aside), leaving / 0.6),
    },
    mark: time <= 0 ? 'none' : time > enteredAt ? 'lost' : 'chase',
  };
}

/** 大きくなった自分を見て驚き、逃げていく赤い魚の、t 秒目の位置 */
export function scareAt(t: number, me: Fish): { foe: Actor; mark: 'none' | 'seen' } {
  const time = clamp(t, 0, SCARE_SECONDS);
  const fled = Math.max(0, time - SCARE_AT);
  const distance = SCARE_DISTANCE + (3.5 * fled ** 2) / (fled + 0.2);
  return {
    foe: {
      x: me.x + Math.cos(me.h) * distance,
      y: 2,
      z: me.z - Math.sin(me.h) * distance,
      h: turnBetween(wrap(me.h + Math.PI), wrap(me.h + 0.01), fled / 0.4),
    },
    mark: t > 0 ? 'seen' : 'none',
  };
}

/** 芝居に出た赤い魚を、終わりの所に置いて場面を始める。しばらくは気づかない */
export function settleIntro(state: SceneState): void {
  const [foe] = state.foes;
  const [hide] = state.hides;
  if (!foe) return;
  const actor =
    state.config.kind === 'hide' && hide
      ? rescueAt(RESCUE_SECONDS, hide).hunter
      : scareAt(SCARE_SECONDS, state.me).foe;
  Object.assign(foe, actor, { mode: 'walk', left: state.config.tuning.rest, to: null });
}

/** 芝居を飛ばせるようになる秒数。水草で助かる所と、赤い魚が逃げ出す所までは見せる */
const SKIP_FROM = { hide: 2.5, hunt: 1 } as const;

/** うっかり押しただけで飛ばないよう、伝えたいことを見せ終わってから飛ばせるようにする */
export function canSkip(kind: 'hide' | 'hunt', time: number): boolean {
  return time >= SKIP_FROM[kind];
}
