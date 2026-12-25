import type { EffectId } from '../audio/songs';

/** 段階の最後の、見るだけの場面 */
export interface Finale {
  /** flash は画面を白くする強さ（0〜1）。ended の後も、呼べば景色は動き続ける */
  update(dt: number): { flash: number; ended: boolean };
  render(): void;
  resize(): void;
  /** 最後まで飛ばす */
  skip(): void;
  dispose(): void;
  /** 効果音と、鳴らす時刻 */
  readonly cues: readonly { at: number; effect: EffectId }[];
}
