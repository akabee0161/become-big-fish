import * as THREE from 'three';
import { markShared } from '../graphics/dispose';
import { stopwatch } from '../stopwatch';

const COLORS = {
  back: '#434b3a',
  base: '#777b66',
  mesh: '#4c4a40',
  belly: '#cfd2bd',
  fin: '#5c604e',
  ink: '#1a1228',
} as const;

function mix(a: string, b: string, t: number): string {
  const amount = Math.max(0, Math.min(1, t));
  return `#${new THREE.Color(a).lerp(new THREE.Color(b), amount).getHexString()}`;
}

/** 背（0）から腹（1）までの色 */
function toneAt(v: number): string {
  if (v < 0.42) return mix(COLORS.back, COLORS.base, (v - 0.1) / 0.3);
  return mix(COLORS.base, COLORS.belly, (v - 0.42) / 0.22);
}

/** 全部の魚で使い回す絵を描く */
export function paint(
  width: number,
  height: number,
  draw: (g: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D の描画ができません');
  stopwatch.time('picture', () => draw(g));
  const texture = markShared(new THREE.CanvasTexture(canvas));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function drawScales(g: CanvasRenderingContext2D, width: number, height: number): void {
  const rows = 12;
  const dx = width * 0.0285;
  const dy = (height * 0.8) / rows;
  // 尾の方から描いて、前のうろこを後ろに重ねる
  for (let column = 27; column >= 0; column--) {
    for (let row = 0; row <= rows; row++) {
      const x = width * 0.225 + column * dx;
      const y = (row + (column % 2) / 2) * dy;
      const v = y / height;
      if (x < width * (0.235 + 0.03 * Math.sin(v * 3.14))) continue;
      g.beginPath();
      g.ellipse(x, y, dx * 1.12, dy * 0.56, 0, 0, 7);
      g.fillStyle = toneAt(v);
      g.fill();
      g.globalAlpha = Math.max(0, 1 - Math.max(0, v - 0.4) * 2.3);
      g.strokeStyle = v < 0.25 ? mix(COLORS.back, COLORS.ink, 0.45) : COLORS.mesh;
      g.lineWidth = 3;
      g.stroke();
      g.globalAlpha = 1;
    }
  }
}

/** 体の絵。横が鼻先 → 尾、縦が背 → 腹 */
function paintBody(): THREE.CanvasTexture {
  const [w, h] = [1024, 512];
  return paint(w, h, (g) => {
    for (let y = 0; y < h; y += 2) {
      g.fillStyle = toneAt(y / h);
      g.fillRect(0, y, w, 2);
    }
    drawScales(g, w, h);
    g.strokeStyle = mix(COLORS.mesh, COLORS.ink, 0.35); // えらぶた
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(w * 0.185, h * 0.2);
    g.bezierCurveTo(w * 0.25, h * 0.33, w * 0.255, h * 0.6, w * 0.17, h * 0.86);
    g.stroke();
    g.fillStyle = '#2a2a22'; // 鼻の穴
    g.beginPath();
    g.ellipse(w * 0.048, h * 0.3, 5, 9, 0, 0, 7);
    g.fill();
  });
}

/** ひれの絵は 1 枚に 3 段で描く。上から、背びれ・尾びれ・そのほか */
const FIN_ROWS = [
  [COLORS.back, COLORS.back],
  [COLORS.back, COLORS.fin],
  [COLORS.fin, COLORS.fin],
] as const;
export type FinRow = 0 | 1 | 2;

function paintFins(): THREE.CanvasTexture {
  const [width, rowHeight] = [256, 128];
  return paint(width, rowHeight * FIN_ROWS.length, (g) => {
    FIN_ROWS.forEach(([from, to], row) => {
      for (let x = 0; x < width; x++) {
        g.fillStyle = mix(from, to, x / width);
        g.fillRect(x, row * rowHeight, 1, rowHeight);
      }
    });
    g.strokeStyle = 'rgba(26,18,40,.38)';
    g.lineWidth = 3;
    for (let x = 6; x < width; x += 15) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, rowHeight * FIN_ROWS.length);
      g.stroke();
    }
  });
}

/** ひれの形の uv を、絵の中の段に合わせる。段の境目の色がにじまないよう、端は使わない */
export function useFinRow(geometry: THREE.BufferGeometry, row: FinRow): THREE.BufferGeometry {
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const inRow = 0.2 + 0.6 * uv.getY(i);
    uv.setY(i, (FIN_ROWS.length - 1 - row + inRow) / FIN_ROWS.length);
  }
  return geometry;
}

let cache: { body: THREE.CanvasTexture; fins: THREE.CanvasTexture } | undefined;

/** 全部のコイで同じ絵を使う */
export function koiSkin() {
  cache ??= { body: paintBody(), fins: paintFins() };
  return cache;
}
