import { createPanel, icon } from './panel';

export function createTitle(onStart: () => void): HTMLElement {
  const html = `<h1>めざせ<br>オオモノ</h1>
    <button class="round" aria-label="はじめる">${icon('play')}</button>`;
  return createPanel('title', html, onStart);
}
