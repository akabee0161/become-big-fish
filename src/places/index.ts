import type { Layout, PlaceId, Rnd } from '../rules/types';
import type { PlaceView } from './common';
import { type PondLook, makePond } from './pond';

export type { PlaceView } from './common';

/** 川と滝つぼは、専用の景色ができるまで、水の色を変えた池を使う */
const LOOKS: Record<PlaceId, PondLook> = {
  pond: { water: '#4f8f7a', cover: false },
  river: { water: '#3f7f92', cover: true },
  basin: { water: '#8a8f63', cover: true },
};

export function makePlace(id: PlaceId, layout: Layout, rnd: Rnd): PlaceView {
  return makePond(layout, rnd, LOOKS[id]);
}
