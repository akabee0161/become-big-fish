import type { StageConfig, StageId } from '../rules/types';
import { KOI } from './koi';
import { TUNA } from './tuna';

export const STAGES: Record<StageId, StageConfig> = { koi: KOI, tuna: TUNA };
