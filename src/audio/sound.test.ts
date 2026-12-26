import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FmAudio } from '../mml-fm-audio/packages/runtime/src/index.ts';
import { EFFECTS, SONGS } from './songs';
import { type Sound, createSound } from './sound';

/** 音源の代わり。鳴らした MML と音量だけを覚える */
function fakeAudio() {
  const log = {
    songs: [] as string[],
    effects: [] as string[],
    master: 1,
    resumed: 0,
    stopped: 0,
    suspended: 0,
  };
  const audio = {
    load: (mml: string) => mml,
    playBgm: (mml: string) => log.songs.push(mml),
    playSe: (mml: string) => log.effects.push(mml),
    stopBgm: () => {
      log.stopped++;
    },
    setVolume: ({ master = log.master }) => {
      log.master = master;
    },
    resume: async () => {
      log.resumed++;
    },
    on: () => () => {},
    context: {
      suspend: async () => {
        log.suspended++;
      },
    },
  };
  return { log, audio: audio as unknown as FmAudio };
}

describe('音', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => vi.unstubAllGlobals());

  it('init が失敗しても、resume・song・effect・setMuted は投げない', async () => {
    const sound = createSound(() => Promise.reject(new Error('使えない')));
    const useAll = async (target: Sound) => {
      target.song('swim');
      target.effect('eat');
      target.setMuted(true);
      await target.resume();
      target.song('chase');
      target.effect('bite');
      target.setMuted(false);
      target.song(null);
    };
    await expect(useAll(sound)).resolves.toBeUndefined();
  });

  it('準備が終わる前に頼まれた曲は、準備の後に鳴る。最後に頼まれた曲だけ', async () => {
    const { log, audio } = fakeAudio();
    const sound = createSound(async () => audio);
    sound.song('title');
    sound.song('swim');
    expect(log.songs).toEqual([]);
    await sound.resume();
    expect(log.songs).toEqual([SONGS.swim]);
  });

  it('同じ曲を続けて頼んでも、始めから鳴らし直さない', async () => {
    const { log, audio } = fakeAudio();
    const sound = createSound(async () => audio);
    await sound.resume();
    sound.song('swim');
    sound.song('swim');
    sound.song('chase');
    expect(log.songs).toEqual([SONGS.swim, SONGS.chase]);
  });

  it('何度 resume しても、準備は 1 回だけ。止まっていた音は続きから鳴る', async () => {
    const { log, audio } = fakeAudio();
    const init = vi.fn(async () => audio);
    const sound = createSound(init);
    sound.song('title');
    await Promise.all([sound.resume(), sound.resume()]);
    await sound.resume();
    expect(init).toHaveBeenCalledTimes(1);
    expect(log.songs).toEqual([SONGS.title]);
    expect(log.resumed).toBeGreaterThan(1);
  });

  it('準備の途中で遊びが止まったら、止まっている間は鳴らさず、戻ると鳴る', async () => {
    const { log, audio } = fakeAudio();
    const sound = createSound(async () => audio);
    sound.song('title');
    const ready = sound.resume();
    sound.setHeld(true);
    await ready;
    expect(log.suspended).toBe(1);
    await sound.resume();
    expect(log.resumed).toBe(0);
    sound.setHeld(false);
    expect(log.resumed).toBe(1);
  });

  it('遊びが止まると音も止まり、戻ると続く', async () => {
    const { log, audio } = fakeAudio();
    const sound = createSound(async () => audio);
    await sound.resume();
    const before = log.resumed;
    sound.setHeld(true);
    expect(log.suspended).toBe(1);
    sound.setHeld(false);
    expect(log.resumed).toBe(before + 1);
  });

  it('画面が表に戻ったとき、音源が先に動き出しても、止まっている間は止め直す', async () => {
    const page = new EventTarget();
    vi.stubGlobal('document', page);
    const { log, audio } = fakeAudio();
    const sound = createSound(async () => audio);
    await sound.resume();
    sound.setHeld(true);
    const before = log.suspended;
    page.dispatchEvent(new Event('visibilitychange'));
    expect(log.suspended).toBe(before + 1);
  });

  it('消音の間に effect を呼んでも鳴らず、解除すると今の曲が聞こえる', async () => {
    const { log, audio } = fakeAudio();
    const sound = createSound(async () => audio);
    sound.setMuted(true);
    await sound.resume();
    sound.song('chase');
    sound.effect('eat');
    expect(log.effects).toEqual([]);
    expect(log.master).toBe(0);
    sound.setMuted(false);
    sound.effect('open');
    expect(log.effects).toEqual([EFFECTS.open]);
    expect(log.songs).toEqual([SONGS.chase]);
    expect(log.master).toBe(1);
  });
});
