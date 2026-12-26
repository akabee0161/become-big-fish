import type { StageId } from './rules/types';

const KEY = 'become-big-fish:save:v1';
const STAGE_IDS: readonly StageId[] = ['koi', 'tuna', 'shark'];

/** ステージごとの、いちばん速い秒数 */
export type Best = Partial<Record<StageId, number>>;

const isSeconds = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

/** 記録を読む。壊れている・読めない所は、記録なしとして扱う */
export function loadBest(storage: () => Storage): Best {
  try {
    const saved: unknown = JSON.parse(storage().getItem(KEY) ?? '{}');
    if (typeof saved !== 'object' || saved === null) return {};
    const times = saved as Record<string, unknown>;
    const best: Best = {};
    for (const id of STAGE_IDS) {
      const seconds = times[id];
      if (isSeconds(seconds)) best[id] = seconds;
    }
    return best;
  } catch {
    return {};
  }
}

/** 今までより速いときだけ書き換え、いちばん速い記録を返す。保存できなくても遊びは止めない */
export function saveBest(storage: () => Storage, stage: StageId, seconds: number): Best {
  const best = loadBest(storage);
  if (!isSeconds(seconds) || seconds >= (best[stage] ?? Number.POSITIVE_INFINITY)) return best;
  const next = { ...best, [stage]: seconds };
  try {
    storage().setItem(KEY, JSON.stringify(next));
  } catch (error) {
    console.warn('記録を保存できません', error);
  }
  return next;
}
