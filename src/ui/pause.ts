import { createPanel, icon, onPress } from './panel';

/** 途中で止めた画面。続けるか、選ぶ画面へ戻るか */
export function createPause(onContinue: () => void, onQuit: () => void): HTMLElement {
  const html = `<div class="choices">
    <button class="round" aria-label="つづける">${icon('play')}</button>
    <button class="round quiet-button" aria-label="やめて さかなを えらぶ">${icon('home')}</button></div>`;
  const root = createPanel('pause', html, onContinue);
  onPress(root.querySelector('.quiet-button'), onQuit);
  return root;
}
