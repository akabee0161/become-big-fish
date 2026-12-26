import type { FoeTuning, SceneConfig, StageConfig } from '../rules/types';

const tuning: FoeTuning = { warn: 0.6, chase: 5, rest: 2, speed: 0.95, lead: 0.8 };

const VALLEY: SceneConfig = {
  kind: 'eat',
  place: 'valley',
  me: 'kid-shark',
  need: 8,
  food: 14,
  foes: 0,
  shoals: 0,
  from: 0.65,
  to: 0.9,
  tuning,
};
const WRECK: SceneConfig = {
  kind: 'hide',
  place: 'wreck',
  me: 'kid-shark',
  need: 10,
  food: 18,
  foes: 3,
  shoals: 0,
  from: 0.95,
  to: 1.2,
  tuning,
};
const ABYSS: SceneConfig = {
  kind: 'hunt',
  place: 'abyss',
  me: 'big-shark',
  need: 3,
  food: 0,
  foes: 3,
  shoals: 0,
  from: 1.8,
  to: 2,
  tuning,
};

export const SHARK: StageConfig = {
  id: 'shark',
  name: 'サメ',
  pace: 1.2,
  foe: 'orca',
  foeExit: 'knocked',
  // 最後の場面と曲ができるまでのつなぎ
  finale: 'awake',
  songs: { swim: 'sea', chase: 'chase', finale: 'jump' },
  foeSound: 'bump',
  scenes: [VALLEY, WRECK, ABYSS],
};
