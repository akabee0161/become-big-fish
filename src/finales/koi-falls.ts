import * as THREE from 'three';
import { disposeTree } from '../graphics/dispose';
import { makeDragon } from '../models/dragon';
import { makeKoi } from '../models/koi';
import { koiSkin } from '../models/koi-skin';
import { makeRockShape } from '../places/common';
import type { Rnd } from '../rules/types';
import { fitToWindow } from '../view/renderer';

/** 段階の最後の、見るだけの場面 */
export interface Finale {
  /** flash は画面を白くする強さ（0〜1）。ended の後も、呼べば景色は動き続ける */
  update(dt: number): { flash: number; ended: boolean };
  render(): void;
  resize(): void;
  /** 最後まで飛ばす */
  skip(): void;
  dispose(): void;
}

/** 滝に跳び込む・頂上に着く・竜に変わる・終わる時刻 */
export const FALLS_TIMES = { leap: 1.3, climb: 7, flash: 8.1, end: 14.5 } as const;
const { leap: LEAP, climb: CLIMB, flash: FLASH, end: END } = FALLS_TIMES;
/** 滝の頂上の高さ */
const TOP = 22;

const COLORS = {
  sky: ['#3f86b8', '#a9d3dc', '#fbe3b0'],
  rocks: ['#7b7568', '#8d8672', '#6c7059', '#77805a'],
  cliff: '#5f5c4e',
  grass: '#6f8a45',
  pine: '#3f6b3a',
  pool: '#3f93a8',
  star: '#ffe28a',
} as const;

const { smoothstep } = THREE.MathUtils;

/** コイの場所。竜に変わる時刻まで */
export function koiAt(t: number): THREE.Vector3 {
  if (t < LEAP) {
    const k = t / LEAP;
    return new THREE.Vector3(0.8 * (1 - k), -1.6 + 3.4 * Math.sin(k * 1.75), 6.5 - 5.5 * k);
  }
  if (t < CLIMB) {
    const k = (t - LEAP) / (CLIMB - LEAP);
    // ときどき流れに押される
    const y = 1.75 + (TOP - 1.75) * (k + 0.035 * Math.sin(k * Math.PI * 6));
    const sway = 1.3 * Math.sin(k * 9) * Math.min(1, k * 5) * Math.min(1, (1 - k) * 5);
    return new THREE.Vector3(sway, y, 1);
  }
  const k = Math.min(1, (t - CLIMB) / (FLASH - CLIMB));
  return new THREE.Vector3(0, TOP + 5 * Math.sin(k * 1.5), 1 + 2.4 * k);
}

/** 画面を白くする強さ */
export const flashAt = (t: number) =>
  t < FLASH ? smoothstep(t, FLASH - 0.35, FLASH) : 1 - smoothstep(t, FLASH + 0.1, FLASH + 1);

/** 進む向きに鼻先を向け、背中をこちらに見せる */
function koiTurn(t: number): THREE.Quaternion {
  const front = koiAt(t).sub(koiAt(Math.max(0, t - 0.04)));
  front.y = Math.max(front.y, 0.01);
  front.x *= 0.7;
  if (t > LEAP) front.z *= 0.3;
  front.normalize();
  const up = new THREE.Vector3(0, 0.25 * (1 - smoothstep(t, LEAP * 0.6, LEAP * 1.2)), 1);
  up.addScaledVector(front, -up.dot(front)).normalize();
  const side = new THREE.Vector3().crossVectors(front, up);
  const basis = new THREE.Matrix4().makeBasis(front, up, side);
  return new THREE.Quaternion().setFromRotationMatrix(basis);
}

function paint(
  width: number,
  height: number,
  draw: (g: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D の描画ができません');
  draw(g);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const paintSky = () =>
  paint(4, 256, (g) => {
    const shade = g.createLinearGradient(0, 0, 0, 256);
    shade.addColorStop(0, COLORS.sky[0]);
    shade.addColorStop(0.55, COLORS.sky[1]);
    shade.addColorStop(1, COLORS.sky[2]);
    g.fillStyle = shade;
    g.fillRect(0, 0, 4, 256);
  });

const paintDot = () =>
  paint(32, 32, (g) => {
    const shade = g.createRadialGradient(16, 16, 1, 16, 16, 15);
    shade.addColorStop(0, 'rgba(255,255,255,1)');
    shade.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = shade;
    g.fillRect(0, 0, 32, 32);
  });

const matte = (color: string, roughness = 0.95) =>
  new THREE.MeshStandardMaterial({ color, roughness });

/** がけの岩。両側に積み、真ん中を滝に空ける */
function makeCliff(rnd: Rnd): THREE.InstancedMesh {
  const count = 210;
  const mesh = new THREE.InstancedMesh(makeRockShape(2), matte('#fff'), count);
  mesh.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Euler();
  for (let i = 0; i < count; i++) {
    const size = 1.1 + rnd() * 1.5;
    const x = (i % 2 ? 1 : -1) * (3 + size * 0.7 + rnd() ** 1.4 * 9);
    const y = -1 + (i / count) * (TOP + 1);
    const z = -0.8 + rnd() * 1.4 + (Math.abs(x) - 3) * 0.16;
    turn.set(rnd() * 6, rnd() * 6, rnd() * 6);
    matrix.compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(turn),
      new THREE.Vector3(size, size, size),
    );
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, new THREE.Color(COLORS.rocks[i % COLORS.rocks.length]));
  }
  return mesh;
}

/** 頂上の地面に立つ木。1 本が 3 段 */
function makePines(rnd: Rnd): THREE.InstancedMesh {
  const trees = 22;
  const shape = new THREE.ConeGeometry(1, 2.4, 7);
  const mesh = new THREE.InstancedMesh(shape, matte(COLORS.pine), trees * 3);
  const matrix = new THREE.Matrix4();
  for (let tree = 0; tree < trees; tree++) {
    const x = (tree % 2 ? 1 : -1) * (4.2 + rnd() * 11);
    const z = -3.5 - rnd() * 7;
    for (let step = 0; step < 3; step++) {
      const size = 1.35 - step * 0.32;
      matrix.makeScale(size, size, size).setPosition(x, TOP + step * 1.05, z);
      mesh.setMatrixAt(tree * 3 + step, matrix);
    }
  }
  return mesh;
}

function makeLand(rnd: Rnd): THREE.Object3D[] {
  const back = new THREE.Mesh(new THREE.PlaneGeometry(40, TOP + 2), matte(COLORS.cliff));
  back.position.set(0, TOP / 2 - 2.4, -1.6);
  const land = new THREE.Mesh(new THREE.BoxGeometry(40, 1, 16), matte(COLORS.grass));
  land.position.set(0, TOP - 1.6, -10);
  const water = new THREE.CircleGeometry(20, 40).rotateX(-Math.PI / 2);
  const pool = new THREE.Mesh(water, matte(COLORS.pool, 0.25));
  pool.position.y = -0.6;
  return [makeCliff(rnd), back, land, makePines(rnd), pool];
}

interface FlowLook {
  base?: string;
  line: string;
  count: number;
  alpha: number;
}

/** 落ちる水の筋の絵。上下がつながる */
function paintFlow({ base, line, count, alpha }: FlowLook, rnd: Rnd): THREE.CanvasTexture {
  const [w, h] = [256, 512];
  const texture = paint(w, h, (g) => {
    if (base) {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
    }
    g.lineCap = 'round';
    g.strokeStyle = line;
    for (let i = 0; i < count; i++) {
      const [x, y, length] = [rnd() * w, rnd() * h, 50 + rnd() * 220];
      g.globalAlpha = alpha * (0.3 + rnd() * 0.7);
      g.lineWidth = 1 + rnd() * 5;
      for (const shift of [0, -h]) {
        g.beginPath();
        g.moveTo(x, y + shift);
        g.lineTo(x, y + shift + length);
        g.stroke();
      }
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 2.2);
  return texture;
}

/** 水の幕。上の端は、頂上で奥へ折れる */
function makeSheet(width: number, z: number, map: THREE.Texture, clear: boolean): THREE.Mesh {
  const height = TOP + 5;
  const geometry = new THREE.PlaneGeometry(width, height, 10, 60);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i) + height / 2 - 1;
    const over = Math.max(0, y - TOP + 1);
    const wide = x * (1 + 0.12 * (1 - y / TOP));
    position.setXYZ(i, wide, y - over * 0.82, z + 0.35 * Math.cos(x * 0.8) - over * 1.6);
  }
  const material = new THREE.MeshBasicMaterial({
    map,
    transparent: clear,
    depthWrite: !clear,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** 2 枚の流れを、違う速さで落とす */
function makeWater(rnd: Rnd) {
  const behind = paintFlow({ base: '#7fc0d6', line: '#e9fbff', count: 170, alpha: 0.75 }, rnd);
  const front = paintFlow({ line: '#ffffff', count: 90, alpha: 0.8 }, rnd);
  return {
    meshes: [makeSheet(6.4, 0, behind, false), makeSheet(6, 0.22, front, true)],
    update(t: number) {
      behind.offset.y = (t * 0.85) % 1;
      front.offset.y = (t * 1.25) % 1;
    },
  };
}

type Seed = [a: number, b: number, c: number, d: number];
interface PuffLook {
  count: number;
  size: number;
  opacity: number;
  color?: string;
}

/** しぶきや光の粒。粒の場所は、粒ごとの種から place が決める */
function makePuffs(look: PuffLook, map: THREE.Texture, rnd: Rnd) {
  const { count, size, opacity, color = '#fff' } = look;
  const seeds = Array.from({ length: count }, (): Seed => [rnd(), rnd(), rnd(), rnd()]);
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const mesh = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', position),
    new THREE.PointsMaterial({ map, color, size, transparent: true, opacity, depthWrite: false }),
  );
  mesh.frustumCulled = false;
  return {
    mesh,
    update(place: (seed: Seed) => readonly [number, number, number]) {
      seeds.forEach((seed, i) => position.setXYZ(i, ...place(seed)));
      position.needsUpdate = true;
    },
  };
}

/** 雲。行ったり来たりさせ、長く見ていても画面から出ていかないようにする */
function makeClouds(map: THREE.Texture, rnd: Rnd) {
  const material = new THREE.SpriteMaterial({ map, opacity: 0.75, depthWrite: false });
  const clouds = Array.from({ length: 9 }, (_, i) => {
    const cloud = new THREE.Group();
    for (let k = -2; k <= 2; k++) {
      const part = new THREE.Sprite(material);
      part.position.set(k * 1.5, rnd() * 0.8, 0);
      part.scale.set(4.5, 2.6, 1);
      cloud.add(part);
    }
    cloud.position.set((rnd() - 0.5) * 26, 29 + i * 3.4, -11 - rnd() * 7);
    return cloud;
  });
  const homes = clouds.map(({ position }) => position.x);
  return {
    clouds,
    update(t: number) {
      clouds.forEach((cloud, i) => {
        cloud.position.x = (homes[i] ?? 0) + (i % 2 ? 6 : -6) * Math.sin(t * 0.025);
      });
    },
  };
}

/** コイが滝をのぼり、頂上で竜になって空へ昇る */
export function createKoiFalls(renderer: THREE.WebGLRenderer, rnd: Rnd): Finale {
  const scene = new THREE.Scene();
  const sky = paintSky();
  scene.background = sky;
  const sun = new THREE.DirectionalLight('#ffe9b8', 2.8);
  sun.position.set(6, 9, 10);
  scene.add(new THREE.HemisphereLight('#eef6ff', '#8a8a68', 2.2), sun);

  const dot = paintDot();
  const land = makeLand(rnd);
  const water = makeWater(rnd);
  const foam = makePuffs({ count: 150, size: 1.5, opacity: 0.7 }, dot, rnd);
  const spray = makePuffs({ count: 46, size: 0.38, opacity: 0.95 }, dot, rnd);
  const stars = makePuffs({ count: 90, size: 0.55, opacity: 1, color: COLORS.star }, dot, rnd);
  const drift = makeClouds(dot, rnd);
  const koi = makeKoi('white');
  koi.root.scale.setScalar(1.25);
  const dragon = makeDragon(koiSkin().body);
  scene.add(...land, ...water.meshes, foam.mesh, spray.mesh, stars.mesh, ...drift.clouds);
  scene.add(koi.root, dragon.root);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 60);
  let time = 0;

  function drawPuffs(at: THREE.Vector3, head: THREE.Vector3): void {
    foam.update(([a, b, c, d]) => {
      const k = (time * (0.5 + d * 0.5) + a) % 1;
      const y = -0.7 + Math.sin(k * 3.1) * (1 + c * 1.6);
      return [(b - 0.5) * 7.5 * (1 + k * 0.5), y, 0.4 + c * 1.6 + k * 1.6];
    });
    spray.mesh.visible = time > LEAP * 0.8 && time < CLIMB + 0.3;
    spray.update(([a, b, c, d]) => {
      const k = (time * 1.9 + a) % 1;
      const x = at.x + (b - 0.5) * (1 + k * 2.4);
      return [x, at.y + 1.1 - k * 3.2 + c * 0.4, at.z + 0.1 + d * k * 1.2];
    });
    stars.mesh.visible = time >= FLASH;
    stars.update(([a, b, c]) => {
      const k = (time * 0.6 + a) % 1;
      const [angle, far] = [b * Math.PI * 2, 0.6 + k * 3];
      const y = head.y + (c - 0.5) * 3 - k * 1.5;
      return [head.x + Math.cos(angle) * far, y, head.z + Math.sin(angle) * far];
    });
  }

  /** 引き → 並んでのぼる → 頂上から空を見上げる */
  function moveCamera(at: THREE.Vector3, head: THREE.Vector3): void {
    const near = smoothstep(time, LEAP, LEAP + 1.4);
    const out = smoothstep(time, CLIMB - 0.4, FLASH + 0.8);
    const distance = (15 - 6.8 * near + 11.8 * out) * (camera.aspect < 1 ? 1 : 0.8);
    const y = time < FLASH ? at.y : head.y - 1.2 * smoothstep(time, FLASH, FLASH + 1);
    const height = Math.max(1.4, y + 1.6 - 3.4 * near + 3.6 * out);
    camera.position.set(1.2 * near * (1 - out), height, distance);
    camera.lookAt(0, 3.2 * (1 - near) + y * near + 1.3 * near, 0);
  }

  const finale: Finale = {
    update(dt) {
      time += dt;
      const at = koiAt(Math.min(time, FLASH));
      const flying = Math.max(0, time - FLASH);
      const head = dragon.headAt(flying);
      const isKoi = time < FLASH;
      koi.root.visible = isKoi;
      dragon.root.visible = !isKoi;
      if (isKoi) {
        koi.root.position.copy(at);
        koi.root.quaternion.copy(koiTurn(time));
        koi.setPose({ beat: time * 2.6, turn: 0, amp: 0.25 });
      } else dragon.update(flying);
      water.update(time);
      drift.update(time);
      drawPuffs(at, head);
      moveCamera(at, head);
      return { flash: flashAt(time), ended: time >= END };
    },
    render: () => renderer.render(scene, camera),
    resize: () => fitToWindow(renderer, camera),
    skip() {
      time = Math.max(time, END);
    },
    dispose() {
      sky.dispose();
      disposeTree(scene);
    },
  };
  finale.resize();
  finale.update(0);
  // 竜に変わる瞬間に止まらないよう、シェーダーを先に作る
  if (!renderer.getContext().isContextLost()) renderer.compile(scene, camera);
  return finale;
}
