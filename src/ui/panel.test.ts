// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onPress } from './panel';

let button: HTMLButtonElement;
const press = vi.fn();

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
    pointerUp(120, 120, { pointerId: 2, isPrimary: false });
    expect(press).toHaveBeenCalledTimes(1);
  });

  it('指を離した後に click が続いても、1 回しか動かない', () => {
    pointerUp(120, 120);
    button.dispatchEvent(new MouseEvent('click', { detail: 1 }));
    expect(press).toHaveBeenCalledTimes(1);
  });

  it('キーボードで押すと動く', () => {
    button.click();
    expect(press).toHaveBeenCalledTimes(1);
  });

  it('ボタンの外へずらして離す・右クリックでは、動かない', () => {
    pointerUp(200, 120);
    pointerUp(120, 120, { button: 2 });
    expect(press).not.toHaveBeenCalled();
  });
});
