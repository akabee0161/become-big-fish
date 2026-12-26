import type { FoeTuning, SceneConfig, StageConfig } from '../rules/types';

const tuning: FoeTuning = { warn: 0.8, chase: 4.5, rest: 3, speed: 1.0, lead: 0.6 };

const POND: SceneConfig = {
  kind: 'eat',
  place: 'pond',
  me: 'white-koi',
  need: 8,
  food: 15,
  foes: 0,
  shoals: 0,
  from: 0.5,
  to: 0.75,
  tuning,
};
const RIVER: SceneConfig = {
  kind: 'hide',
  place: 'river',
  me: 'white-koi',
  need: 10,
  food: 20,
  foes: 2,
  shoals: 0,
  from: 0.8,
  to: 1.05,
  tuning,
};
const BASIN: SceneConfig = {
  kind: 'hunt',
  place: 'basin',
  me: 'white-koi',
  need: 3,
  food: 0,
  foes: 3,
  shoals: 0,
  from: 1.7,
  to: 1.9,
  tuning,
};

export const KOI: StageConfig = {
  id: 'koi',
  name: 'コイ',
  pace: 1,
  foe: 'red-koi',
  foeExit: 'eaten',
  finale: 'falls',
  songs: { swim: 'swim', chase: 'chase', finale: 'finale' },
  foeSound: 'eat',
  scenes: [POND, RIVER, BASIN],
};
