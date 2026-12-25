import type { FpsRow } from '../fps';

/** 確認用。場面ごとのコマ/秒を、画面の左下に出す */
export function createFpsPanel() {
  const root = document.createElement('pre');
  root.className = 'fps';
  return {
    root,
    show(rows: FpsRow[]): void {
      root.textContent = rows
        .map((row) => `${row.label} 平均 ${row.average.toFixed(0)}・最低 ${row.least.toFixed(0)}`)
        .join('\n');
    },
  };
}
