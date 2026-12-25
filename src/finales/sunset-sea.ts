import * as THREE from 'three';
import type { Rnd } from '../rules/types';
import { stopwatch } from '../stopwatch';

/** 水平線から真上までの空の色 */
const SKY = [
  [0, '#ffe7a0'],
  [0.12, '#ffc46a'],
  [0.32, '#ff8f5e'],
  [0.6, '#b0567e'],
  [1, '#3a3a78'],
] as const;
/** 絵の下から、この割合までは水平線の下 */
const HORIZON = 0.36;
const SUN = new THREE.Vector3(0, 9, -60);
/** 波。x・z の向きの細かさ、速さ、高さ */
const WAVES = [
  { kx: 0.5, kz: 0.22, speed: 1.3, high: 0.3 },
  { kx: -0.31, kz: 0.62, speed: 1.7, high: 0.2 },
  { kx: 0.9, kz: -0.75, speed: 2.3, high: 0.09 },
] as const;
const GLINTS = 260;

function skyColorAt(height: number): THREE.Color {
  const above = Math.max(
    1,
    SKY.findIndex(([at]) => at >= height),
  );
  const [low, high] = [SKY[above - 1] ?? SKY[0], SKY[above] ?? SKY[0]];
  const t = (height - low[0]) / (high[0] - low[0]);
  return new THREE.Color(low[1]).lerp(new THREE.Color(high[1]), t);
}

/** 夕焼けの空の絵。canvas を使わず、数から作る */
export const makeSky = () => stopwatch.time('picture', drawSky);

function drawSky(): THREE.DataTexture {
  const [width, height] = [4, 256];
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const up = Math.max(0, (y / (height - 1) - HORIZON) / (1 - HORIZON));
    const { r, g, b } = skyColorAt(up).convertLinearToSRGB();
    for (let x = 0; x < width; x++) {
      data.set([r * 255, g * 255, b * 255, 255], (y * width + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, width, height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** 波のある海面 */
export function makeWaves() {
  const cells = 70;
  const geometry = new THREE.PlaneGeometry(150, 150, cells, cells)
    .rotateX(-Math.PI / 2)
    .translate(0, 0, -35);
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color: '#3a4f8e', roughness: 0.62, side: THREE.DoubleSide }),
  );
  return {
    mesh,
    update(time: number) {
      for (let i = 0; i < position.count; i++) {
        const [x, z] = [position.getX(i), position.getZ(i)];
        let [y, slopeX, slopeZ] = [0, 0, 0];
        for (const { kx, kz, speed, high } of WAVES) {
          const phase = x * kx + z * kz + time * speed;
          y += Math.sin(phase) * high;
          slopeX += Math.cos(phase) * high * kx;
          slopeZ += Math.cos(phase) * high * kz;
        }
        const length = Math.hypot(slopeX, 1, slopeZ);
        position.setY(i, y);
        normal.setXYZ(i, -slopeX / length, 1 / length, -slopeZ / length);
      }
      position.needsUpdate = true;
      normal.needsUpdate = true;
    },
  };
}

interface GlowLook {
  size: number;
  color: string;
  opacity: number;
}

/** ぼけた丸い光 */
export function makeGlow({ size, color, opacity }: GlowLook, map: THREE.Texture): THREE.Sprite {
  const material = new THREE.SpriteMaterial({ map, color, opacity, fog: false, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.setScalar(size);
  return sprite;
}

/** 夕日と、まわりの光 */
export function makeSunset(dot: THREE.Texture): THREE.Object3D[] {
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(9.5, 48),
    new THREE.MeshBasicMaterial({ color: '#fff3c4', fog: false }),
  );
  disc.position.copy(SUN);
  const halo = makeGlow({ size: 70, color: '#ffcf7a', opacity: 0.7 }, dot);
  halo.position.copy(SUN).setZ(-85);
  return [disc, halo];
}

/** 海面に続く、夕日の光の道 */
export function makeGlints(rnd: Rnd) {
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.3, 0.24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: '#ffe2a0',
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      fog: false,
    }),
    GLINTS,
  );
  mesh.frustumCulled = false;
  const glints = Array.from({ length: GLINTS }, () => {
    const far = rnd() ** 0.8 * 62;
    const size = (0.6 + rnd() * 1.6) * (1 + far * 0.03);
    return { x: (rnd() + rnd() - 1) * (3 + far * 0.09), z: 8 - far, phase: rnd() * 6.3, size };
  });
  const matrix = new THREE.Matrix4();
  return {
    mesh,
    update(time: number) {
      glints.forEach(({ x, z, phase, size }, i) => {
        const scale = size * Math.max(0.05, Math.sin(time * 2.6 + phase));
        mesh.setMatrixAt(i, matrix.makeScale(scale, 1, scale).setPosition(x, 0.62, z));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function makeSunsetClouds(dot: THREE.Texture, rnd: Rnd): THREE.Group[] {
  return Array.from({ length: 6 }, (_, i) => {
    const cloud = new THREE.Group();
    const color = i % 2 ? '#ffc0a0' : '#ffe0c0';
    for (let k = -3; k <= 3; k++) {
      const part = makeGlow({ size: 1, color, opacity: 0.65 }, dot);
      part.position.set(k * 2.6, rnd() * 1.1, 0);
      part.scale.set(9 - Math.abs(k) * 1.3, 2.6, 1);
      cloud.add(part);
    }
    cloud.position.set((rnd() - 0.5) * 44, 20 + i * 5.5, -56);
    return cloud;
  });
}
