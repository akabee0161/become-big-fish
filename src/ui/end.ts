import { clock, createPanel, icon } from './panel';

export function createEnd(seconds: number, isRecord: boolean, onHome: () => void): HTMLElement {
  const html = `<div class="result">${isRecord ? icon('crown') : ''}${clock(seconds)}</div>
    <button class="round" aria-label="さかなを えらぶ">${icon('home')}</button>`;
  return createPanel('end', html, onHome);
}
