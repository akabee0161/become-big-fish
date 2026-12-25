import * as THREE from 'three';

type Point = readonly [x: number, y: number, z: number];

export interface Dragon {
  root: THREE.Group;
  /** 飛び始めてから t 秒の、頭の場所 */
  headAt(t: number): THREE.Vector3;
  update(t: number): void;
}

const { smoothstep } = THREE.MathUtils;
const SIDES = [1, -1] as const;

/** 体を作る輪の数、1 つの輪の点の数、輪と輪の間 */
const RINGS = 72;
const AROUND = 14;
const RING_GAP = 0.28;
/** 飛ぶ速さと、始めの場所（通り道に沿った長さ） */
const PACE = 7;
const START_AT = 41;

/** 滝をまっすぐ上がる点。この後ろに、輪をえがく点が続く */
const RISE: readonly Point[] = [
  [0, -14, 1],
  [0, -4, 1],
  [0, 6, 1],
  [0, 16, 1.2],
  [0, 23, 2.2],
  [0.2, 27, 3.4],
];
const LOOP_POINTS = 129;
/** 28 番目から 96 点先で、輪の向きと上下の波がほぼ元に戻る（輪 11 回・波 29 回）。ここを繰り返す */
const REPEAT = { from: 28, points: 96 } as const;
const STEPS_PER_POINT = 20;
const SAMPLES = 1500;

const COLORS = {
  pale: '#f4eed6',
  gold: '#d79a33',
  fire: '#f0782a',
  dark: '#1a1228',
  eye: '#ffd84a',
  mouth: '#b8402e',
} as const;

const vector = (point: Point) => new THREE.Vector3(...point);

interface Frame {
  at: THREE.Vector3;
  front: THREE.Vector3;
  up: THREE.Vector3;
  right: THREE.Vector3;
}

/** 体の向き。前の点の向きを引き継ぎ、少しずつ背中を上へ戻す */
function makeFrames(places: THREE.Vector3[]): Frame[] {
  const up = new THREE.Vector3(0, 0, 1);
  return places.map((at, i) => {
    const front = new THREE.Vector3();
    front.subVectors(places[i + 1] ?? at, places[i - 1] ?? at).normalize();
    up.y += 0.05 * (1 - Math.abs(front.y));
    up.addScaledVector(front, -up.dot(front)).normalize();
    return { at, front, up: up.clone(), right: new THREE.Vector3().crossVectors(front, up) };
  });
}

/** 通り道。滝を上がり、頂上から輪をえがく。最後まで行くと、輪の部分を繰り返す */
function makePath() {
  const points = RISE.map(vector);
  for (let k = 1; k <= LOOP_POINTS; k++) {
    const angle = k * 0.72;
    const y = 28 + Math.min(k, 16) * 0.9 + 0.45 * Math.sin(k * 1.9);
    points.push(new THREE.Vector3(3.1 * Math.sin(angle), y, -0.8 + 3.1 * Math.cos(angle)));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  curve.arcLengthDivisions = (points.length - 1) * STEPS_PER_POINT;
  const lengths = curve.getLengths();
  const total = curve.getLength();
  const lengthTo = (k: number) => lengths[(RISE.length - 1 + k) * STEPS_PER_POINT] ?? total;
  const last = lengthTo(REPEAT.from + REPEAT.points);
  const period = last - lengthTo(REPEAT.from);
  const frames = makeFrames(
    Array.from({ length: SAMPLES + 1 }, (_, i) => curve.getPointAt(i / SAMPLES)),
  );
  return {
    /** t 秒の頭の位置（道のり） */
    progress(t: number): number {
      const s = START_AT + t * PACE;
      return s < last ? s : last - period + ((s - last) % period);
    },
    frameAt(s: number): Frame {
      const exact = THREE.MathUtils.clamp((s / total) * SAMPLES, 0, SAMPLES);
      const i = Math.min(SAMPLES - 1, Math.floor(exact));
      const [a, b] = frames.slice(i, i + 2) as [Frame, Frame];
      const mix = (key: keyof Frame) => a[key].clone().lerp(b[key], exact - i);
      return { at: mix('at'), front: mix('front'), up: mix('up'), right: mix('right') };
    },
  };
}

const standard = (color: string, more: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...more });

function makeMaterials() {
  return {
    pale: standard(COLORS.pale),
    gold: standard(COLORS.gold),
    fire: standard(COLORS.fire, { side: THREE.DoubleSide, flatShading: true }),
    dark: standard(COLORS.dark),
    eye: standard(COLORS.eye, { emissive: '#a86a00' }),
    mouth: standard(COLORS.mouth),
  };
}
type Materials = ReturnType<typeof makeMaterials>;

/** 体の太さ。u は首（0）から尾（1） */
const thickness = (u: number) =>
  (0.27 + 0.2 * smoothstep(u, 0, 0.22)) * (1 - 0.93 * smoothstep(u, 0.38, 1));

const emptyPoints = (count: number) => new THREE.BufferAttribute(new Float32Array(count * 3), 3);

function bodyGeometry(): THREE.BufferGeometry {
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= RINGS; i++) {
    const u = 0.32 + 0.5 * Math.abs(((i / 9) % 2) - 1);
    for (let j = 0; j < AROUND; j++) {
      const around = (j / AROUND) * 2;
      uv.push(u, 1 - (around <= 1 ? around : 2 - around));
      if (i === RINGS) continue;
      const a = i * AROUND + j;
      const b = i * AROUND + ((j + 1) % AROUND);
      index.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
    }
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', emptyPoints((RINGS + 1) * AROUND))
    .setAttribute('normal', emptyPoints((RINGS + 1) * AROUND))
    .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    .setIndex(index);
}

/** 背中のたてがみ */
function ridgeGeometry(): THREE.BufferGeometry {
  const index: number[] = [];
  for (let i = 0; i < RINGS * 2; i += 2) index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  return new THREE.BufferGeometry()
    .setAttribute('position', emptyPoints((RINGS + 1) * 2))
    .setIndex(index);
}

/** 丸と管を足していく道具 */
function makeBuilder() {
  const ball = new THREE.SphereGeometry(1, 20, 14);
  return {
    blob(to: THREE.Group, material: THREE.Material, at: Point, size: Point): void {
      const mesh = new THREE.Mesh(ball, material);
      mesh.position.set(...at);
      mesh.scale.set(...size);
      to.add(mesh);
    },
    tube(to: THREE.Group, material: THREE.Material, radius: number, points: Point[]): THREE.Mesh {
      const curve = new THREE.CatmullRomCurve3(points.map(vector));
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, radius, 7), material);
      to.add(mesh);
      return mesh;
    },
  };
}
type Builder = ReturnType<typeof makeBuilder>;

/** 頭の片側の、角とひげ。ひげは動かすので返す */
function addHorns(head: THREE.Group, { tube }: Builder, m: Materials, d: number): THREE.Mesh {
  tube(head, m.gold, 0.065, [
    [-0.05, 0.35, d * 0.2],
    [-0.45, 0.72, d * 0.34],
    [-1, 0.95, d * 0.4],
  ]);
  tube(head, m.gold, 0.045, [
    [-0.45, 0.72, d * 0.34],
    [-0.5, 0.98, d * 0.42],
    [-0.72, 1.18, d * 0.46],
  ]);
  return tube(head, m.gold, 0.024, [
    [1.12, 0.02, d * 0.2],
    [1.35, -0.1, d * 0.6],
    [0.9, -0.1, d * 1.05],
    [0.1, 0.1, d * 1.35],
    [-0.7, 0, d * 1.5],
  ]);
}

/** 頭。前が +x、上が +y */
function makeHead(builder: Builder, m: Materials) {
  const { blob } = builder;
  const head = new THREE.Group();
  blob(head, m.pale, [0.1, 0.08, 0], [0.56, 0.4, 0.42]);
  blob(head, m.pale, [0.72, 0.02, 0], [0.52, 0.2, 0.27]);
  blob(head, m.pale, [1.08, 0.1, 0], [0.18, 0.15, 0.24]);
  blob(head, m.mouth, [0.6, -0.12, 0], [0.42, 0.07, 0.18]);
  const jaw = new THREE.Group();
  jaw.position.set(0.15, -0.16, 0);
  blob(jaw, m.pale, [0.45, -0.04, 0], [0.48, 0.1, 0.22]);
  head.add(jaw);

  const manes: THREE.Mesh[] = [];
  const whiskers: THREE.Mesh[] = [];
  const maneShape = new THREE.ConeGeometry(0.15, 0.95, 5).translate(0, 0.42, 0);
  const toothShape = new THREE.ConeGeometry(0.035, 0.13, 6).rotateX(Math.PI);
  for (const d of SIDES) {
    blob(head, m.gold, [0.32, 0.34, d * 0.24], [0.24, 0.08, 0.12]);
    blob(head, m.eye, [0.36, 0.23, d * 0.29], [0.13, 0.11, 0.08]);
    blob(head, m.dark, [0.41, 0.23, d * 0.345], [0.045, 0.085, 0.04]);
    blob(head, m.dark, [1.2, 0.15, d * 0.13], [0.04, 0.04, 0.04]);
    whiskers.push(addHorns(head, builder, m, d));
    for (let i = 0; i < 6; i++) {
      const mane = new THREE.Mesh(maneShape, m.fire);
      mane.position.set(-0.12 - 0.05 * i, 0.3 - i * 0.13, d * (0.26 + 0.03 * i));
      mane.rotation.set(d * (0.25 + i * 0.28), 0, 1.75 + i * 0.06);
      head.add(mane);
      manes.push(mane);
    }
    for (const x of [0.55, 0.72, 0.9]) {
      const tooth = new THREE.Mesh(toothShape, m.pale);
      tooth.position.set(x, -0.17, d * 0.17);
      head.add(tooth);
    }
  }
  return { head, jaw, manes, whiskers };
}

function makeLeg({ tube }: Builder, m: Materials, d: number): THREE.Group {
  const leg = new THREE.Group();
  tube(leg, m.pale, 0.13, [
    [0, -0.15, d * 0.4],
    [0.1, -0.55, d * 0.85],
    [-0.3, -1, d * 0.95],
  ]);
  for (const z of [-0.16, 0, 0.16]) {
    tube(leg, m.gold, 0.045, [
      [-0.3, -1, d * 0.95],
      [-0.05, -1.12, d * 0.95 + z * 1.4],
      [0.08, -1.3, d * 0.95 + z * 1.7],
    ]);
  }
  return leg;
}

/** 尾の先の毛 */
function makeTuft(m: Materials): THREE.Group {
  const tuft = new THREE.Group();
  for (let i = -3; i <= 3; i++) {
    const shape = new THREE.ConeGeometry(0.13, 1.3 - Math.abs(i) * 0.16, 5).translate(0, 0.55, 0);
    const hair = new THREE.Mesh(shape, m.fire);
    hair.rotation.z = Math.PI / 2 + i * 0.2;
    tuft.add(hair);
  }
  return tuft;
}

/** 竜を作る。skin はコイの体の絵で、金色にして使う */
export function makeDragon(skin: THREE.Texture): Dragon {
  const path = makePath();
  const materials = makeMaterials();
  const builder = makeBuilder();
  const root = new THREE.Group();

  const scales = standard('#fff', { map: skin, roughness: 0.4, side: THREE.DoubleSide });
  scales.color.setRGB(2.7, 2.1, 1);
  const body = new THREE.Mesh(bodyGeometry(), scales);
  const ridge = new THREE.Mesh(ridgeGeometry(), materials.fire);
  body.frustumCulled = false;
  ridge.frustumCulled = false;
  const position = body.geometry.getAttribute('position');
  const normal = body.geometry.getAttribute('normal');
  const edge = ridge.geometry.getAttribute('position');
  const { head, jaw, manes, whiskers } = makeHead(builder, materials);
  const legs = [15, 38].flatMap((ring) =>
    SIDES.map((d) => ({ ring, leg: makeLeg(builder, materials, d) })),
  );
  const tuft = makeTuft(materials);
  root.add(body, ridge, head, tuft, ...legs.map(({ leg }) => leg));

  const basis = new THREE.Matrix4();
  function put(part: THREE.Object3D, s: number, size: number): void {
    const { at, front, up } = path.frameAt(s);
    front.normalize();
    up.normalize();
    basis.makeBasis(front, up, new THREE.Vector3().crossVectors(front, up));
    part.quaternion.setFromRotationMatrix(basis);
    part.position.copy(at);
    part.scale.setScalar(size);
  }

  const out = new THREE.Vector3();
  /** 輪を 1 つ置き、その中心を返す */
  function placeRing(i: number, s: number, t: number): THREE.Vector3 {
    const { at, front, up, right } = path.frameAt(s);
    const radius = thickness(i / RINGS);
    at.addScaledVector(right, 0.16 * Math.sin(i * 0.42 - t * 7) * Math.min(1, i / 10));
    for (let j = 0; j < AROUND; j++) {
      const angle = (j / AROUND) * Math.PI * 2;
      out.copy(up).multiplyScalar(Math.cos(angle)).addScaledVector(right, Math.sin(angle));
      const n = i * AROUND + j;
      normal.setXYZ(n, out.x, out.y, out.z);
      position.setXYZ(n, at.x + out.x * radius, at.y + out.y * radius, at.z + out.z * radius);
    }
    const spike = i < 3 || i === RINGS ? 0 : (i % 2 ? 0.36 : 0.14) * (0.35 + radius);
    out.copy(at).addScaledVector(up, radius * 0.9);
    edge.setXYZ(i * 2, out.x, out.y, out.z);
    out.copy(at).addScaledVector(up, radius + spike);
    out.addScaledVector(front, -0.22);
    edge.setXYZ(i * 2 + 1, out.x, out.y, out.z);
    return at;
  }

  return {
    root,
    headAt: (t) => path.frameAt(path.progress(t)).at,
    update(t) {
      const s = path.progress(t);
      const ringAt = (i: number) => s - 0.3 - i * RING_GAP;
      for (let i = 0; i < RINGS; i++) placeRing(i, ringAt(i), t);
      put(tuft, ringAt(RINGS), 0.9);
      tuft.position.copy(placeRing(RINGS, ringAt(RINGS), t));
      for (const changed of [position, normal, edge]) changed.needsUpdate = true;

      put(head, s, 1.05);
      jaw.rotation.z = -0.16 - 0.12 * Math.sin(t * 3);
      whiskers.forEach((whisker, i) => {
        whisker.rotation.x = 0.12 * Math.sin(t * 4 + i);
      });
      manes.forEach((mane, i) => {
        mane.scale.y = 1 + 0.15 * Math.sin(t * 9 + i);
      });
      for (const { leg, ring } of legs) {
        put(leg, ringAt(ring), 0.85);
        leg.rotateZ(0.25 * Math.sin(t * 3 + ring));
      }
    },
  };
}
