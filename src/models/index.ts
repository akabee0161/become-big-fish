import type { FishId } from '../rules/types';
import { makeBlueShark } from './blue-shark';
import { type FishModel, makeKoi } from './koi';
import { makeMegalodon } from './megalodon';
import { makeOrca } from './orca';
import { makeShark } from './shark';
import { makeTuna } from './tuna';

export type { FishModel, FishPose } from './koi';

const MAKERS: Record<FishId, () => FishModel> = {
  'white-koi': () => makeKoi('white'),
  'red-koi': () => makeKoi('red'),
  tuna: () => makeTuna('blue'),
  'gold-tuna': () => makeTuna('gold'),
  shark: makeShark,
  'kid-shark': () => makeBlueShark('kid'),
  'big-shark': () => makeBlueShark('big'),
  orca: makeOrca,
  megalodon: makeMegalodon,
};

export const makeFish = (id: FishId): FishModel => MAKERS[id]();
