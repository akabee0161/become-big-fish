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

/** 画面の上に重ねる 1 枚。html の中のボタンを押すと onPress を呼ぶ */
export function createPanel(name: string, html: string, onPress: () => void): HTMLElement {
  const root = document.createElement('div');
  root.className = `panel ${name}`;
  root.innerHTML = html;
  root.querySelector('button')?.addEventListener('click', onPress);
  return root;
}
