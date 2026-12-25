import type { FpsRow } from '../fps';
import type { Stall } from '../stopwatch';

/** 画面ごとに 1 行。「止まった時間（内訳） コマ/秒の平均/最低」 */
export function debugRows(stalls: readonly Stall[], fps: readonly FpsRow[]): Map<string, string> {
  const rows = new Map<string, string>();
  for (const { label, ms, parts } of stalls) {
    const [shape, picture, shader] = [parts.shape, parts.picture, parts.shader].map(Math.round);
    rows.set(label, `${Math.round(ms)}ms（形 ${shape}・絵 ${picture}・シェーダー ${shader}）`);
  }
  for (const { label, average, least } of fps) {
    const speed = `${average.toFixed(0)}/${least.toFixed(0)}`;
    rows.set(label, [rows.get(label), speed].filter(Boolean).join(' '));
  }
  return rows;
}

/** 確認用。切り替わりで止まった時間とコマ/秒を、画面の左下に出す */
export function createFpsPanel() {
  const root = document.createElement('pre');
  root.className = 'fps';
  return {
    root,
    /** only を渡すと、その画面の行だけを出す */
    show(rows: Map<string, string>, only?: string): void {
      root.textContent = [...rows]
        .filter(([label]) => only === undefined || label === only)
        .map(([label, text]) => `${label} ${text}`)
        .join('\n');
    },
  };
}
