import { createPanel, icon } from './panel';

export function createRetry(onAgain: () => void): HTMLElement {
  const html = `<button class="round" aria-label="もういちど">${icon('again')}</button>`;
  return createPanel('retry', html, onAgain);
}
