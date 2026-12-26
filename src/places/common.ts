import * as THREE from 'three';
import { seeded } from '../rules/rnd';
import type { Hide, Layout, Rnd } from '../rules/types';
import { stopwatch } from '../stopwatch';
import { rocksToDraw } from './layout';

export interface PlaceView {
  root: THREE.Group;
  /** 水の色。背景と、遠くのかすみに使う */
  water: THREE.Color;
  /** かすみ始める距離と、水の色だけになる距離 */
  fog: { near: number; far: number };
  groundAt(x: number, z: number): number;
  /**
   * time は秒、center は自分の位置（光と水のちりが付いてくる）。
   * hider は隠れ場所に入る魚の位置で、その上の岩や船室が透ける。省くと center
   */
  update(time: number, center: { x: number; z: number }, hider?: { x: number; z: number }): void;
  dispose(): void;
}

/** 浅い所と沖の、水のかすみ方 */
export const CLEAR_WATER = { near: 15, far: 46 } as const;

export type GroundAt = (x: number, z: number) => number;

const PATTERN_SIZE = 192;
const UP = new THREE.Vector3(0, 1, 0);

function canvas2d(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D の描画ができません');
  return [canvas, g];
}

/** 水の光のもよう。上下左右がつながる */
function paintLight(): HTMLCanvasElement {
  const rnd = seeded(7);
  const size = PATTERN_SIZE;
  const [canvas, g] = canvas2d(size);
  const image = g.createImageData(size, size);
  const points = Array.from({ length: 22 }, () => [rnd() * size, rnd() * size] as const);
  const gap = (a: number, b: number) => Math.min(Math.abs(a - b), size - Math.abs(a - b));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let nearest = Number.POSITIVE_INFINITY;
      let second = Number.POSITIVE_INFINITY;
      for (const [px, py] of points) {
        const distance = Math.hypot(gap(x, px), gap(y, py));
        if (distance < nearest) {
          second = nearest;
          nearest = distance;
        } else if (distance < second) second = distance;
      }
      const value = 255 * Math.max(0, 1 - (second - nearest) / 11) ** 2;
      image.data.set([value, value, value, 255], (y * size + x) * 4);
    }
  }
  g.putImageData(image, 0, 0);
  return canvas;
}

let lightCanvas: HTMLCanvasElement | undefined;
function lightPattern(): HTMLCanvasElement {
  lightCanvas ??= stopwatch.time('picture', paintLight);
  return lightCanvas;
}

/** 水面の絵。水の色から明るい光まで */
function paintSurface(bright: string, dark: string): HTMLCanvasElement {
  const [canvas, g] = canvas2d(PATTERN_SIZE);
  g.fillStyle = bright;
  g.fillRect(0, 0, PATTERN_SIZE, PATTERN_SIZE);
  g.globalCompositeOperation = 'multiply';
  g.drawImage(lightPattern(), 0, 0);
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = dark;
  g.fillRect(0, 0, PATTERN_SIZE, PATTERN_SIZE);
  return canvas;
}

function tiled(canvas: HTMLCanvasElement, times: number): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(times, times);
  return texture;
}

export function makeSurface(bright: string, dark: string) {
  const map = tiled(
    stopwatch.time('picture', () => paintSurface(bright, dark)),
    12,
  );
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ map }),
  );
  mesh.position.y = 7;
  return { mesh, update: (time: number) => map.offset.set(-time * 0.01, time * 0.013) };
}

/** 水底。light は、ゆれる光のもようの色、cells は 1 辺のますの数 */
export function makeFloor(
  groundAt: GroundAt,
  colors: { a: string; b: string; light: string; drift?: { x: number; y: number } },
  rnd: Rnd,
  cells = 80,
) {
  const geometry = new THREE.PlaneGeometry(84, 84, cells, cells).rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  const [a, b, color] = [new THREE.Color(colors.a), new THREE.Color(colors.b), new THREE.Color()];
  const painted: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    position.setY(i, Math.min(6, groundAt(x, position.getZ(i))));
    color.copy(a).lerp(b, rnd() * 0.7 + 0.15 * Math.sin(x));
    painted.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(painted, 3));
  geometry.computeVertexNormals();
  const glow = tiled(lightPattern(), 21);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      emissive: colors.light,
      emissiveMap: glow,
      emissiveIntensity: 0.17,
    }),
  );
  mesh.receiveShadow = true;
  const { x, y } = colors.drift ?? { x: 0.012, y: 0.009 };
  return { mesh, update: (time: number) => glow.offset.set(time * x, time * y) };
}

interface RayShape {
  count: number;
  wide: number;
  tall: number;
  lean: number;
  /** 真ん中からの、いちばん近い距離と、そこからの広がり */
  near: number;
  spread: number;
  y: number;
}

/** 水面から差しこむ光の筋。濃さは、使う側が毎コマ決める */
export function makeRays(
  color: string,
  dot: THREE.Texture,
  { count, wide, tall, lean, near, spread, y }: RayShape,
  rnd: Rnd,
) {
  const material = new THREE.MeshBasicMaterial({
    map: dot,
    color,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  });
  const shape = new THREE.PlaneGeometry(wide, tall).rotateZ(lean);
  const mesh = new THREE.InstancedMesh(shape, material, count);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const angle = rnd() * Math.PI * 2;
    const far = near + rnd() * spread;
    matrix.makeRotationY(rnd() * 3).setPosition(Math.cos(angle) * far, y, Math.sin(angle) * far);
    mesh.setMatrixAt(i, matrix);
  }
  return { mesh, material };
}

/** でこぼこした岩の形 */
export function makeRockShape(detail: number): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    normal.setXYZ(i, v.x, v.y, v.z);
    const bump =
      1 + 0.09 * Math.sin(v.x * 4 + 1) + 0.08 * Math.sin(v.y * 5) + 0.07 * Math.sin(v.z * 4.5 + 2);
    position.setXYZ(i, v.x * bump, v.y * bump * 0.8, v.z * bump);
  }
  return geometry;
}

export function makeRocks(layout: Layout, colors: readonly string[], rnd: Rnd, detail = 3) {
  const rocks = rocksToDraw(layout);
  const mesh = new THREE.InstancedMesh(
    makeRockShape(detail),
    new THREE.MeshStandardMaterial({ roughness: 0.95 }),
    rocks.length,
  );
  const matrix = new THREE.Matrix4();
  rocks.forEach(({ x, y, z, size }, i) => {
    matrix.compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(UP, rnd() * 6),
      new THREE.Vector3(size, size, size),
    );
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, new THREE.Color(colors[i % colors.length]));
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function bladeShape(): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(0.16, 1, 1, 5).translate(0, 0.5, 0);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    position.setX(i, position.getX(i) * (1 - y * 0.75));
    position.setZ(i, 0.16 * y * y);
  }
  geometry.computeVertexNormals();
  return geometry;
}

interface Blade {
  x: number;
  z: number;
  size: [x: number, y: number, z: number];
  color: THREE.Color;
}

function makeBlades(blades: Blade[], material: THREE.Material, groundAt: GroundAt, rnd: Rnd) {
  const mesh = new THREE.InstancedMesh(bladeShape(), material, blades.length);
  const matrix = new THREE.Matrix4();
  blades.forEach(({ x, z, size, color }, i) => {
    matrix.compose(
      new THREE.Vector3(x, groundAt(x, z) - 0.05, z),
      new THREE.Quaternion().setFromAxisAngle(UP, rnd() * 6),
      new THREE.Vector3(...size),
    );
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, color);
  });
  return mesh;
}

/** まばらに生える、背の低い草 */
function scatteredBlades(clumps: number, rnd: Rnd, shade: THREE.Color): Blade[] {
  const blades: Blade[] = [];
  for (let clump = 0; clump < clumps; clump++) {
    const angle = rnd() * Math.PI * 2;
    const far = 4 + rnd() * 20;
    for (let i = 0; i < 9; i++) {
      blades.push({
        x: Math.cos(angle) * far + rnd() * 1.1 - 0.5,
        z: Math.sin(angle) * far + rnd() * 1.1 - 0.5,
        size: [1, 1 + rnd() * 1.6, 1],
        color: new THREE.Color('#4c7a34').lerp(shade, rnd() * 0.5),
      });
    }
  }
  return blades;
}

/** 隠れ場所の茂み。背が高く、明るい色 */
function hidingBlades(hides: Hide[], rnd: Rnd, shade: THREE.Color): Blade[] {
  return hides.flatMap((hide) =>
    Array.from({ length: 46 }, () => {
      const angle = rnd() * Math.PI * 2;
      const far = Math.sqrt(rnd()) * hide.r * 0.95;
      return {
        x: hide.x + Math.cos(angle) * far,
        z: hide.z + Math.sin(angle) * far,
        size: [2.2, 2.6 + rnd() * 1.4, 1.6] as [number, number, number],
        color: new THREE.Color('#5f9a35').lerp(shade, rnd() * 0.35),
      };
    }),
  );
}

interface WeedLook {
  /** 葉の色に混ぜる色 */
  shade: string;
  /** まばらな草の株の数 */
  clumps?: number;
  /** 葉先が流れ（-x の方）へなびく長さ */
  lean?: number;
}

/** 水草。hides を渡すと、その場所に隠れられる茂みを生やす */
export function makeWeeds(hides: Hide[], groundAt: GroundAt, look: WeedLook, rnd: Rnd) {
  const sway = { value: 0 };
  const lean = (look.lean ?? 0).toFixed(2);
  const material = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 });
  material.customProgramCacheKey = () => `weed-${lean}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSway = sway;
    shader.vertexShader = `uniform float uSway;\n${shader.vertexShader.replace(
      '#include <begin_vertex>',
      `vec3 transformed=position;
transformed.x+=sin(uSway+position.y*2.5+instanceMatrix[3].x)*.13*position.y*position.y;
vec3 across=instanceMatrix[0].xyz,deep=instanceMatrix[2].xyz;
transformed.x-=${lean}*position.y*position.y*across.x/dot(across,across);
transformed.z-=${lean}*position.y*position.y*deep.x/dot(deep,deep);`,
    )}`;
  };
  const shade = new THREE.Color(look.shade);
  const meshes = [
    makeBlades(scatteredBlades(look.clumps ?? 40, rnd, shade), material, groundAt, rnd),
  ];
  if (hides.length > 0) {
    const cover = makeBlades(hidingBlades(hides, rnd, shade), material, groundAt, rnd);
    cover.castShadow = true;
    meshes.push(cover);
  }
  return {
    meshes,
    update: (time: number) => {
      sway.value = time * 1.4;
    },
  };
}

interface MoteLook {
  color?: string;
  size?: number;
  opacity?: number;
  count?: number;
  /** 流れ（-x の方）へ 1 秒に進む長さ */
  drift?: number;
}

/** 水の中のちり。自分のまわりの箱の中だけに置き、出た分は反対側から戻す */
export function makeMotes(rnd: Rnd, look: MoteLook = {}) {
  const { color = '#eaf5cf', size = 0.032, opacity = 0.7, count = 140, drift = 0 } = look;
  let last = 0;
  const box = 20;
  const points = Float32Array.from(
    { length: count * 3 },
    (_, i) => rnd() * (i % 3 === 1 ? 6 : box),
  );
  const position = new THREE.BufferAttribute(points, 3);
  const geometry = new THREE.BufferGeometry().setAttribute('position', position);
  const mesh = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color, size, transparent: true, opacity }),
  );
  mesh.frustumCulled = false;
  const around = (value: number, center: number) =>
    center + THREE.MathUtils.euclideanModulo(value - center + box / 2, box) - box / 2;
  return {
    mesh,
    update(time: number, center: { x: number; z: number }) {
      const moved = drift * (time - last);
      last = time;
      for (let i = 0; i < count; i++) {
        position.setX(i, around(position.getX(i) - moved, center.x));
        position.setZ(i, around(position.getZ(i), center.z));
      }
      position.needsUpdate = true;
    },
  };
}

/** 真上に近い日の光。影が真下に落ち、高さの目印になる */
export function makeSun() {
  const sky = new THREE.HemisphereLight('#eaf6e4', '#7f8f6c', 2);
  const sun = new THREE.DirectionalLight('#fff4d6', 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, {
    left: -15,
    right: 15,
    top: 15,
    bottom: -15,
    near: 1,
    far: 26,
  });
  sun.shadow.bias = -0.002;
  sun.shadow.normalBias = 0.03;
  return {
    sky,
    sun,
    lights: [sky, sun, sun.target],
    update({ x, z }: { x: number; z: number }) {
      sun.target.position.set(x, 0, z);
      sun.position.set(x + 0.3, 15, z + 0.2);
    },
  };
}
