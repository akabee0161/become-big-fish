import type { FoeTuning, StageConfig } from '../rules/types';

const tuning: FoeTuning = { warn: 0.8, chase: 4.5, rest: 3, speed: 1.0, lead: 0.6 };

export const KOI: StageConfig = {
  id: 'koi',
  name: 'コイ',
  pace: 1,
  scenes: [
    { kind: 'eat', place: 'pond', need: 8, food: 15, foes: 0, from: 0.5, to: 0.75, tuning },
    { kind: 'hide', place: 'river', need: 10, food: 20, foes: 2, from: 0.8, to: 1.05, tuning },
    { kind: 'hunt', place: 'basin', need: 3, food: 0, foes: 3, from: 1.7, to: 1.9, tuning },
  ],
};
