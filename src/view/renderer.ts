import * as THREE from 'three';

/** 描画の土台を作る。3D が使えないブラウザでは null */
export function createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer | null {
  try {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.shadowMap.enabled = true;
    return renderer;
  } catch (error) {
    console.warn('3D を使えません', error);
    return null;
  }
}

/**
 * 端末が 3D の描画を取り上げたときと、返したときに知らせる。
 * 形や絵を送り直すのは Three.js がするので、返ったら描き続ければ元に戻る
 */
export function watchContext(
  renderer: THREE.WebGLRenderer,
  onLost: () => void,
  onRestored: () => void,
): void {
  renderer.domElement.addEventListener('webglcontextlost', onLost);
  renderer.domElement.addEventListener('webglcontextrestored', onRestored);
}

/** 画面の大きさに合わせる。細かさは 2 倍まで */
export function fitToWindow(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.fov = camera.aspect < 1 ? 62 : 48;
  camera.updateProjectionMatrix();
}
