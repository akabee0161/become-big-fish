import * as THREE from 'three';
import type { Warmable } from '../prepare';

export interface Warmer extends Warmable {
  /** 後から出る物も含めて、全部のシェーダーを今すぐまとめて作る。用意が間に合わなかったときに使う */
  compile(): void;
  /** 始めからやり直す。描画が途切れて、シェーダーが消えた後に使う */
  restart(): void;
}

/** 試しに描く間だけ使う、見える物を分けるための番号 */
const TOUCH_LAYER = 31;

const DRAWN = [THREE.Mesh, THREE.Line, THREE.Points, THREE.Sprite];
type Drawn = THREE.Mesh | THREE.Line | THREE.Points | THREE.Sprite;
const isDrawn = (object: THREE.Object3D): object is Drawn =>
  DRAWN.some((kind) => object instanceof kind);

/** 描く物の一覧。形・材質・影の扱いが同じ物は、1 つだけ */
function partsOf(scene: THREE.Scene): THREE.Object3D[] {
  const seen = new Set<string>();
  const parts: THREE.Object3D[] = [];
  scene.traverse((object) => {
    if (!isDrawn(object)) return;
    const materials = [object.material].flat().map(({ uuid }) => uuid);
    const { castShadow, receiveShadow } = object;
    const key = [object.geometry.uuid, ...materials, castShadow, receiveShadow].join(' ');
    if (seen.has(key)) return;
    seen.add(key);
    parts.push(object);
  });
  return parts;
}

/**
 * 場面のシェーダーを、使う前に作る。
 * まとめて頼むと全部が終わるまで止まる端末があるので、部品を 1 つずつ頼む。
 * 作り終えていても初めて描くときに止まる端末もあるので、描くところまで済ませる。
 * later は、後から変わる背景
 */
export function createWarmer(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  later?: THREE.Texture,
): Warmer {
  let queue: THREE.Object3D[] | undefined;
  const parts = () => {
    queue ??= partsOf(scene);
    return queue;
  };
  let background = later;
  const canDraw = () => !renderer.getContext().isContextLost();

  /** part と明かりだけを描く。明かりが欠けると、本番と違うシェーダーになる */
  function draw(part: THREE.Object3D): void {
    const undo: (() => void)[] = [];
    const show = (object: THREE.Object3D | THREE.Camera) => {
      const { mask } = object.layers;
      undo.push(() => {
        object.layers.mask = mask;
      });
      object.layers.enable(TOUCH_LAYER);
    };
    try {
      scene.traverse((object) => {
        if (object instanceof THREE.Light) show(object);
      });
      show(part);
      show(camera);
      camera.layers.set(TOUCH_LAYER);
      const { frustumCulled } = part;
      undo.push(() => {
        part.frustumCulled = frustumCulled;
      });
      part.frustumCulled = false;
      for (let object: THREE.Object3D | null = part; object; object = object.parent) {
        const [hidden, { visible }] = [object, object];
        undo.push(() => {
          hidden.visible = visible;
        });
        hidden.visible = true;
      }
      if (background) {
        const now = scene.background;
        undo.push(() => {
          scene.background = now;
        });
        scene.background = background;
        background = undefined;
      }
      // 絵は要らないので、塗るのは 1 画素だけにする
      renderer.setScissor(0, 0, 1, 1);
      renderer.setScissorTest(true);
      renderer.render(scene, camera);
    } finally {
      renderer.setScissorTest(false);
      for (const back of undo) back();
    }
  }

  return {
    compile() {
      if (canDraw()) renderer.compile(scene, camera);
    },
    restart() {
      queue = undefined;
      background = later;
    },
    async warm() {
      const [part] = parts();
      if (part && canDraw()) await renderer.compileAsync(part, camera, scene);
    },
    touch() {
      const part = parts().shift();
      if (part) draw(part);
      return parts().length > 0;
    },
  };
}
