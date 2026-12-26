import { KOI } from '../stages/koi';
import { RESCUE_SECONDS, SCARE_SECONDS, canSkip, rescueAt, scareAt, settleIntro } from './intro';
import { seeded } from './rnd';
import { newScene } from './scene';
import { startFish } from './swim';
import type { Hide } from './types';

const HIDE: Hide = { x: 6, z: 6, r: 1.9 };
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);
const times = (from: number, to: number) =>
  Array.from({ length: Math.round((to - from) * 60) + 1 }, (_, i) => from + i / 60);

it('小魚は外から来て 2.5 秒までに水草へ入り、4 秒まで出ない', () => {
  expect(flat(rescueAt(0, HIDE).prey, HIDE)).toBeGreaterThan(5);
  for (const t of times(2.5, RESCUE_SECONDS)) {
    expect(flat(rescueAt(t, HIDE).prey, HIDE)).toBeLessThan(HIDE.r);
  }
});

it('赤い魚は小魚に 1.2 より近づかない', () => {
  for (const t of times(0, RESCUE_SECONDS)) {
    const { prey, hunter } = rescueAt(t, HIDE);
    expect(flat(prey, hunter)).toBeGreaterThan(1.2);
  }
});

it('mark は 追う間 chase、小魚が入った後 lost', () => {
  for (const t of times(0.5, RESCUE_SECONDS)) {
    const { prey, mark } = rescueAt(t, HIDE);
    expect(mark).toBe(flat(prey, HIDE) < HIDE.r ? 'lost' : 'chase');
  }
});

it('どちらの魚も、いきなり離れた所へ飛ばない', () => {
  for (const t of times(0, RESCUE_SECONDS - 1 / 60)) {
    const [a, b] = [rescueAt(t, HIDE), rescueAt(t + 1 / 60, HIDE)];
    expect(flat(a.prey, b.prey)).toBeLessThan(0.12);
    expect(flat(a.hunter, b.hunter)).toBeLessThan(0.12);
  }
});

it('t が 0 未満や終わりの後でも、位置は有限の数', () => {
  for (const t of [-10, 0, 100]) {
    const { prey, hunter } = rescueAt(t, HIDE);
    const { foe } = scareAt(t, startFish());
    for (const { x, z, h } of [prey, hunter, foe]) {
      expect([x, z, h].every(Number.isFinite)).toBe(true);
    }
  }
});

it('scareAt の赤い魚は、0.6 秒から自分と反対へ離れていく', () => {
  const me = { ...startFish(), x: 2, z: -3, h: 1 };
  const far = (t: number) => flat(scareAt(t, me).foe, me);
  expect(far(0.5)).toBeCloseTo(far(0));
  expect(scareAt(0.3, me).mark).toBe('seen');
  for (const t of times(0.65, SCARE_SECONDS - 0.1)) expect(far(t + 0.1)).toBeGreaterThan(far(t));
});

it('settleIntro は、芝居の終わりの所（高さも）から場面を始めさせ、すぐには気づかせない', () => {
  const [, config] = KOI.scenes;
  const state = newScene(config, { rocks: [], hides: [HIDE], gate: { x: 16, z: 0 } }, seeded(1));
  const { hunter } = rescueAt(RESCUE_SECONDS, HIDE);
  settleIntro(state);
  expect(state.foes[0]).toMatchObject({ ...hunter, mode: 'walk', left: config.tuning.rest });
  expect(state.foes[0]?.y).toBe(1.8);
  expect(flat(hunter, state.me)).toBeGreaterThan(7.5);
});

it('settleIntro は、驚いて逃げた所から場面 3 を始めさせ、敵のいない場面 1 は変えない', () => {
  const layout = { rocks: [], hides: [HIDE], gate: { x: 16, z: 0 } };
  const hunt = newScene(KOI.scenes[2], layout, seeded(1));
  settleIntro(hunt);
  expect(hunt.foes[0]).toMatchObject(scareAt(SCARE_SECONDS, hunt.me).foe);
  const eat = newScene(KOI.scenes[0], layout, seeded(1));
  settleIntro(eat);
  expect(eat).toEqual(newScene(KOI.scenes[0], layout, seeded(1)));
});

it('芝居は、伝えたいことを見せ終わるまで飛ばせない', () => {
  const lostAt = times(0, RESCUE_SECONDS).find((t) => rescueAt(t, HIDE).mark === 'lost') ?? 0;
  expect(canSkip('hide', lostAt + 0.5)).toBe(false);
  expect(canSkip('hide', 2.6)).toBe(true);
  expect(canSkip('hunt', 0.6)).toBe(false);
  expect(canSkip('hunt', 1.1)).toBe(true);
});
