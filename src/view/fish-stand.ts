import * as THREE from 'three';
import { disposeTree } from '../graphics/dispose';
import { makeFish } from '../models';
import type { FishId } from '../rules/types';
import { fitToWindow } from './renderer';

/** 確認用。魚を 1 匹だけ描く。turn はまわりを回る角度（1.57 で真横）、tilt は見下ろす角度 */
export function drawFishAlone(
  renderer: THREE.WebGLRenderer,
  id: FishId,
  turn: number,
  tilt: number,
  beat: number,
): void {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2f9cc9');
  const front = new THREE.DirectionalLight('#ffffff', 1.4);
  front.position.set(3, 3, 6);
  const sun = new THREE.DirectionalLight('#fff4d6', 2.6);
  sun.position.set(0.3, 15, 0.2);
  const fish = makeFish(id);
  fish.setPose({ beat, turn: 0, amp: 0.17 });
  scene.add(fish.root, new THREE.HemisphereLight('#eaf6e4', '#7f8f6c', 2), front, sun);
  const camera = new THREE.PerspectiveCamera();
  fitToWindow(renderer, camera);
  const far = camera.aspect < 1 ? 3.9 : 2.6;
  const flat = Math.cos(tilt) * far;
  camera.position.set(Math.cos(turn) * flat, Math.sin(tilt) * far, Math.sin(turn) * flat);
  camera.lookAt(-0.12, -0.05, 0);
  renderer.render(scene, camera);
  disposeTree(scene);
}
