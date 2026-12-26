import { icon, onPress } from './panel';

/** 音を消す・出すボタン。1 つを作り、どの画面でも使い回す */
export function createSoundButton(onChange: (muted: boolean) => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.className = 'small sound-button';
  let muted = false;
  const show = () => {
    button.innerHTML = icon(muted ? 'muted' : 'sound');
    button.setAttribute('aria-label', muted ? 'おとを だす' : 'おとを けす');
  };
  onPress(button, () => {
    muted = !muted;
    show();
    onChange(muted);
  });
  show();
  return button;
}
