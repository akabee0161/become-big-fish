import type * as THREE from 'three';
import type { EffectId, SongId } from './audio/songs';
import { createSound, initAudio } from './audio/sound';
import { stepSeconds } from './clock';
import type { Finale } from './finales/finale';
import { createKoiFalls } from './finales/koi-falls';
import { createTunaJump } from './finales/tuna-jump';
import { type Flow, type FlowEvent, START, type Screen, advance } from './flow';
import { createFpsLog } from './fps';
import { createInput } from './input';
import { makeLayout } from './places/layout';
import {
  RESCUE_SECONDS,
  SCARE_SECONDS,
  canSkip,
  rescueAt,
  scareAt,
  settleFoe,
} from './rules/intro';
import { seeded } from './rules/rnd';
import { newScene, tick } from './rules/scene';
import type { FishId, GameEvent, SceneState, StageId, Want } from './rules/types';
import { loadBest, saveBest } from './save';
import { STAGES } from './stages';
import { createStallLog, stopwatch } from './stopwatch';
import './style.css';
import { createEnd } from './ui/end';
import { type FinalePanel, createFinalePanel } from './ui/finale';
import { createFpsPanel, debugRows } from './ui/fps-panel';
import { type Hud, createHud } from './ui/hud';
import { createPause } from './ui/pause';
import { createRetry } from './ui/retry';
import { createSelect } from './ui/select';
import { createSoundButton } from './ui/sound-button';
import { createTitle } from './ui/title';
import { drawFishAlone } from './view/fish-stand';
import { type LobbyView, createLobbyView } from './view/lobby-view';
import { createRenderer, watchContext } from './view/renderer';
import { type SceneView, createSceneView } from './view/scene-view';

/** 指の絵を見せる長さ */
const FINGER_SECONDS = 8;
/** 最後の場面の、岩や雲の並びを決める種 */
const FINALE_SEED = 10;
const FINALES = { falls: createKoiFalls, jump: createTunaJump } as const;

/** 出来事ごとの効果音。eatfoe はステージの表で決まる */
const EFFECT_OF: Partial<Record<GameEvent, EffectId>> = {
  eat: 'eat',
  seen: 'seen',
  lost: 'lost',
  bite: 'bite',
  open: 'open',
};

/** 画面に合う曲。undefined なら、今の曲のまま */
function songFor({ screen, scene, stage }: Flow): SongId | undefined {
  if (screen === 'title' || screen === 'select') return 'title';
  const { songs } = STAGES[stage];
  if (screen === 'intro' || screen === 'play') return scene === 1 ? songs.chase : songs.swim;
  return screen === 'finale' ? songs.finale : undefined;
}

/** 確認用の表示での、画面の名前 */
const SCREEN_NAMES: Record<Screen, string> = {
  title: '題',
  select: '選ぶ',
  intro: '芝居',
  play: '泳ぐ',
  pause: 'とめる',
  retry: 'やられた',
  finale: '最後',
  end: '終わり',
};
function labelOf({ screen, scene, stage }: Flow): string {
  const name = SCREEN_NAMES[screen];
  if (screen === 'title' || screen === 'select') return name;
  if (screen === 'finale' || screen === 'end') return `${STAGES[stage].name} ${name}`;
  return `${STAGES[stage].name} ${scene + 1} ${name}`;
}

/** 遊んでいる場面 1 つ分 */
interface Playing {
  state: SceneState;
  view: SceneView;
  hud: Hud;
}

/** 確認用の表示と操作を出すか。?debug か #debug で開く */
const debug = new URLSearchParams(location.search).has('debug') || location.hash === '#debug';
const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('#app がない');
const canvas = document.createElement('canvas');
canvas.setAttribute('aria-label', 'さかなが およぐ みずの なか');
app.append(canvas);
const renderer = createRenderer(canvas);
if (renderer) start(app, renderer);
else app.innerHTML = '<p class="message">このブラウザでは あそべません</p>';

function start(app: HTMLElement, renderer: THREE.WebGLRenderer): void {
  const input = createInput(canvas);
  let meter: AnalyserNode | undefined;
  const sound = createSound(async () => {
    const audio = await initAudio();
    if (debug) {
      meter = audio.context.createAnalyser();
      audio.output.connect(meter);
    }
    return audio;
  });
  const soundButton = createSoundButton(sound.setMuted);
  const rnd = Math.random;
  const storage = () => window.localStorage;
  let flow = START;
  const stage = () => STAGES[flow.stage];
  let lobby: LobbyView | undefined;
  let playing: Playing | undefined;
  /** 最後の場面。終わりの画面の後ろでも動き続ける */
  let finale: Finale | undefined;
  let finalePanel: FinalePanel | undefined;
  const view = () => finale ?? playing?.view ?? lobby;
  /** 今の画面に入ってからの秒数 */
  let onScreen = 0;
  /** 新しく作った景色を、まだ 1 回も描いていない。1 回目に、残りのシェーダーが作られる */
  let isFresh = false;
  const stalls = createStallLog();
  let panel: HTMLElement | undefined;

  function dispatch(event: FlowEvent): void {
    const before = flow;
    flow = advance(flow, event);
    if (flow.screen !== before.screen || flow.scene !== before.scene) enter(before);
  }
  const tap = () => dispatch({ type: 'tap' });

  function showPanel(next?: HTMLElement): void {
    panel?.remove();
    panel = next;
    if (next) next.append(soundButton);
    else playing?.hud.corner.prepend(soundButton);
    if (!next) return;
    app.append(next);
    next.querySelector('button')?.focus({ preventScroll: true });
  }

  function closeScene(): void {
    playing?.view.dispose();
    playing?.hud.root.remove();
    playing = undefined;
  }

  /**
   * 場面を始めから作る。やり直しでは、石や隠れ場所の位置を変えない。
   * 新しい方を 1 回描いてから古い方を片付け、同じシェーダーを使い回す
   */
  function openScene(layout?: SceneState['layout']): Playing {
    const config = stage().scenes[flow.scene];
    const state = newScene(config, layout ?? makeLayout(config.place, rnd), rnd);
    const next = {
      state,
      view: stopwatch.time('shape', () => createSceneView(renderer, stage(), state, rnd)),
      hud: createHud(state, () => dispatch({ type: 'pause' }), soundButton),
    };
    stopwatch.time('shader', next.view.render);
    closeScene();
    lobby?.dispose();
    lobby = undefined;
    playing = next;
    app.append(next.hud.root);
    return next;
  }

  /** 芝居の始めの形にしておき、いつもの視点が 1 コマ映らないようにする */
  function startIntro(): void {
    const { state, view, hud } = openScene();
    hud.root.classList.add('watching');
    view.updateIntro(state, 0, 0);
  }

  function skipIntro(): void {
    if (flow.screen !== 'intro' || !playing) return;
    if (canSkip(playing.state.config.kind === 'hide' ? 'hide' : 'hunt', onScreen)) tap();
  }

  function openFinale(): Finale {
    const make = FINALES[stage().finale];
    const next = stopwatch.time('shape', () => make(renderer, seeded(FINALE_SEED)));
    isFresh = true;
    closeScene();
    lobby?.dispose();
    lobby = undefined;
    finale = next;
    return next;
  }

  function closeFinale(): void {
    finale?.dispose();
    finale = undefined;
    finalePanel = undefined;
  }

  function openLobby(mode: 'title' | 'select'): void {
    closeScene();
    closeFinale();
    if (!lobby) {
      lobby = stopwatch.time('shape', () => createLobbyView(renderer));
      isFresh = true;
    }
    lobby.setMode(mode);
  }

  function enter(before: Flow): void {
    onScreen = 0;
    stalls.enter(labelOf(flow), performance.now());
    // 芝居を飛ばした指は、そのまま泳ぐのに使える。前の場面の指は、芝居に入るときに忘れている
    if (before.screen !== 'intro') input.reset();
    switch (flow.screen) {
      case 'title':
        openLobby('title');
        showPanel(createTitle(tap));
        break;
      case 'select':
        openLobby('select');
        showPanel(createSelect(loadBest(storage), (stage) => dispatch({ type: 'pick', stage })));
        break;
      case 'intro':
        startIntro();
        showPanel();
        break;
      case 'play':
        enterPlay(before);
        break;
      case 'pause':
        playing?.hud.root.classList.add('quiet');
        showPanel(createPause(tap, () => dispatch({ type: 'quit' })));
        break;
      case 'retry':
        playing?.hud.root.classList.add('quiet');
        showPanel(createRetry(tap, () => dispatch({ type: 'quit' })));
        break;
      case 'finale':
        openFinale();
        finalePanel = createFinalePanel(() => {
          sound.song('title');
          dispatch({ type: 'finaleEnd' });
        });
        showPanel(finalePanel.root);
        break;
      case 'end':
        enterEnd();
        break;
    }
    const song = songFor(flow);
    if (song) sound.song(song);
  }

  function enterPlay(before: Flow): void {
    showPanel();
    playing?.hud.root.classList.remove('quiet', 'watching');
    if (before.screen === 'pause') return;
    if (before.screen === 'intro' && playing) {
      settleActor(playing.state);
      return;
    }
    const { hud } = openScene(before.screen === 'retry' ? playing?.state.layout : undefined);
    if (flow.scene !== 0 || before.screen === 'retry') return;
    hud.showFinger();
    input.onFirstMove(() => hud.hideFinger());
  }

  function enterEnd(): void {
    finalePanel = undefined;
    (finale ?? openFinale()).skip();
    const old = loadBest(storage)[flow.stage];
    saveBest(storage, flow.stage, flow.seconds);
    showPanel(createEnd(flow.seconds, old === undefined || flow.seconds < old, tap));
  }

  /** 芝居に出ていた赤い魚に、そのまま続きを泳がせる */
  function settleActor(state: SceneState): void {
    const [hide] = state.hides;
    if (state.config.kind === 'hide' && hide) {
      settleFoe(state, rescueAt(RESCUE_SECONDS, hide).hunter);
    } else settleFoe(state, scareAt(SCARE_SECONDS, state.me).foe);
  }

  function stepPlay({ state, view, hud }: Playing, dt: number, want: Want | null): void {
    const { pace, foeSound } = stage();
    dispatch({ type: 'tick', dt });
    const events = tick(state, want, dt * pace, rnd);
    view.update(state, events, dt);
    hud.react(events);
    for (const event of events) {
      const effect = event === 'eatfoe' ? foeSound : EFFECT_OF[event];
      if (effect) sound.effect(effect);
    }
    if (state.time > FINGER_SECONDS * pace) hud.hideFinger();
    hud.update(state, view, input.touch());
    if (state.over) dispatch({ type: state.over });
  }

  function stepIntro({ state, view, hud }: Playing, dt: number): void {
    view.updateIntro(state, onScreen, dt);
    hud.update(state, view, null);
    const length = state.config.kind === 'hide' ? RESCUE_SECONDS : SCARE_SECONDS;
    if (onScreen >= length) dispatch({ type: 'introEnd' });
  }

  function step(dt: number, want: Want | null): void {
    onScreen += dt;
    lobby?.update(dt);
    if (finale) {
      const { flash, ended } = finale.update(dt);
      finalePanel?.setFlash(flash);
      if (flow.screen === 'finale') {
        for (const { at, effect } of finale.cues) {
          if (at > onScreen - dt && at <= onScreen) sound.effect(effect);
        }
      }
      if (ended) dispatch({ type: 'finaleEnd' });
      return;
    }
    if (!playing || flow.screen === 'pause') return;
    if (flow.screen === 'play') stepPlay(playing, dt, want);
    else if (flow.screen === 'intro') stepIntro(playing, dt);
    else playing.view.update(playing.state, [], dt);
  }

  function render(): void {
    const now = view();
    if (!now) return;
    if (isFresh) stopwatch.time('shader', now.render);
    else now.render();
    isFresh = false;
  }

  let lastMs = performance.now();
  /** 端末に 3D の描画を取り上げられている間は、遊びも止める */
  let lost = false;
  const fps = createFpsLog();
  const fpsPanel = createFpsPanel();
  if (debug) app.append(fpsPanel.root);
  const frame = (nowMs: number) => {
    // nowMs は実際に動き始めた時刻より早いことがあり、作った時間と 1 コマずれる
    stalls.frame(performance.now(), stopwatch.take());
    const dt = stepSeconds(nowMs, lastMs);
    lastMs = nowMs;
    step(dt, input.read());
    render();
    if (!debug) return;
    const label = labelOf(flow);
    fps.add(label, nowMs);
    // 遊びのじゃまにならないよう、全部の行は終わりの画面だけに出す
    const rows = debugRows(stalls.rows(), fps.rows());
    fpsPanel.show(rows, flow.screen === 'end' ? undefined : label);
  };
  const run = () => {
    lastMs = performance.now();
    renderer.setAnimationLoop(frame);
  };
  const pause = () => {
    input.reset();
    fps.pause();
    stalls.pause();
    renderer.setAnimationLoop(null);
  };
  /** 画面が見えていて描けるときだけ、遊びと音を動かす */
  const follow = () => {
    const held = lost || document.hidden;
    sound.setHeld(held);
    if (held) pause();
    else run();
  };
  watchContext(
    renderer,
    () => {
      lost = true;
      follow();
    },
    () => {
      lost = false;
      follow();
    },
  );
  document.addEventListener('visibilitychange', follow);
  window.addEventListener('resize', () => view()?.resize());
  canvas.addEventListener('pointerdown', () => {
    skipIntro();
  });
  window.addEventListener('keydown', ({ key }) => {
    if (key === 'Enter' || key === ' ') skipIntro();
  });
  // 指を離したときとキーを押したときだけが、音を出してよい操作とみなされる
  for (const type of ['pointerup', 'keydown']) {
    window.addEventListener(type, () => void sound.resume(), { capture: true });
  }
  enter(START);
  follow();

  if (debug) {
    const jump = (
      screen: Flow['screen'],
      scene: Flow['scene'] = 0,
      seconds = 0,
      stage: StageId = 'koi',
    ) => {
      closeFinale();
      flow = { screen, stage, scene, seconds };
      enter({ screen: 'select', stage, scene: 0, seconds: 0 });
    };
    const play = (seconds: number, want: Want | null = null) => {
      for (let i = 0; i < Math.round(seconds * 60); i++) step(1 / 60, want);
      render();
    };
    /** 今鳴っている音の、いちばん大きい振れ */
    const loudness = () => {
      if (!meter) return 0;
      const wave = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(wave);
      return Math.max(...wave.map(Math.abs));
    };
    const game = {
      loudness,
      stalls: () => [...debugRows(stalls.rows(), fps.rows())],
      advance: play,
      jump,
      showFish: (id: FishId, turn = 1.57, tilt = 0.16, beat = 0.6) =>
        drawFishAlone(renderer, id, turn, tilt, beat),
      pause,
      state: () => playing?.state,
      flow: () => flow,
      get info() {
        return renderer.info;
      },
      gl: renderer.getContext(),
    };
    Object.assign(window, { game });
  }
}
