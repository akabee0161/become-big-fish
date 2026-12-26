/** 画面を作る仕事の種類。形を作る・絵を作る・シェーダーを作る */
export type Part = 'shape' | 'picture' | 'shader';
export type Parts = Record<Part, number>;

export interface Stopwatch {
  /** work にかかった時間を part に足す。中で別の part を測ったら、その分は外側から引く */
  time<T>(part: Part, work: () => T): T;
  /** 今までの合計（ミリ秒）を返し、0 に戻す */
  take(): Parts;
}

const nothing = (): Parts => ({ shape: 0, picture: 0, shader: 0 });

export function createStopwatch(now: () => number): Stopwatch {
  let total = nothing();
  /** 今測っている仕事の中で、別に測り終えた時間 */
  let inner = 0;
  return {
    time(part, work) {
      const [start, outer] = [now(), inner];
      inner = 0;
      try {
        return work();
      } finally {
        const spent = now() - start;
        total[part] += spent - inner;
        inner = outer + spent;
      }
    },
    take() {
      const taken = total;
      total = nothing();
      return taken;
    },
  };
}

/** 本編で使う 1 つ。形・絵・シェーダーを作る所に付け、?debug の表示が読む */
export const stopwatch = createStopwatch(() => performance.now());

/** 画面が変わった後、この間の止まりを切り替わりのせいとみなす */
const AFTER_MS = 1000;

export interface Stall {
  label: string;
  /** いちばん長かったコマの間隔 */
  ms: number;
  /** その間隔の中で、作るのにかかった時間 */
  parts: Parts;
}

/** 画面の切り替わりごとの、いちばん長く止まった時間の記録 */
export function createStallLog() {
  const rows = new Map<string, Stall>();
  let last: number | undefined;
  let open: { label: string; until: number } | undefined;
  /** 今のコマで用意を進めた画面 */
  let busy: string | undefined;
  let longest: Stall | undefined;
  /** 始めの絵が出るまで。止まりではなく、待った時間 */
  let first: Stall | undefined;
  return {
    /** 画面が変わった。at はその時刻（ミリ秒） */
    enter(label: string, at: number): void {
      last ??= at;
      open = { label, until: at + AFTER_MS };
    },
    /** 今のコマで、次の画面の用意を進めた。次のコマまでの間は、切り替わりと分けて数える */
    prepared(label: string): void {
      busy = label;
    },
    /** コマの始まり。parts は、前のコマの始まりから今までに作った時間 */
    frame(at: number, parts: Parts): void {
      const start = last ?? at;
      last = at;
      const ms = at - start;
      if (busy !== undefined) {
        if (ms > (longest?.ms ?? 0)) longest = { label: `用意（${busy}）`, ms, parts };
        busy = undefined;
        return;
      }
      if (!open) return;
      const { label, until } = open;
      if (start >= until) {
        open = undefined;
        return;
      }
      if (ms > (rows.get(label)?.ms ?? 0)) rows.set(label, { label, ms, parts });
    },
    /** 描くのを止めた。次のコマまでの間は数えない */
    pause(): void {
      last = undefined;
      open = undefined;
      busy = undefined;
    },
    /** 絵が出た。ms はページを開いてからの時間。始めの 1 回だけ覚える */
    shown(label: string, ms: number): void {
      first ??= { label, ms, parts: nothing() };
    },
    /** 画面ごとの記録。最後に、用意でいちばん長く止まった 1 回と、始めの絵が出るまで */
    rows: () => [...rows.values(), ...(longest ? [longest] : []), ...(first ? [first] : [])],
  };
}
