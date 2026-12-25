import * as THREE from 'three';
import { stopwatch } from '../stopwatch';

function paintMark(mark: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D の描画ができません');
  g.font = 'bold 112px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 14;
  g.strokeStyle = '#fff';
  g.strokeText(mark, 64, 68);
  g.fillStyle = color;
  g.fillText(mark, 64, 68);
  return new THREE.CanvasTexture(canvas);
}

export type MarkKind = 'none' | 'seen' | 'lost';

/** 敵の頭の上に出す「！」と「？」 */
export function makeMark() {
  const root = new THREE.Group();
  const sprites = {
    seen: stopwatch.time('picture', () => paintMark('！', '#e0321c')),
    lost: stopwatch.time('picture', () => paintMark('？', '#2a6f8f')),
  };
  const [seen, lost] = [sprites.seen, sprites.lost].map((map) => {
    const material = new THREE.SpriteMaterial({ map, depthTest: false, fog: false });
    const sprite = new THREE.Sprite(material);
    sprite.scale.setScalar(1.7);
    root.add(sprite);
    return sprite;
  }) as [THREE.Sprite, THREE.Sprite];
  return {
    root,
    show(kind: MarkKind, at: { x: number; y: number; z: number }) {
      seen.visible = kind === 'seen';
      lost.visible = kind === 'lost';
      root.position.set(at.x, at.y + 1.7, at.z);
    },
  };
}
