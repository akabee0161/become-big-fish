/**
 * 自動で遊ばせて、場面ごとの難しさを測る。
 * 遊び手は、画面に見える範囲だけを知り、0.5 秒ごとにしか考え直さない。
 */
import { makeLayout } from '../src/places/layout';
import { flatDistance } from '../src/rules/body';
import { settleIntro } from '../src/rules/intro';
import { seeded } from '../src/rules/rnd';
import { newScene, tick } from '../src/rules/scene';
import { clamp, wrap } from '../src/rules/swim';
import type { Rnd, SceneConfig, SceneState, StageConfig, StageId, Want } from '../src/rules/types';
import { STAGES } from '../src/stages';

const DT = 1 / 30;
const ARGS = process.argv.slice(2);
/** 場面と遊び方ごとの回数。`npm run bot -- 400 tuna` のように、回数とステージを選べる */
const PLAYS = ARGS.map((arg) => Math.trunc(Number(arg))).find((count) => count >= 1) ?? 40;
/** `scene=2` のように、名前を付けて渡した数。無ければ undefined */
function numberOf(name: string): number | undefined {
  const text = ARGS.find((arg) => arg.startsWith(`${name}=`))?.slice(name.length + 1);
  if (text === undefined) return undefined;
  if (!/^[1-9]\d*$/.test(text))
    throw new Error(`${name}= には 1 以上の整数を書いてください: ${text}`);
  return Number(text);
}
/** 測る場面。省くと 3 つとも */
const SCENE = numberOf('scene');
/** 乱数の種。省くと場面の番号 */
const SEED = numberOf('seed');
const THINK_SECONDS = 0.5;
const LIMIT_SECONDS = 400;

/** run: 追われたら逃げる／ignore: 追われても気にしない */
type Style = 'run' | 'ignore';
type Spot = { x: number; y: number; z: number };

interface Result {
  arrived: boolean;
  seconds: number;
  bites: number;
  tries: number;
}

const angleTo = ({ me }: SceneState, spot: { x: number; z: number }) =>
  wrap(Math.atan2(-(spot.z - me.z), spot.x - me.x) - me.h);

/** 近くて、向きを大きく変えずに行ける物を選ぶ */
function easiest<T extends Spot>(state: SceneState, spots: T[]): T | undefined {
  const cost = (spot: T) => flatDistance(spot, state.me) + Math.abs(angleTo(state, spot)) * 2;
  return [...spots].sort((a, b) => cost(a) - cost(b))[0];
}

function visibleHunter(state: SceneState) {
  return state.foes.find((foe) => {
    const inFront = Math.abs(angleTo(state, foe)) < 1.4;
    const visible = flatDistance(foe, state.me) < (inFront ? 9 : 4.5);
    return visible && (foe.mode === 'chase' || foe.mode === 'warn');
  });
}

function nextGoal(state: SceneState): Spot | undefined {
  if (state.open) return { ...state.layout.gate, y: 2 };
  if (state.config.kind === 'hunt') {
    return easiest(
      state,
      state.foes.filter((foe) => !foe.gone),
    );
  }
  return easiest(
    state,
    state.food.filter((food) => food.wait <= 0),
  );
}

function think(state: SceneState, style: Style, rnd: Rnd): Want | null {
  const noise = (rnd() - 0.5) * 0.5;
  const hunter = style === 'run' ? visibleHunter(state) : undefined;
  if (hunter) {
    const angle = angleTo(state, hunter);
    if (Math.abs(angle) > 2.4) return { turn: 0, rise: 0 };
    return { turn: angle > 0 ? 1 : -1, rise: 0 };
  }
  const goal = nextGoal(state);
  if (!goal) return null;
  const angle = angleTo(state, goal);
  const far = flatDistance(goal, state.me);
  if (Math.abs(angle) > 1 && far < 2.4) return { turn: 0, rise: 0 };
  const rise = ((goal.y - state.me.y) / Math.max(1, far)) * 2 + noise;
  return { turn: clamp(-angle * 1.4 + noise, -1, 1), rise: clamp(rise, -1, 1) };
}

/** pace はステージの速さ。秒は、実際にかかる時間で数える */
function play(config: SceneConfig, pace: number, style: Style, rnd: Rnd): Result {
  const layout = makeLayout(config.place, rnd);
  const result: Result = { arrived: false, seconds: 0, bites: 0, tries: 1 };
  let state = newScene(config, layout, rnd);
  // 本番と同じく、初めは芝居の終わりから。やり直しでは芝居が無いので、置き直さない
  settleIntro(state);
  let want: Want | null = null;
  let untilThink = 0;
  while (result.seconds < LIMIT_SECONDS) {
    untilThink -= DT;
    if (untilThink <= 0) {
      untilThink = THINK_SECONDS;
      want = think(state, style, rnd);
    }
    result.seconds += DT;
    const events = tick(state, want, DT * pace, rnd);
    result.bites += events.filter((event) => event === 'bite').length;
    if (state.over === 'next') return { ...result, arrived: true };
    if (state.over === 'lose') {
      result.tries++;
      state = newScene(config, layout, rnd);
    }
  }
  return result;
}

function middle(values: number[]): number {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
}

const STYLE_NAMES: Record<Style, string> = { run: '逃げる', ignore: '無視' };

function printTable({ scenes, pace }: StageConfig): void {
  console.log(
    '| 場面 | 遊び方 | 着いた | 秒（中央） | 秒（最長） | かまれた（中央） | かまれた（最大） | やり直した回 |',
  );
  console.log('|---|---|---|---|---|---|---|---|');
  scenes.forEach((config, index) => {
    if (SCENE !== undefined && SCENE !== index + 1) return;
    for (const style of ['run', 'ignore'] as const) {
      const rnd = seeded(SEED ?? index + 1);
      const results = Array.from({ length: PLAYS }, () => play(config, pace, style, rnd));
      const seconds = results.map((r) => r.seconds);
      const bites = results.map((r) => r.bites);
      const cells = [
        index + 1,
        STYLE_NAMES[style],
        `${results.filter((r) => r.arrived).length}/${PLAYS}`,
        Math.round(middle(seconds)),
        Math.round(Math.max(...seconds)),
        middle(bites),
        Math.max(...bites),
        results.filter((r) => r.tries > 1).length,
      ];
      console.log(`| ${cells.join(' | ')} |`);
    }
  });
}

const wanted = ARGS.find((arg) => arg in STAGES) as StageId | undefined;
if (wanted) printTable(STAGES[wanted]);
else {
  printTable(STAGES.koi);
  for (const stage of [STAGES.tuna, STAGES.shark]) {
    console.log(`\n${stage.name}\n`);
    printTable(stage);
  }
}
