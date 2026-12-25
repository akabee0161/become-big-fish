import type { Layout, PlaceId, Rnd } from '../rules/types';
import { makeBasin } from './basin';
import type { PlaceView } from './common';
import { makePond } from './pond';
import { makeRiver } from './river';

export type { PlaceView } from './common';

const MAKERS: Record<PlaceId, (layout: Layout, rnd: Rnd) => PlaceView> = {
  pond: makePond,
  river: makeRiver,
  basin: makeBasin,
  // 沖の海ができるまでのつなぎ
  'morning-sea': makePond,
  'day-sea': makePond,
  'evening-sea': makePond,
};

export function makePlace(id: PlaceId, layout: Layout, rnd: Rnd): PlaceView {
  return MAKERS[id](layout, rnd);
}
