import type * as THREE from 'three';

/** 透ける部品の濃さを、goal へ少しずつ近づける。速さはコマ数で変わらない */
export function fadeTo(material: THREE.Material, goal: number, dt: number): void {
  material.opacity += (goal - material.opacity) * (1 - Math.exp(-9.75 * dt));
  // 透けている間は、奥にいる魚を隠さない
  material.depthWrite = material.opacity > 0.9;
}
