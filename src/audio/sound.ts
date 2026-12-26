import { FmAudio } from '../mml-fm-audio/packages/runtime/src/index.ts';
import { EFFECTS, type EffectId, SONGS, type SongId } from './songs';

export interface Sound {
  /** 画面を押したときに呼ぶ。1 回目は音の準備をし、2 回目からは止まっていた音を動かす */
  resume(): Promise<void>;
  /** 流す曲を変える。null なら止める。今と同じ曲なら、そのまま続ける */
  song(id: SongId | null): void;
  effect(id: EffectId): void;
  setMuted(muted: boolean): void;
  /** 遊びが止まっている間（画面が裏・描画の中断）は、音も止める */
  setHeld(held: boolean): void;
}

const FADE_MS = 300;

/** 押した操作の中で AudioContext を動かし始める。後からでは、鳴らないブラウザがある */
export async function initAudio(): Promise<FmAudio> {
  const context = new AudioContext();
  context.resume().catch(() => {});
  try {
    return await FmAudio.init({ context });
  } catch (error) {
    await context.close().catch(() => {});
    throw error;
  }
}

/** 曲と効果音。準備に失敗したら、音なしのまま遊べるようにする */
export function createSound(init: () => Promise<FmAudio> = initAudio): Sound {
  let audio: FmAudio | undefined;
  let preparing: Promise<void> | undefined;
  let current: SongId | null = null;
  let muted = false;
  let held = false;
  const loaded = new Map<string, ReturnType<FmAudio['load']>>();

  function load(from: FmAudio, mml: string) {
    const song = loaded.get(mml) ?? from.load(mml);
    loaded.set(mml, song);
    return song;
  }

  const setVolume = () => audio?.setVolume({ master: muted ? 0 : 1 });

  /** 止まっているかどうかに、音源を合わせる */
  async function follow(): Promise<void> {
    if (!audio) return;
    try {
      if (held) await (audio.context as AudioContext).suspend();
      else await audio.resume();
    } catch (error) {
      console.warn('音を動かせません', error);
    }
  }

  async function prepare(): Promise<void> {
    try {
      const ready = await init();
      ready.on('warning', (message) => console.warn('音:', message));
      // 音源は、画面が表に戻ると自分で動き出す。描画が途切れたままなら、その後で止め直す
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => void follow());
      }
      audio = ready;
      setVolume();
      if (current) ready.playBgm(load(ready, SONGS[current]));
    } catch (error) {
      console.warn('音を使えません', error);
    }
  }

  return {
    async resume() {
      preparing ??= prepare();
      await preparing;
      await follow();
    },
    song(id) {
      if (id === current) return;
      current = id;
      if (!audio) return;
      if (id) audio.playBgm(load(audio, SONGS[id]));
      else audio.stopBgm({ fadeMs: FADE_MS });
    },
    effect(id) {
      if (audio && !muted) audio.playSe(load(audio, EFFECTS[id]));
    },
    setMuted(next) {
      muted = next;
      setVolume();
    },
    setHeld(next) {
      held = next;
      void follow();
    },
  };
}
