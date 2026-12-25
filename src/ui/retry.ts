import { createPanel, icon, onPress } from './panel';

/** やられた画面。もう一度遊ぶか、選ぶ画面へ戻るか */
export function createRetry(onAgain: () => void, onHome: () => void): HTMLElement {
  const html = `<div class="choices">
    <button class="round" aria-label="もういちど">${icon('again')}</button>
    <button class="round quiet-button" aria-label="やめて さかなを えらぶ">${icon('home')}</button></div>`;
  const root = createPanel('retry', html, onAgain);
  onPress(root.querySelector('.quiet-button'), onHome);
  return root;
}
