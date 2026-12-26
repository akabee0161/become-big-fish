import type { StageConfig, StageId } from '../rules/types';
import { KOI } from './koi';
import { SHARK } from './shark';
import { TUNA } from './tuna';

export const STAGES: Record<StageId, StageConfig> = { koi: KOI, tuna: TUNA, shark: SHARK };
