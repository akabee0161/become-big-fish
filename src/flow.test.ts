import { type Flow, type FlowEvent, START, advance } from './flow';

const go = (flow: Flow, ...events: FlowEvent[]) => events.reduce(advance, flow);
const tap: FlowEvent = { type: 'tap' };
const pick: FlowEvent = { type: 'pick', stage: 'koi' };
const next: FlowEvent = { type: 'next' };
const lose: FlowEvent = { type: 'lose' };
const introEnd: FlowEvent = { type: 'introEnd' };
const finaleEnd: FlowEvent = { type: 'finaleEnd' };
const tick = (dt: number): FlowEvent => ({ type: 'tick', dt });

it('題 → 選ぶ → 場面 1 は芝居なしで play', () => {
  expect(START).toEqual({ screen: 'title', scene: 0, seconds: 0 });
  expect(go(START, tap).screen).toBe('select');
  expect(go(START, tap, pick)).toEqual({ screen: 'play', scene: 0, seconds: 0 });
});

it('場面 2・3 は intro → play → finale → end → 選ぶ', () => {
  const second = go(START, tap, pick, next);
  expect(second).toMatchObject({ screen: 'intro', scene: 1 });
  expect(go(second, introEnd)).toMatchObject({ screen: 'play', scene: 1 });
  const third = go(second, introEnd, next);
  expect(third).toMatchObject({ screen: 'intro', scene: 2 });
  const finale = go(third, introEnd, next);
  expect(finale.screen).toBe('finale');
  expect(go(finale, finaleEnd).screen).toBe('end');
  expect(go(finale, finaleEnd, tap).screen).toBe('select');
});

it('芝居は、押すと飛ばせる', () => {
  expect(go(START, tap, pick, next, tap)).toMatchObject({ screen: 'play', scene: 1 });
});

it('lose で retry、tap で同じ場面の play（芝居なし）。秒数は引き継ぐ', () => {
  const lost = go(START, tap, pick, tick(5), next, introEnd, tick(3), lose);
  expect(lost).toEqual({ screen: 'retry', scene: 1, seconds: 8 });
  expect(go(lost, tap)).toEqual({ screen: 'play', scene: 1, seconds: 8 });
});

it('秒数が増えるのは play の間だけ', () => {
  const play = go(START, tick(1), tap, tick(1), pick, tick(2));
  expect(play.seconds).toBe(2);
  const later = go(play, next, tick(1), introEnd, lose, tick(1));
  expect(later.seconds).toBe(2);
});

it('もう一度選ぶと、場面も秒数も始めから', () => {
  const end = { screen: 'end', scene: 2, seconds: 90 } as const;
  expect(go(end, tap, pick)).toEqual({ screen: 'play', scene: 0, seconds: 0 });
});

it('今の画面で意味のない出来事は、同じ flow を返す', () => {
  const retry = go(START, tap, pick, lose);
  for (const event of [next, lose, introEnd, finaleEnd, pick, tick(1)]) {
    expect(advance(retry, event)).toBe(retry);
  }
  expect(advance(START, pick)).toBe(START);
  const finale: Flow = { screen: 'finale', scene: 2, seconds: 60 };
  expect(advance(finale, tap)).toBe(finale);
});

it('遊んでいる途中で止め、続けるか、選ぶ画面へ戻れる', () => {
  const paused = go(START, tap, pick, tick(5), { type: 'pause' });
  expect(paused).toEqual({ screen: 'pause', scene: 0, seconds: 5 });
  expect(go(paused, tick(9), lose, next)).toBe(paused);
  expect(go(paused, tap)).toEqual({ screen: 'play', scene: 0, seconds: 5 });
  expect(go(paused, { type: 'quit' }).screen).toBe('select');
  expect(advance(START, { type: 'pause' })).toBe(START);
  const play = go(START, tap, pick);
  expect(advance(play, { type: 'quit' })).toBe(play);
});
