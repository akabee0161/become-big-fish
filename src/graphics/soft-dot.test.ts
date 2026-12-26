import { describe, expect, it } from 'vitest';
import { softDot } from './soft-dot';

describe('ぼけた丸の絵', () => {
  const { data, width } = softDot().image as { data: Uint8Array; width: number };
  const pixel = (x: number, y: number) => [
    ...data.slice((y * width + x) * 4, (y * width + x) * 4 + 4),
  ];

  it('どの点も真っ白で、透け方だけが違う', () => {
    for (let i = 0; i < data.length; i += 4) {
      expect([...data.slice(i, i + 3)]).toEqual([255, 255, 255]);
    }
  });

  it('真ん中は透けず、外へ行くほど透け、縁では消える', () => {
    const middle = width / 2;
    const alphas = [0, 4, 8, 12].map((far) => pixel(middle + far, middle)[3] ?? -1);
    expect(alphas[0]).toBe(255);
    expect(alphas).toEqual([...alphas].sort((a, b) => b - a));
    expect(pixel(0, middle)[3]).toBe(0);
    expect(pixel(width - 1, middle)[3]).toBe(0);
  });
});
