import type { EffectId } from '../audio/songs';
import type { Warmable } from '../prepare';

/** 段階の最後の、見るだけの場面 */
export interface Finale extends Warmable {
  /** flash は画面を白くする強さ（0〜1）。ended の後も、呼べば景色は動き続ける */
  update(dt: number): { flash: number; ended: boolean };
  /** 後から出る物も含めて、全部のシェーダーを今すぐ作る */
  compile(): void;
  render(): void;
  resize(): void;
  /** 最後まで飛ばす */
  skip(): void;
  dispose(): void;
  /** 効果音と、鳴らす時刻 */
  readonly cues: readonly { at: number; effect: EffectId }[];
}
