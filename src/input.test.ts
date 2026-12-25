// @vitest-environment jsdom
import { type Input, createInput } from './input';

let target: HTMLElement;
let input: Input;

function pointer(type: string, id: number, x: number, y: number) {
  target.dispatchEvent(
    new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true }),
  );
}
const key = (type: string, name: string, repeat = false) =>
  target.dispatchEvent(new KeyboardEvent(type, { key: name, bubbles: true, repeat }));

beforeEach(() => {
  target = document.createElement('div');
  document.body.append(target);
  input = createInput(target);
});
afterEach(() => {
  input.dispose();
  target.remove();
});

it('何もしなければ null', () => expect(input.read()).toBeNull());

it('押した所から右へ 64px で turn は 1、上へ 64px で rise は 1', () => {
  pointer('pointerdown', 1, 100, 200);
  pointer('pointermove', 1, 164, 136);
  expect(input.read()).toEqual({ turn: 1, rise: 1 });
  pointer('pointermove', 1, -500, 900);
  expect(input.read()).toEqual({ turn: -1, rise: -1 });
});

it('ずれが 8% 未満なら 0', () => {
  pointer('pointerdown', 1, 100, 200);
  pointer('pointermove', 1, 105, 196);
  const want = input.read();
  expect(want?.turn).toBeCloseTo(0);
  expect(want?.rise).toBeCloseTo(0);
});

it('離すと null', () => {
  pointer('pointerdown', 1, 100, 200);
  pointer('pointermove', 1, 164, 200);
  pointer('pointerup', 1, 164, 200);
  expect(input.read()).toBeNull();
});

it('2 本目の指は無視し、2 本目を離しても 1 本目が効き続ける', () => {
  pointer('pointerdown', 1, 100, 200);
  pointer('pointermove', 1, 164, 200);
  pointer('pointerdown', 2, 300, 300);
  pointer('pointermove', 2, 200, 300);
  expect(input.read()?.turn).toBe(1);
  pointer('pointerup', 2, 200, 300);
  expect(input.read()?.turn).toBe(1);
});

it('reset のあとは、押したままの指を動かしても null', () => {
  pointer('pointerdown', 1, 100, 200);
  input.reset();
  pointer('pointermove', 1, 164, 200);
  expect(input.read()).toBeNull();
  pointer('pointerup', 1, 164, 200);
  pointer('pointerdown', 1, 100, 200);
  pointer('pointermove', 1, 164, 200);
  expect(input.read()?.turn).toBe(1);
});

it('reset のあとは、押したままのキーの繰り返しも効かない', () => {
  key('keydown', 'ArrowLeft');
  input.reset();
  key('keydown', 'ArrowLeft', true);
  expect(input.read()).toBeNull();
});

it('矢印キーで動き、blur でキーが離れた扱いになる', () => {
  key('keydown', 'ArrowRight');
  key('keydown', 'ArrowUp');
  expect(input.read()).toEqual({ turn: 1, rise: 1 });
  key('keyup', 'ArrowUp');
  expect(input.read()).toEqual({ turn: 1, rise: 0 });
  window.dispatchEvent(new Event('blur'));
  expect(input.read()).toBeNull();
});

it('onFirstMove は、本人が向きを変えたときに 1 回だけ呼ぶ', () => {
  const moved = vi.fn();
  input.onFirstMove(moved);
  pointer('pointerdown', 1, 100, 200);
  pointer('pointermove', 1, 102, 200);
  expect(moved).not.toHaveBeenCalled();
  pointer('pointermove', 1, 140, 200);
  pointer('pointermove', 1, 160, 200);
  key('keydown', 'ArrowLeft');
  expect(moved).toHaveBeenCalledTimes(1);
});

it('dispose のあとは反応しない', () => {
  input.dispose();
  key('keydown', 'ArrowRight');
  pointer('pointerdown', 1, 100, 200);
  expect(input.read()).toBeNull();
});
