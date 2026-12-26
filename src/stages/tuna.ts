import type { FoeTuning, SceneConfig, StageConfig } from '../rules/types';

const tuning: FoeTuning = { warn: 0.7, chase: 5, rest: 2, speed: 1.0, lead: 0.8 };

const MORNING: SceneConfig = {
  kind: 'eat',
  place: 'morning-sea',
  me: 'tuna',
  need: 8,
  food: 14,
  foes: 0,
  shoals: 0,
  from: 0.65,
  to: 0.9,
  tuning,
};
const DAY: SceneConfig = {
  kind: 'hide',
  place: 'day-sea',
  me: 'tuna',
  need: 10,
  food: 18,
  foes: 2,
  shoals: 4,
  from: 0.95,
  to: 1.2,
  tuning,
};
const EVENING: SceneConfig = {
  kind: 'hunt',
  place: 'evening-sea',
  me: 'tuna',
  need: 3,
  food: 0,
  foes: 3,
  shoals: 0,
  from: 1.7,
  to: 1.9,
  tuning,
};

export const TUNA: StageConfig = {
  id: 'tuna',
  name: 'マグロ',
  pace: 1.3,
  foe: 'shark',
  foeExit: 'knocked',
  finale: 'jump',
  songs: { swim: 'sea', chase: 'chase', finale: 'jump' },
  foeSound: 'bump',
  scenes: [MORNING, DAY, EVENING],
};
