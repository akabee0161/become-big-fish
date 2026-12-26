import type * as THREE from 'three';
import { paint } from './koi-skin';
import { type Rows, shadeRows } from './sea-fish-shape';

/** 色の上に描き足す、もようやきず */
export type Marks = (g: CanvasRenderingContext2D, w: number, h: number) => void;

function drawGills(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(20,30,48,.7)';
  g.lineWidth = 5;
  for (let i = 0; i < 5; i++) {
    const x = w * (0.25 + i * 0.019);
    g.beginPath();
    g.moveTo(x, h * 0.42);
    g.quadraticCurveTo(x + 12, h * 0.5, x + 2, h * 0.6);
    g.stroke();
  }
}

/** 顔の下側で、三日月の形に開く口と歯 */
function drawMouth(g: CanvasRenderingContext2D, w: number, h: number, teeth: number): void {
  g.fillStyle = '#6a1c28';
  g.beginPath();
  g.moveTo(w * 0.16, h * 0.62);
  g.quadraticCurveTo(w * 0.075, h * 0.76, w * 0.062, h);
  g.lineTo(w * 0.096, h);
  g.quadraticCurveTo(w * 0.108, h * 0.8, w * 0.16, h * 0.62);
  g.fill();
  g.fillStyle = '#fff';
  for (let i = 0; i < teeth; i++) {
    const t = i / teeth;
    const x = w * (0.063 + 0.082 * t ** 1.8);
    const y = h * (0.99 - 0.33 * t);
    g.beginPath();
    g.moveTo(x - 1, y - 10);
    g.lineTo(x - 1, y + 8);
    g.lineTo(x + 15, y - 1);
    g.fill();
  }
}

/** サメの皮。rows は背から腹への色、teeth は口に描く歯の数。0 なら口を描かない（模型の口を使う） */
export function sharkSkin(rows: Rows, teeth: number, marks?: Marks): THREE.CanvasTexture {
  const [w, h] = [1024, 512];
  return paint(w, h, (g) => {
    shadeRows(g, w, h, rows);
    marks?.(g, w, h);
    drawGills(g, w, h);
    if (teeth > 0) drawMouth(g, w, h, teeth);
  });
}
