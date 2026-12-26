import type * as THREE from 'three';
import { Vector3 } from 'three';
import type { Touch } from '../input';
import { HEARTS } from '../rules/scene';
import type { Foe, GameEvent, SceneState } from '../rules/types';
import { hollowAngle } from '../view/gate';
import { icon, onPress } from './panel';

const HEART = 'M12 21C5 15 2 11 2 7.5A5.2 5.2 0 0 1 12 5a5.2 5.2 0 0 1 10 2.5C22 11 19 15 12 21Z';
const CRACK = 'M12 5l-2.5 5 4 2.5-3 5';
const HAND =
  'M20 4a5 5 0 0 1 5 5v13l12 3a6 6 0 0 1 4 7l-3 14a6 6 0 0 1-6 5H20a7 7 0 0 1-5-2L4 36a4 4 0 0 1 6-6l5 4V9a5 5 0 0 1 5-5Z';

export interface Hud {
  root: HTMLElement;
  /** 右上の、ボタンを並べる所 */
  corner: HTMLElement;
  /** lit は、光が門に着いた数 */
  update(state: SceneState, view: { lit: number; camera: THREE.Camera }, touch: Touch | null): void;
  react(events: GameEvent[]): void;
  showFinger(): void;
  hideFinger(): void;
}

function gateIcon(need: number): string {
  const dots = Array.from({ length: need }, (_, i) => {
    const angle = hollowAngle(i, need);
    const x = 40 + Math.cos(angle) * 30;
    const y = 42 - Math.sin(angle) * 30;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2"/>`;
  });
  return `<svg viewBox="0 0 80 48"><path class="stone" d="M10 46V42a30 30 0 0 1 60 0v4"/><path class="door" d="M20 46V42a20 20 0 0 1 40 0v4Z"/>${dots.join('')}</svg>`;
}

const hearts = Array.from(
  { length: HEARTS },
  () => `<svg viewBox="0 0 24 24"><path d="${HEART}"/><path class="crack" d="${CRACK}"/></svg>`,
).join('');

/** 画面の外にいる敵のいる向き。画面の中にいれば null */
function angleOffScreen(foe: Foe, camera: THREE.Camera): number | null {
  const point = new Vector3(foe.x, foe.y, foe.z).applyMatrix4(camera.matrixWorldInverse);
  const inFront = point.z < 0;
  const angle = Math.atan2(-point.y, point.x);
  point.applyMatrix4(camera.projectionMatrix);
  const inside = inFront && Math.abs(point.x) < 0.9 && Math.abs(point.y) < 0.85;
  return inside ? null : angle;
}

/** 場面の間、画面の上に重ねる表示。文字は使わない */
export function createHud(state: SceneState, onPause: () => void, soundButton: HTMLElement): Hud {
  const root = document.createElement('div');
  root.className = 'hud';
  root.innerHTML = `
    <div class="edge shade"></div><div class="edge danger"></div><div class="hit"></div>
    <div class="top"><div class="hearts" role="img">${hearts}</div>
    <div class="gate" role="img">${gateIcon(state.config.need)}</div><div class="corner"><button class="small" aria-label="とめる">${icon('home')}</button></div></div>
    <div class="foe-arrow" hidden></div>
    <div class="stick" hidden><i></i></div>
    <div class="finger" hidden><svg viewBox="0 0 44 54"><path d="${HAND}"/></svg></div>`;
  const find = (selector: string) => root.querySelector<HTMLElement>(selector) as HTMLElement;
  const [heartBox, gate, danger, shade] = ['.hearts', '.gate', '.danger', '.shade'].map(find) as [
    HTMLElement,
    HTMLElement,
    HTMLElement,
    HTMLElement,
  ];
  const [arrow, stick, finger, hit] = ['.foe-arrow', '.stick', '.finger', '.hit'].map(find) as [
    HTMLElement,
    HTMLElement,
    HTMLElement,
    HTMLElement,
  ];
  onPress(root.querySelector('button'), onPause);
  const corner = find('.corner');
  corner.prepend(soundButton);
  const knob = stick.firstElementChild as HTMLElement;
  const circles = [...gate.querySelectorAll('circle')];

  function pointToFoe({ foes, me }: SceneState, camera: THREE.Camera): void {
    const far = (foe: Foe) => Math.hypot(foe.x - me.x, foe.z - me.z);
    const hunter = foes.filter(({ mode }) => mode === 'chase').sort((a, b) => far(a) - far(b))[0];
    danger.classList.toggle('on', !!hunter);
    const angle = hunter ? angleOffScreen(hunter, camera) : null;
    arrow.hidden = angle === null;
    if (angle === null) return;
    const [halfW, halfH] = [window.innerWidth / 2, window.innerHeight / 2];
    const reachX = (halfW - 34) / Math.max(1e-6, Math.abs(Math.cos(angle)));
    const reachY = (halfH - Math.min(110, halfH / 2)) / Math.max(1e-6, Math.abs(Math.sin(angle)));
    const reach = Math.min(reachX, reachY);
    const x = halfW + Math.cos(angle) * reach;
    const y = halfH + Math.sin(angle) * reach;
    arrow.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${angle}rad)`;
  }

  function drawStick(touch: Touch | null): void {
    stick.hidden = !touch;
    if (!touch) return;
    stick.style.left = `${touch.x}px`;
    stick.style.top = `${touch.y}px`;
    knob.style.translate = `${touch.dx * 48}px ${touch.dy * 48}px`;
  }

  return {
    root,
    corner,
    update(now, { lit, camera }, touch) {
      [...heartBox.children].forEach((heart, i) => heart.classList.toggle('lost', i >= now.hp));
      heartBox.setAttribute('aria-label', `ハート ${now.hp}`);
      circles.forEach((circle, i) => circle.classList.toggle('lit', i < lit));
      gate.classList.toggle('open', now.open && lit >= now.config.need);
      gate.setAttribute('aria-label', `もん ${lit} / ${now.config.need}`);
      shade.classList.toggle('on', now.hidden);
      pointToFoe(now, camera);
      drawStick(touch);
    },
    react(events) {
      if (!events.includes('bite')) return;
      hit.classList.remove('on');
      void hit.offsetWidth; // 続けてかまれたときも、始めから光らせる
      hit.classList.add('on');
    },
    showFinger() {
      finger.hidden = false;
    },
    hideFinger() {
      finger.hidden = true;
    },
  };
}
