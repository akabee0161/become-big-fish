import type { Layout, PlaceId, Rnd } from '../rules/types';
import { makeBasin } from './basin';
import type { PlaceView } from './common';
import { makePond } from './pond';
import { makeRiver } from './river';
import { makeSea } from './sea';

export type { PlaceView } from './common';

const MAKERS: Record<PlaceId, (layout: Layout, rnd: Rnd) => PlaceView> = {
  pond: makePond,
  river: makeRiver,
  basin: makeBasin,
  'morning-sea': makeSea('morning'),
  'day-sea': makeSea('day'),
  'evening-sea': makeSea('evening'),
  // 深い海の景色ができるまでのつなぎ
  valley: makeSea('day'),
  wreck: makeSea('day'),
  abyss: makeSea('day'),
};

export function makePlace(id: PlaceId, layout: Layout, rnd: Rnd): PlaceView {
  return MAKERS[id](layout, rnd);
}
