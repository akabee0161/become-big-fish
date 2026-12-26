import type * as THREE from 'three';
import type { EffectId, SongId } from './audio/songs';
import { createSound, initAudio } from './audio/sound';
import { stepSeconds } from './clock';
import type { Finale } from './finales/finale';
import { createKoiFalls } from './finales/koi-falls';
import { createAwake } from './finales/megalodon';
import { createTunaJump } from './finales/tuna-jump';
import { type Flow, type FlowEvent, START, type Screen, advance } from './flow';
import { createFpsLog } from './fps';
import { createInput } from './input';
import { makeLayout } from './places/layout';
import { type Warmable, createPreparer } from './prepare';
import { RESCUE_SECONDS, SCARE_SECONDS, canSkip, settleIntro } from './rules/intro';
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
/** 次の画面の用意は、画面に入って落ち着いてから、このコマ数に 1 回だけ進める */
const PREPARE_AFTER = 1;
const PREPARE_EVERY = 3;
/** 用意を待つ最長。過ぎたら、残りは使うときにまとめて作る。題は、待つ間もボタンが出ている */
const LOBBY_WAIT_SECONDS = 10;
const PICK_WAIT_SECONDS = 3;
const FINALES = { falls: createKoiFalls, jump: createTunaJump, awake: createAwake } as const;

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

/** 前もって用意できる、まだ始めていない場面 */
interface ReadyScene extends Warmable {
  state: SceneState;
  view: SceneView;
}

/** 確認用の表示と操作を出すか。?debug か #debug で開く */
const debug = new URLSearchParams(location.search).has('debug') || location.hash === '#debug';
const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('#app がない');
const canvas = document.createElement('canvas');
canvas.setAttribute('aria-label', 'さかなが およぐ みずの なか');
canvas.className = 'waiting';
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
  /** 選んだ魚と、待った秒数。場面 1 の用意が済むまで、選ぶ画面のまま待つ */
  let picked: { stage: StageId; waited: number } | undefined;
  /** 題と選ぶ画面の絵を見せずに待った秒数 */
  let lobbyWaited = 0;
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

  function closeLobby(): void {
    lobby?.dispose();
    lobby = undefined;
  }

  function makeScene(id: StageId, no: Flow['scene'], layout?: SceneState['layout']): ReadyScene {
    const config = STAGES[id].scenes[no];
    const state = newScene(config, layout ?? makeLayout(config.place, rnd), rnd);
    const view = stopwatch.time('shape', () => createSceneView(renderer, STAGES[id], state, rnd));
    return { state, view, warm: view.warm, touch: view.touch };
  }

  const makeFinale = (id: StageId) =>
    stopwatch.time('shape', () => FINALES[STAGES[id].finale](renderer, seeded(FINALE_SEED)));

  const scenes = createPreparer<ReadyScene>(({ view }) => view.dispose());
  const finales = createPreparer<Finale>((ready) => ready.dispose());
  /** 題と選ぶ画面は使っている最中なので、片付けない。後から出るマグロとサメのシェーダーだけを用意する */
  const lobbies = createPreparer<LobbyView>(() => {});
  const preparers = [lobbies, scenes, finales];

  /** 今の画面の間に用意しておく物を頼む。要らなくなった物は片付く */
  function prepareNext(): void {
    const { scene, stage: id } = flow;
    const now = lobby;
    // 描画が戻った後は、同じ景色のまま頼み直すので、始めからやり直させる
    const again = (view: LobbyView) => {
      view.restart();
      return view;
    };
    lobbies.want(now ? [{ key: 'lobby', make: () => again(now) }] : []);
    const sceneJob = (of: StageId, no: Flow['scene']) => ({
      key: `${of} ${no}`,
      make: () => makeScene(of, no),
    });
    if (picked) scenes.want([sceneJob(picked.stage, 0)]);
    else if (now) scenes.want([sceneJob('koi', 0), sceneJob('tuna', 0), sceneJob('shark', 0)]);
    else if (playing && scene !== 2) scenes.want([sceneJob(id, scene === 0 ? 1 : 2)]);
    else scenes.want([]);
    const isLast = playing && scene === 2;
    finales.want(isLast ? [{ key: id, make: () => makeFinale(id) }] : []);
  }
  /** 用意の仕事を 1 つだけ進める。することがなければ false */
  function stepPrepare(): boolean {
    const isBusy = stopwatch.time('shader', () => preparers.some((preparer) => preparer.step()));
    if (isBusy) stalls.prepared(labelOf(flow));
    return isBusy;
  }

  /** 題と選ぶ画面の絵の用意が、まだ済んでいないか */
  const isWaiting = () =>
    lobby !== undefined && !lobbies.isDone('lobby') && lobbyWaited < LOBBY_WAIT_SECONDS;

  function pick(stage: StageId): void {
    if (picked) return;
    picked = { stage, waited: 0 };
    prepareNext();
    wait(0);
  }

  /** 用意を待つ。遊びの 1 コマの長さには上限があり、遅い端末ほど待ちすぎるので、本当の秒数を渡す */
  function wait(seconds: number): void {
    if (isWaiting()) lobbyWaited += seconds;
    if (!picked) return;
    picked.waited += seconds;
    const { stage, waited } = picked;
    if (scenes.isDone(`${stage} 0`) || waited >= PICK_WAIT_SECONDS) {
      dispatch({ type: 'pick', stage });
    }
  }

  /** 場面を始める。用意した物があれば使う。やり直しでは、石や隠れ場所の位置を変えない */
  function openScene(layout?: SceneState['layout']): Playing {
    const { stage: id, scene: no } = flow;
    const ready = layout ? undefined : scenes.take(`${id} ${no}`);
    const { state, view } = ready ?? makeScene(id, no, layout);
    view.resize();
    const hud = createHud(state, () => dispatch({ type: 'pause' }), soundButton);
    const next = { state, view, hud };
    isFresh = true;
    closeScene();
    closeLobby();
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
    const next = finales.take(flow.stage) ?? makeFinale(flow.stage);
    next.resize();
    // 途中で姿が変わる瞬間に止まらないよう、後から出る物のシェーダーも先に作る
    stopwatch.time('shader', next.compile);
    isFresh = true;
    closeScene();
    closeLobby();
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
    picked = undefined;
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
        showPanel(createSelect(loadBest(storage), pick));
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
    prepareNext();
  }

  function enterPlay(before: Flow): void {
    showPanel();
    playing?.hud.root.classList.remove('quiet', 'watching');
    if (before.screen === 'pause') return;
    if (before.screen === 'intro' && playing) {
      settleIntro(playing.state);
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
    canvas.classList.remove('waiting');
    if (isFresh) stopwatch.time('shader', now.render);
    else now.render();
    isFresh = false;
  }

  let lastMs = performance.now();
  let frames = 0;
  /** 端末に 3D の描画を取り上げられている間は、遊びも止める */
  let lost = false;
  const fps = createFpsLog();
  const fpsPanel = createFpsPanel();
  if (debug) app.append(fpsPanel.root);
  const frame = (nowMs: number) => {
    // nowMs は実際に動き始めた時刻より早いことがあり、作った時間と 1 コマずれる
    stalls.frame(performance.now(), stopwatch.take());
    const dt = stepSeconds(nowMs, lastMs);
    const passed = Math.max(0, nowMs - lastMs) / 1000;
    lastMs = nowMs;
    step(dt, input.read());
    wait(passed);
    // 試しに描いた絵は、すぐ後の本番の絵で上書きされる。待たせている間は、毎コマ進める
    if (isWaiting() || picked) stepPrepare();
    else if (onScreen > PREPARE_AFTER && ++frames % PREPARE_EVERY === 0) stepPrepare();
    if (isWaiting()) canvas.classList.add('waiting');
    else {
      render();
      // 絵が出る前に先へ進むと、始めに見える絵は題とは限らない
      stalls.shown(`始めの絵（${labelOf(flow)}）が出るまで`, performance.now());
    }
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
      // シェーダーも消えたので、用意をやり直す
      for (const preparer of preparers) preparer.forget();
      lobbyWaited = 0;
      prepareNext();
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
    /** 用意を待たずに描く。撮る絵に、ゆっくり現れる途中が写らないようにする */
    const play = (seconds: number, want: Want | null = null) => {
      canvas.style.transition = 'none';
      for (let i = 0; i < Math.round(seconds * 60); i++) step(1 / 60, want);
      wait(seconds);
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
      prepare: stepPrepare,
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
