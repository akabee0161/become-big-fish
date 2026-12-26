import { formatSeconds } from './time';

const ICONS = {
  play: '<path d="M8 5v14l12-7Z"/>',
  again: '<path class="line" d="M19 12a7 7 0 1 1-2.2-5.1"/><path d="M20.5 2.5v7h-7Z"/>',
  skip: '<path d="M3 5v14l8-7Zm8 0v14l8-7Zm8 0h2.6v14H19Z"/>',
  sound:
    '<path d="M3 9v6h4l6 5V4L7 9Z"/><path class="line" d="M16 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  muted: '<path d="M3 9v6h4l6 5V4L7 9Z"/><path class="line" d="m16 9 6 6m0-6-6 6"/>',
  home: '<path d="M12 3 2 12h3v9h5v-6h4v6h5v-9h3Z"/>',
  clock: '<circle class="line" cx="12" cy="12" r="9"/><path class="line" d="M12 7v5l3.5 2"/>',
  crown: '<path d="M3 19h18l1-12-6 4-4-7-4 7-6-4Z"/>',
} as const;

export const icon = (name: keyof typeof ICONS) =>
  `<svg class="icon ${name}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

/** 時計の絵と時間 */
export const clock = (seconds: number) =>
  `<p class="clock">${icon('clock')}<span>${formatSeconds(seconds)}</span></p>`;

/**
 * ボタンが押されたら press を呼ぶ。
 * ほかの指で泳いでいる間は、ブラウザが click を出さないので、指を離したことで判断する。
 * 触れ始めもこのボタンだった指だけを数える。前の画面から残った指では動かない。
 * click は、キーボードで押したとき（detail が 0）だけ使う
 */
export function onPress(button: Element | null, press: () => void): void {
  const fingers = new Set<number>();
  button?.addEventListener('pointerdown', (event) => {
    const { pointerId } = event as PointerEvent;
    fingers.add(pointerId);
    // マウスは、ボタンの外で離すと pointerup が届かず、押したままだと覚え続けてしまう
    button.setPointerCapture?.(pointerId);
  });
  button?.addEventListener('pointercancel', (event) => {
    fingers.delete((event as PointerEvent).pointerId);
  });
  button?.addEventListener('pointerup', (event) => {
    const { button: which, clientX: x, clientY: y, pointerId } = event as PointerEvent;
    if (!fingers.delete(pointerId)) return;
    const { left, right, top, bottom } = button.getBoundingClientRect();
    if (which === 0 && x >= left && x <= right && y >= top && y <= bottom) press();
  });
  button?.addEventListener('click', (event) => {
    if ((event as MouseEvent).detail === 0) press();
  });
}

/** 画面の上に重ねる 1 枚。press を渡すと、html の中の最初のボタンを押したときに呼ぶ */
export function createPanel(name: string, html: string, press?: () => void): HTMLElement {
  const root = document.createElement('div');
  root.className = `panel ${name}`;
  root.innerHTML = html;
  if (press) onPress(root.querySelector('button'), press);
  return root;
}
