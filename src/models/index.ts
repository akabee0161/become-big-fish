import type { FishId } from '../rules/types';
import { type FishModel, makeKoi } from './koi';
import { makeShark } from './shark';
import { makeTuna } from './tuna';

export type { FishModel, FishPose } from './koi';

const MAKERS: Record<FishId, () => FishModel> = {
  'white-koi': () => makeKoi('white'),
  'red-koi': () => makeKoi('red'),
  tuna: () => makeTuna('blue'),
  'gold-tuna': () => makeTuna('gold'),
  shark: makeShark,
};

export const makeFish = (id: FishId): FishModel => MAKERS[id]();
