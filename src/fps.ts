/** 遅さをならして見る長さ */
const WINDOW_MS = 1000;

export interface FpsRow {
  label: string;
  /** 1 秒あたりのコマ数の平均 */
  average: number;
  /** いちばん遅かった 1 秒のコマ数。まだ 1 秒たっていなければ平均と同じ */
  least: number;
}

interface Total {
  frames: number;
  ms: number;
  least: number;
}

/** 場面ごとのコマ/秒の記録。確認用の表示に使う */
export function createFpsLog() {
  const totals = new Map<string, Total>();
  let last: { label: string; at: number } | undefined;
  let run = { frames: 0, ms: 0 };
  return {
    /** 1 コマ描いた。at はその時刻（ミリ秒） */
    add(label: string, at: number): void {
      const before = last;
      last = { label, at };
      // 画面が変わるまでの間は、前の画面を描くのにかかった時間なので数えない
      if (before?.label !== label) {
        run = { frames: 0, ms: 0 };
        return;
      }
      const total = totals.get(label) ?? { frames: 0, ms: 0, least: Number.POSITIVE_INFINITY };
      totals.set(label, total);
      const ms = at - before.at;
      total.frames++;
      total.ms += ms;
      run.frames++;
      run.ms += ms;
      if (run.ms < WINDOW_MS) return;
      total.least = Math.min(total.least, (run.frames * 1000) / run.ms);
      run = { frames: 0, ms: 0 };
    },
    /** 描くのを止めた。次のコマまでの間は数えない */
    pause(): void {
      last = undefined;
      run = { frames: 0, ms: 0 };
    },
    rows(): FpsRow[] {
      return [...totals].map(([label, { frames, ms, least }]) => {
        const average = (frames * 1000) / ms;
        return { label, average, least: Math.min(least, average) };
      });
    },
  };
}
