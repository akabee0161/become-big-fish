import { createPanel, icon } from './panel';

export interface FinalePanel {
  root: HTMLElement;
  /** 画面を白くする強さ（0〜1） */
  setFlash(strength: number): void;
}

/** 見るだけの場面の重ね物。白い光と、最後まで飛ばすボタン */
export function createFinalePanel(onSkip: () => void): FinalePanel {
  const html = `<div class="flash"></div>
    <button class="small" aria-label="とばす">${icon('skip')}</button>`;
  const root = createPanel('finale', html, onSkip);
  const flash = root.querySelector<HTMLElement>('.flash');
  return {
    root,
    setFlash(strength) {
      if (flash) flash.style.opacity = String(strength);
    },
  };
}
