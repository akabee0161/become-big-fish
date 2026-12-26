// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { type Flow, START, advance } from '../flow';
import type { StageId } from '../rules/types';
import { createSelect } from './select';

const buttonsOf = (root: HTMLElement) => [...root.querySelectorAll('button')];
/** 指で触れる・離す。jsdom では、どのボタンも 0 の位置にある */
const finger = (type: string) => (button: HTMLElement | undefined, pointerId: number) =>
  button?.dispatchEvent(new PointerEvent(type, { pointerId, clientX: 0, clientY: 0 }));
const [touch, release] = [finger('pointerdown'), finger('pointerup')];

it('ボタンは「コイで あそぶ」「マグロで あそぶ」「サメで あそぶ」の順に 3 つ', () => {
  const labels = buttonsOf(createSelect({}, vi.fn())).map((b) => b.getAttribute('aria-label'));
  expect(labels).toEqual(['コイで あそぶ', 'マグロで あそぶ', 'サメで あそぶ']);
});

it('押した魚の id で onPick を呼ぶ', () => {
  const onPick = vi.fn();
  for (const button of buttonsOf(createSelect({}, onPick))) button.click();
  expect(onPick.mock.calls).toEqual([['koi'], ['tuna'], ['shark']]);
});

it('記録がある魚だけに時間が出る', () => {
  const root = createSelect({ shark: 63 }, vi.fn());
  expect([...root.querySelectorAll('.name')].map((name) => name.textContent?.trim())).toEqual([
    'コイ',
    'マグロ',
    'サメ1:03',
  ]);
  expect(root.querySelectorAll('p.clock')).toHaveLength(1);
});

it('2 つのボタンを続けて押しても、始まるのは先に離した方だけ', () => {
  let flow: Flow = { ...START, screen: 'select' };
  const onPick = (stage: StageId) => {
    flow = advance(flow, { type: 'pick', stage });
  };
  const [koi, tuna] = buttonsOf(createSelect({}, onPick));
  touch(koi, 1);
  touch(tuna, 2);
  release(tuna, 2);
  release(koi, 1);
  expect(flow).toMatchObject({ screen: 'play', stage: 'tuna', scene: 0 });
});

it('先に押した魚だけに、選んだ印が付く', () => {
  const root = createSelect({}, vi.fn());
  const [, tuna, shark] = buttonsOf(root);
  tuna?.click();
  shark?.click();
  const marks = [...root.querySelectorAll('.slot')].map((slot) => slot.matches('.chosen'));
  expect(marks).toEqual([false, true, false]);
});
