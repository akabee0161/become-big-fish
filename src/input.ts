import type { Want } from './rules/types';

/** 指をこれだけずらすと、いっぱいに曲がる */
const FULL_PX = 64;
/** この割合より小さいずれは、動かしていないとみなす */
const DEAD_ZONE = 0.08;

/** 押している指。x・y は押した所、dx・dy はそこからのずれ（画面の向き、-1..1） */
export interface Touch {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export interface Input {
  /** 今の操作。何もしていなければ null */
  read(): Want | null;
  /** 今の指を返す。操作の印を描くため */
  touch(): Touch | null;
  /** 押したままの指とキーを忘れる。押し直すまで効かない */
  reset(): void;
  /** 本人が初めて向きを変えたときに、1 回だけ fn を呼ぶ */
  onFirstMove(fn: () => void): void;
  dispose(): void;
}

const limit = (value: number) => Math.max(-1, Math.min(1, value));

function soften(value: number): number {
  const size = Math.max(0, Math.abs(value) - DEAD_ZONE) / (1 - DEAD_ZONE);
  return size === 0 ? 0 : Math.sign(value) * size;
}

export function createInput(target: HTMLElement): Input {
  let finger: (Touch & { id: number }) | null = null;
  const keys = new Set<string>();
  let waiting: (() => void)[] = [];

  const read = (): Want | null => {
    const held = (name: string) => (keys.has(name) ? 1 : 0);
    const turn = held('ArrowRight') - held('ArrowLeft');
    const rise = held('ArrowUp') - held('ArrowDown');
    if (turn || rise) return { turn, rise };
    if (!finger) return null;
    return { turn: soften(finger.dx), rise: soften(-finger.dy) };
  };
  const noticeMove = () => {
    const want = read();
    if (!want || (want.turn === 0 && want.rise === 0)) return;
    const calls = waiting;
    waiting = [];
    for (const call of calls) call();
  };
  const reset = () => {
    finger = null;
    keys.clear();
  };

  const listening = new AbortController();
  const { signal } = listening;
  target.addEventListener(
    'pointerdown',
    ({ pointerId, clientX, clientY }) => {
      if (finger) return;
      finger = { id: pointerId, x: clientX, y: clientY, dx: 0, dy: 0 };
      // 指が画面の外へ出ても、離したことが分かるようにする
      if (target.isConnected) target.setPointerCapture?.(pointerId);
    },
    { signal },
  );
  target.addEventListener(
    'pointermove',
    ({ pointerId, clientX, clientY }) => {
      if (finger?.id !== pointerId) return;
      finger.dx = limit((clientX - finger.x) / FULL_PX);
      finger.dy = limit((clientY - finger.y) / FULL_PX);
      noticeMove();
    },
    { signal },
  );
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    target.addEventListener(
      type,
      ({ pointerId }) => {
        if (finger?.id === pointerId) finger = null;
      },
      { signal },
    );
  }
  window.addEventListener(
    'keydown',
    (event) => {
      if (!event.key.startsWith('Arrow')) return;
      event.preventDefault();
      if (event.repeat) return;
      keys.add(event.key);
      noticeMove();
    },
    { signal },
  );
  window.addEventListener('keyup', ({ key }) => keys.delete(key), { signal });
  window.addEventListener('blur', reset, { signal });

  return {
    read,
    touch: () => finger,
    reset,
    onFirstMove(fn) {
      waiting.push(fn);
    },
    dispose() {
      listening.abort();
      reset();
      waiting = [];
    },
  };
}
