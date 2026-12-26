import * as THREE from 'three';
import { expect, it } from 'vitest';
import { createWarmer } from './warmer';

/** 描くように頼まれたとき、Three.js の決まりで見えている物の名前を残す、にせの描画 */
function setup() {
  const shots: string[][] = [];
  const compiled: string[] = [];
  const renderer = {
    getContext: () => ({ isContextLost: () => false }),
    compileAsync: async (part: THREE.Object3D) => void compiled.push(part.name),
    setScissor() {},
    setScissorTest() {},
    render(scene: THREE.Scene, camera: THREE.Camera) {
      const seen: string[] = [];
      scene.traverseVisible((object) => {
        if (object.name && object.layers.test(camera.layers)) seen.push(object.name);
      });
      shots.push(seen);
    },
  } as unknown as THREE.WebGLRenderer;
  const scene = new THREE.Scene();
  const mesh = (name: string, geometry = new THREE.BufferGeometry()) =>
    Object.assign(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()), { name });
  const sun = Object.assign(new THREE.DirectionalLight(), { name: 'sun' });
  const hidden = Object.assign(new THREE.Group(), { visible: false });
  const [a, b, child] = [mesh('a'), mesh('b'), mesh('child')];
  hidden.add(b);
  a.add(child);
  const twin = Object.assign(new THREE.Mesh(a.geometry, a.material), { name: 'twin' });
  scene.add(sun, a, hidden, twin);
  return { shots, compiled, scene, renderer, camera: new THREE.PerspectiveCamera(), hidden, a };
}

it('1 回に 1 つだけ、隠れた物も、明かりと一緒に描く。同じ形と材質の物は 1 回だけ', () => {
  const { shots, scene, renderer, camera } = setup();
  const warmer = createWarmer(renderer, scene, camera);
  expect([warmer.touch(), warmer.touch(), warmer.touch()]).toEqual([true, true, false]);
  expect(shots).toEqual([
    ['sun', 'a'],
    ['sun', 'child'],
    ['sun', 'b'],
  ]);
});

it('同じ形と材質でも、影の受け方が違えばシェーダーも違うので、別に描く', () => {
  const { shots, scene, renderer, camera } = setup();
  scene.getObjectByName('twin')?.traverse((object) => {
    object.receiveShadow = true;
  });
  const warmer = createWarmer(renderer, scene, camera);
  while (warmer.touch());
  expect(shots.at(-1)).toEqual(['sun', 'twin']);
});

it.each([
  ['線', new THREE.LineSegments()],
  ['点', new THREE.Points()],
  ['板', new THREE.Sprite()],
])('%sも描く', (name, object) => {
  const { shots, renderer, camera } = setup();
  const scene = new THREE.Scene().add(Object.assign(object, { name }));
  createWarmer(renderer, scene, camera).touch();
  expect(shots).toEqual([[name]]);
});

it('次に描く物のシェーダーを、先に作る', async () => {
  const { compiled, scene, renderer, camera } = setup();
  const warmer = createWarmer(renderer, scene, camera);
  await warmer.warm();
  warmer.touch();
  await warmer.warm();
  expect(compiled).toEqual(['a', 'child']);
});

it('後から変わる背景も、初めの 1 回に描いておく', () => {
  const { scene, renderer, camera } = setup();
  const [now, later] = [new THREE.Color(), new THREE.Texture()];
  scene.background = now;
  const seen: unknown[] = [];
  renderer.render = () => void seen.push(scene.background);
  const warmer = createWarmer(renderer, scene, camera, later);
  while (warmer.touch());
  expect(seen).toEqual([later, now, now]);
  expect(scene.background).toBe(now);
});

it('restart すると、後から変わる背景も含めて始めからやり直す', () => {
  const { scene, renderer, camera } = setup();
  const later = new THREE.Texture();
  const seen: unknown[] = [];
  renderer.render = () => void seen.push(scene.background);
  const warmer = createWarmer(renderer, scene, camera, later);
  warmer.touch();
  warmer.touch();
  warmer.restart();
  while (warmer.touch());
  expect(seen).toEqual([later, null, later, null, null]);
});

it('描いた後は、見え方の設定を元に戻す', () => {
  const { scene, renderer, camera, hidden } = setup();
  const look = () => {
    const found: unknown[] = [camera.layers.mask];
    scene.traverse(({ layers, visible, frustumCulled }) => {
      found.push([layers.mask, visible, frustumCulled]);
    });
    return found;
  };
  const before = look();
  const warmer = createWarmer(renderer, scene, camera);
  while (warmer.touch());
  expect(look()).toEqual(before);
  expect(hidden.visible).toBe(false);
});

it('描画に失敗しても、見え方の設定を元に戻す', () => {
  const { scene, renderer, camera, a } = setup();
  renderer.render = () => {
    throw new Error('render');
  };
  expect(() => createWarmer(renderer, scene, camera).touch()).toThrow('render');
  expect([a.layers.mask, camera.layers.mask, a.frustumCulled]).toEqual([1, 1, true]);
});
