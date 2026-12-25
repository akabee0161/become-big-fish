import { icon } from './panel';

/** 音を消す・出すボタン。1 つを作り、題と場面の画面で使い回す */
export function createSoundButton(onChange: (muted: boolean) => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.className = 'small';
  let muted = false;
  const show = () => {
    button.innerHTML = icon(muted ? 'muted' : 'sound');
    button.setAttribute('aria-label', muted ? 'おとを だす' : 'おとを けす');
  };
  button.addEventListener('click', () => {
    muted = !muted;
    show();
    onChange(muted);
  });
  show();
  return button;
}
