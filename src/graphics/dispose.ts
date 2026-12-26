import * as THREE from 'three';

const TEXTURE_KEYS = ['map', 'emissiveMap'] as const;

/** 使い回す絵に付ける印。付いた絵は disposeTree で片付けない */
export function markShared<T extends THREE.Texture>(texture: T): T {
  texture.userData.shared = true;
  return texture;
}

function disposePictures(material: THREE.Material): void {
  for (const key of TEXTURE_KEYS) {
    const texture = (material as THREE.MeshStandardMaterial)[key];
    if (texture && !texture.userData.shared) texture.dispose();
  }
}

/**
 * root から下の、形・絵・影の画像をすべて片付ける。
 * 材質は片付けない。片付けると Three.js がシェーダーも捨て、次の場面で同じ物を作り直して画面が止まる
 */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (object instanceof THREE.InstancedMesh || object instanceof THREE.DirectionalLight) {
      object.dispose();
    }
    const { geometry, material } = object as Partial<THREE.Mesh>;
    geometry?.dispose();
    for (const one of material ? [material].flat() : []) disposePictures(one);
  });
  root.removeFromParent();
}
