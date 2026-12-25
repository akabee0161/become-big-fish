// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { type Flow, START, advance } from '../flow';
import type { StageId } from '../rules/types';
import { createSelect } from './select';

const buttonsOf = (root: HTMLElement) => [...root.querySelectorAll('button')];
/** 指を離す。jsdom では、どのボタンも 0 の位置にある */
const release = (button: HTMLElement | undefined, pointerId: number) =>
  button?.dispatchEvent(new PointerEvent('pointerup', { pointerId, clientX: 0, clientY: 0 }));

it('ボタンは「コイで あそぶ」「マグロで あそぶ」の順に 2 つ', () => {
  const labels = buttonsOf(createSelect({}, vi.fn())).map((b) => b.getAttribute('aria-label'));
  expect(labels).toEqual(['コイで あそぶ', 'マグロで あそぶ']);
});

it('押した魚の id で onPick を呼ぶ', () => {
  const onPick = vi.fn();
  for (const button of buttonsOf(createSelect({}, onPick))) button.click();
  expect(onPick.mock.calls).toEqual([['koi'], ['tuna']]);
});

it('記録がある魚だけに時間が出る', () => {
  const root = createSelect({ tuna: 63 }, vi.fn());
  expect([...root.querySelectorAll('.name')].map((name) => name.textContent?.trim())).toEqual([
    'コイ',
    'マグロ1:03',
  ]);
  expect(root.querySelectorAll('p.clock')).toHaveLength(1);
});

it('両方のボタンを続けて押しても、始まるのは先に離した方だけ', () => {
  let flow: Flow = { ...START, screen: 'select' };
  const onPick = (stage: StageId) => {
    flow = advance(flow, { type: 'pick', stage });
  };
  const [koi, tuna] = buttonsOf(createSelect({}, onPick));
  release(tuna, 2);
  release(koi, 1);
  expect(flow).toMatchObject({ screen: 'play', stage: 'tuna', scene: 0 });
});
