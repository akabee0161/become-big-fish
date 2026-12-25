import { createPanel, icon } from './panel';

export function createTitle(onStart: () => void, soundButton: HTMLElement): HTMLElement {
  const html = `<h1>めざせ<br>オオモノ</h1>
    <button class="round" aria-label="はじめる">${icon('play')}</button>`;
  const root = createPanel('title', html, onStart);
  root.append(soundButton);
  return root;
}
