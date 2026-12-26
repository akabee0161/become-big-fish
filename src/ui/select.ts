import type { StageConfig, StageId } from '../rules/types';
import type { Best } from '../save';
import { STAGES } from '../stages';
import { clock, createPanel, onPress } from './panel';

const FISH: readonly StageConfig[] = [STAGES.koi, STAGES.tuna, STAGES.shark];

/** 泳いでいる魚の上に、見えないボタンを重ねる。画面を魚の数で等分し、すき間を作らない */
export function createSelect(best: Best, onPick: (stage: StageId) => void): HTMLElement {
  const slots = FISH.map(({ id, name }) => {
    const record = best[id];
    return `<div class="slot"><button class="fish" aria-label="${name}で あそぶ"></button>
      <div class="name"><h2>${name}</h2>${record === undefined ? '' : clock(record)}</div></div>`;
  });
  const root = createPanel('select', slots.join(''));
  root.querySelectorAll('button').forEach((button, i) => {
    const fish = FISH[i];
    if (!fish) return;
    onPress(button, () => {
      // 始まるまで少し待つことがあるので、押せたことを名前の動きで伝える
      if (!root.querySelector('.chosen')) button.parentElement?.classList.add('chosen');
      onPick(fish.id);
    });
  });
  return root;
}
