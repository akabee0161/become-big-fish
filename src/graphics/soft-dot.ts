import * as THREE from 'three';
import { stopwatch } from '../stopwatch';

const SIZE = 32;
/** 透け始める所と、消える所。真ん中からの点の数 */
const [INNER, OUTER] = [1, 15];

/**
 * 縁がぼけた白い丸の絵。雲・泡・光の粒に使う。
 * canvas に描くと、iPhone では半透明の所に色のついたざらざらが混ざるので、数から直接作る
 */
export const softDot = () => stopwatch.time('picture', drawDot);

function drawDot(): THREE.DataTexture {
  const data = new Uint8Array(SIZE * SIZE * 4).fill(255);
  const middle = (SIZE - 1) / 2;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const far = Math.hypot(x - middle, y - middle);
      const fade = Math.min(1, Math.max(0, (OUTER - far) / (OUTER - INNER)));
      data[(y * SIZE + x) * 4 + 3] = Math.round(255 * fade);
    }
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
