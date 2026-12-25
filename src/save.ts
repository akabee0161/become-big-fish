const KEY = 'become-big-fish:save:v1';

/** ステージごとの、いちばん速い秒数 */
export interface Best {
  koi?: number;
}

const isSeconds = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

/** 記録を読む。壊れている・読めないときは、記録なしとして扱う */
export function loadBest(storage: () => Storage): Best {
  try {
    const saved: unknown = JSON.parse(storage().getItem(KEY) ?? '{}');
    if (typeof saved !== 'object' || saved === null || !('koi' in saved)) return {};
    return isSeconds(saved.koi) ? { koi: saved.koi } : {};
  } catch {
    return {};
  }
}

/** 今までより速いときだけ書き換え、いちばん速い記録を返す。保存できなくても遊びは止めない */
export function saveBest(storage: () => Storage, stage: 'koi', seconds: number): Best {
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
