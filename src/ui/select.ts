import type { Best } from '../save';
import { KOI } from '../stages/koi';
import { clock, createPanel } from './panel';

/** 泳いでいる魚の上に、見えないボタンを重ねる */
export function createSelect(best: Best, onPick: () => void): HTMLElement {
  const record = best.koi === undefined ? '' : clock(best.koi);
  const html = `<button class="fish" aria-label="${KOI.name}で あそぶ"></button>
    <div class="name"><h2>${KOI.name}</h2>${record}</div>`;
  return createPanel('select', html, onPick);
}
