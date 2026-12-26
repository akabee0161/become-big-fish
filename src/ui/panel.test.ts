// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onPress } from './panel';

let button: HTMLButtonElement;
const press = vi.fn();

const pointerDown = (pointerId = 0) =>
  button.dispatchEvent(new PointerEvent('pointerdown', { pointerId }));
const pointerUp = (x: number, y: number, extra: PointerEventInit = {}) =>
  button.dispatchEvent(new PointerEvent('pointerup', { clientX: x, clientY: y, ...extra }));

beforeEach(() => {
  button = document.createElement('button');
  button.getBoundingClientRect = () => new DOMRect(100, 100, 50, 50);
  document.body.append(button);
  press.mockReset();
  onPress(button, press);
});
afterEach(() => button.remove());

describe('ボタンを押す', () => {
  it('ほかの指で泳いでいて click が来なくても、指を離すと動く', () => {
    pointerDown(2);
    pointerUp(120, 120, { pointerId: 2, isPrimary: false });
    expect(press).toHaveBeenCalledTimes(1);
  });

  it('指を離した後に click が続いても、1 回しか動かない', () => {
    pointerDown();
    pointerUp(120, 120);
    button.dispatchEvent(new MouseEvent('click', { detail: 1 }));
    expect(press).toHaveBeenCalledTimes(1);
  });

  it('キーボードで押すと動く', () => {
    button.click();
    expect(press).toHaveBeenCalledTimes(1);
  });

  it('ボタンの外へずらして離す・右クリックでは、動かない', () => {
    pointerDown();
    pointerUp(200, 120);
    pointerDown();
    pointerUp(120, 120, { button: 2 });
    expect(press).not.toHaveBeenCalled();
  });

  it('外で離しても届くよう、押し始めた指を捕まえておく', () => {
    const capture = vi.fn();
    button.setPointerCapture = capture;
    pointerDown(3);
    expect(capture).toHaveBeenCalledWith(3);
  });

  it('前の画面から触れたままの指を、この上で離しても動かない', () => {
    pointerDown(1);
    pointerUp(120, 120, { pointerId: 2 });
    expect(press).not.toHaveBeenCalled();
  });

  it('途中で取り消された指は、押したことにしない', () => {
    pointerDown(1);
    button.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 }));
    pointerUp(120, 120, { pointerId: 1 });
    expect(press).not.toHaveBeenCalled();
  });
});
