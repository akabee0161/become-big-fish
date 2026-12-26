import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { disposeTree, markShared } from './dispose';

function sample(map: THREE.Texture) {
  const material = new THREE.MeshStandardMaterial({ map });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), material);
  const spy = vi.fn();
  for (const part of [mesh.geometry, material, map]) {
    part.addEventListener('dispose', ({ target }: { target: object }) => spy(target));
  }
  return { mesh, material, gone: () => spy.mock.calls.map(([target]) => target) };
}

it('形と絵は片付け、材質は残してシェーダーを使い回せるようにする', () => {
  const map = new THREE.Texture();
  const { mesh, gone } = sample(map);
  disposeTree(new THREE.Group().add(mesh));
  expect(gone()).toEqual([mesh.geometry, map]);
});

it('使い回す印の付いた絵は片付けない', () => {
  const { mesh, gone } = sample(markShared(new THREE.Texture()));
  disposeTree(mesh);
  expect(gone()).toEqual([mesh.geometry]);
});
