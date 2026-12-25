import type * as THREE from 'three';

/**
 * 泳ぎの波。頭は小さく、尾ほど大きく横へ振れる。turn は曲がる向きへの体の反り。
 * stiff は体の硬さで、0（コイ）は体ごと、1（マグロ）は尾だけを振る
 */
export interface BendUniforms {
  uBeat: { value: number };
  uAmp: { value: number };
  uTurn: { value: number };
  uStiff: { value: number };
}

export const bendUniforms = (stiff = 0): BendUniforms => ({
  uBeat: { value: 0 },
  uAmp: { value: 0.19 },
  uTurn: { value: 0 },
  uStiff: { value: stiff },
});

/** 体の x の位置（鼻先が 1）での、横へのずれ。下のシェーダーと同じ式 */
export function bendAt({ uBeat, uAmp, uTurn, uStiff }: BendUniforms, x: number): number {
  const d = (1 - x) / 2.2;
  const stiff = uStiff.value;
  const soft = 0.16 - 0.5 * d + 1.3 * d * d;
  const wave = uAmp.value * (soft * (1 - stiff) + (0.03 + 0.95 * d ** 3) * stiff);
  const phase = d * (0.95 - 0.45 * stiff) - uBeat.value;
  return wave * Math.sin(6.2832 * phase) + uTurn.value * d * d;
}

/** その位置での体の傾き */
export function bendAngle(uniforms: BendUniforms, x: number): number {
  return Math.atan((bendAt(uniforms, x + 0.01) - bendAt(uniforms, x - 0.01)) / 0.02);
}

const HEADER = `uniform float uBeat,uAmp,uTurn,uStiff;
float bendAt(float x){
  float d=(1.-x)/2.2;
  float swing=mix(.16-.5*d+1.3*d*d,.03+.95*d*d*d,uStiff);
  return uAmp*swing*sin(6.2832*(d*(.95-.45*uStiff)-uBeat))+uTurn*d*d;
}
`;
const ANGLE = `float bendAng=atan((bendAt(position.x+.01)-bendAt(position.x-.01))/.02);
float cb=cos(bendAng),sb=sin(bendAng);
`;
const MOVE =
  'vec3 transformed=vec3(position.x-position.z*sb,position.y,bendAt(position.x)+position.z*cb);';
const TURN_NORMAL =
  'objectNormal=vec3(objectNormal.x*cb-objectNormal.z*sb,objectNormal.y,objectNormal.x*sb+objectNormal.z*cb);';

/** 材質に泳ぎの波を足す。影用の MeshDepthMaterial にも使う */
export function bendable<T extends THREE.Material>(material: T, uniforms: BendUniforms): T {
  const isDepth = 'isMeshDepthMaterial' in material;
  // 中身の違うシェーダーを、Three.js が同じ物として使い回さないようにする
  material.customProgramCacheKey = () => `bend-${isDepth}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const moved = shader.vertexShader.replace(
      '#include <begin_vertex>',
      (isDepth ? ANGLE : '') + MOVE,
    );
    const turned = isDepth
      ? moved
      : moved.replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>\n${ANGLE}${TURN_NORMAL}`,
        );
    shader.vertexShader = HEADER + turned;
  };
  return material;
}
