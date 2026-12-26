import { type BendUniforms, bendAt, bendUniforms } from './bend';

const PLACES = [1, 0.5, 0, -0.5, -1.2];

/** 変える前の式の写し */
function koiBendAt({ uBeat, uAmp, uTurn }: BendUniforms, x: number): number {
  const d = (1 - x) / 2.2;
  const wave = uAmp.value * (0.16 - 0.5 * d + 1.3 * d * d);
  return wave * Math.sin(6.2832 * (d * 0.95 - uBeat.value)) + uTurn.value * d * d;
}

/** 尾を 1 回振る間の、いちばん大きい横へのずれ。uAmp を 1 とした割合 */
function swingAt(stiff: number, x: number): number {
  const uniforms = bendUniforms(stiff);
  uniforms.uAmp.value = 1;
  const offsets = Array.from({ length: 200 }, (_, i) => {
    uniforms.uBeat.value = i / 200;
    return Math.abs(bendAt(uniforms, x));
  });
  return Math.max(...offsets);
}

it('硬さ 0 では、波の形がコイのまま', () => {
  const uniforms = bendUniforms();
  expect(uniforms.uStiff.value).toBe(0);
  for (const [beat, turn] of [
    [0, 0],
    [0.3, 0.2],
    [1.7, -0.1],
  ] as const) {
    uniforms.uBeat.value = beat;
    uniforms.uTurn.value = turn;
    for (const x of PLACES) {
      expect(bendAt(uniforms, x)).toBeCloseTo(koiBendAt(uniforms, x), 10);
    }
  }
});

it('硬さ 1 では、体の前 4 割の振れが uAmp の 1 割より小さく、尾の先は 9 割より大きい', () => {
  for (const d of [0, 0.1, 0.2, 0.3, 0.4]) expect(swingAt(1, 1 - 2.2 * d)).toBeLessThan(0.1);
  expect(swingAt(1, -1.2)).toBeGreaterThan(0.9);
});

it('硬さが 0.35 のサメの振れは、硬さ 0 と 1 の間', () => {
  for (const x of PLACES) {
    const [soft, shark, stiff] = [swingAt(0, x), swingAt(0.35, x), swingAt(1, x)];
    expect(shark).toBeGreaterThan(Math.min(soft, stiff));
    expect(shark).toBeLessThan(Math.max(soft, stiff));
  }
});
