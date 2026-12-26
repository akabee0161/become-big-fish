import type { StageId } from './rules/types';

export type Screen = 'title' | 'select' | 'intro' | 'play' | 'pause' | 'retry' | 'finale' | 'end';

export interface Flow {
  screen: Screen;
  /** 選んだステージ。選ぶ前は、題の画面と同じコイ */
  stage: StageId;
  scene: 0 | 1 | 2;
  /** 遊んでいた秒数。芝居とやり直しの画面の間は増えない */
  seconds: number;
}

export type FlowEvent =
  | { type: 'tap' }
  | { type: 'pick'; stage: StageId }
  | { type: 'introEnd' }
  | { type: 'pause' }
  | { type: 'quit' }
  | { type: 'tick'; dt: number }
  | { type: 'lose' }
  | { type: 'next' }
  | { type: 'finaleEnd' };

export const START: Flow = { screen: 'title', stage: 'koi', scene: 0, seconds: 0 };

function advancePlay(flow: Flow, event: FlowEvent): Flow {
  switch (event.type) {
    case 'tick':
      return { ...flow, seconds: flow.seconds + event.dt };
    case 'pause':
      return { ...flow, screen: 'pause' };
    case 'lose':
      return { ...flow, screen: 'retry' };
    case 'next':
      if (flow.scene === 2) return { ...flow, screen: 'finale' };
      return { ...flow, screen: 'intro', scene: flow.scene === 0 ? 1 : 2 };
    default:
      return flow;
  }
}

/** 画面の移り変わり。今の画面で意味のない出来事は、同じ flow を返す */
export function advance(flow: Flow, event: FlowEvent): Flow {
  const { type } = event;
  switch (flow.screen) {
    case 'title':
      return type === 'tap' ? { ...flow, screen: 'select' } : flow;
    case 'select':
      if (event.type !== 'pick') return flow;
      return { screen: 'play', stage: event.stage, scene: 0, seconds: 0 };
    case 'intro':
      return type === 'introEnd' || type === 'tap' ? { ...flow, screen: 'play' } : flow;
    case 'play':
      return advancePlay(flow, event);
    case 'pause':
      if (type === 'quit') return { ...flow, screen: 'select' };
      return type === 'tap' ? { ...flow, screen: 'play' } : flow;
    case 'retry':
      if (type === 'quit') return { ...flow, screen: 'select' };
      return type === 'tap' ? { ...flow, screen: 'play' } : flow;
    case 'finale':
      return type === 'finaleEnd' ? { ...flow, screen: 'end' } : flow;
    case 'end':
      return type === 'tap' ? { ...flow, screen: 'select' } : flow;
  }
}
