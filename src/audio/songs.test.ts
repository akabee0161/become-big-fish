import { describe, expect, it } from 'vitest';
import { FALLS_TIMES } from '../finales/koi-falls';
import { AWAKE_TIMES, ROAR_AT } from '../finales/megalodon';
import { JUMP_TIMES } from '../finales/tuna-jump';
import { SE_VOICES } from '../mml-fm-audio/packages/engine/src/voicePool.ts';
import { bundledVoices } from '../mml-fm-audio/packages/runtime/src/voices.ts';
import { parseMml, tickToSeconds } from '../mml-fm-audio/packages/sequencer/src/index.ts';
import { EFFECTS, SONGS } from './songs';

const BAR = 96 * 4;
/** 曲を頼んでから鳴り始めるまでの秒数（部品の決まり） */
const START_DELAY = 0.05;
/** jump の山になる小節。始めを 0 と数える */
const JUMP_PEAK_BAR = 3;
const AWAKE_PEAK_BAR = 2;
const all = Object.entries({ ...SONGS, ...EFFECTS });
const songs = Object.entries(SONGS).map(([id, mml]) => ({ id, song: parseMml(mml) }));

describe('曲と効果音', () => {
  it.each(all)('%s の MML に、解析のエラーがない', (_id, mml) => {
    expect(parseMml(mml).errors).toEqual([]);
  });
  it.each(all)('%s は、入っていない音色の番号を使わない（使うと無音になる）', (_id, mml) => {
    const registered = new Set(bundledVoices().map(({ program }) => program));
    const events = parseMml(mml).tracks.flatMap((track) => track.events);
    const used = new Set(events.flatMap((event) => (event.type === 'note' ? event.program : [])));
    expect([...used].filter((program) => !registered.has(program))).toEqual([]);
  });
  it('ループするのは title・swim・chase・sea・deep', () => {
    const looping = songs.filter(({ song }) => song.loopStart !== null).map(({ id }) => id);
    expect(looping).toEqual(['title', 'swim', 'chase', 'sea', 'deep']);
  });
  it.each(songs)('$id は、小節の途中で終わるパートがない', ({ song }) => {
    for (const { name, length } of song.tracks) {
      expect(length % BAR, `${name} の長さ`).toBe(0);
      expect(length, `${name} の長さ`).toBe(song.length);
    }
  });
  it('swim は 16 小節以上ある', () => {
    expect(parseMml(SONGS.swim).length).toBeGreaterThanOrEqual(16 * BAR);
  });
  it('sea は 16 小節以上あり、swim よりテンポが速い', () => {
    const [sea, swim] = [parseMml(SONGS.sea), parseMml(SONGS.swim)];
    expect(sea.length).toBeGreaterThanOrEqual(16 * BAR);
    expect(sea.tempos[0]?.bpm).toBeGreaterThan(swim.tempos[0]?.bpm ?? 0);
  });
  it('jump の山になる小節の頭が、金色に変わる時刻と合う', () => {
    const { tempos } = parseMml(SONGS.jump);
    const seconds = START_DELAY + tickToSeconds(tempos, JUMP_PEAK_BAR * BAR);
    expect(Math.abs(seconds - JUMP_TIMES.flash)).toBeLessThan(0.05);
  });
  it('jump の長さは 12〜14 秒', () => {
    const { tempos, length } = parseMml(SONGS.jump);
    const seconds = tickToSeconds(tempos, length);
    expect(seconds).toBeGreaterThanOrEqual(12);
    expect(seconds).toBeLessThanOrEqual(14);
  });
  it('deep は 16 小節以上あり、swim よりテンポが遅い', () => {
    const [deep, swim] = [parseMml(SONGS.deep), parseMml(SONGS.swim)];
    expect(deep.length).toBeGreaterThanOrEqual(16 * BAR);
    expect(deep.tempos[0]?.bpm).toBeLessThan(swim.tempos[0]?.bpm ?? 0);
  });
  it('awake の山になる小節の頭が、メガロドンに変わる時刻と合う', () => {
    const { tempos } = parseMml(SONGS.awake);
    const seconds = START_DELAY + tickToSeconds(tempos, AWAKE_PEAK_BAR * BAR);
    expect(Math.abs(seconds - AWAKE_TIMES.flash)).toBeLessThan(0.05);
  });
  it('awake の長さは 13〜15 秒', () => {
    const { tempos, length } = parseMml(SONGS.awake);
    const seconds = tickToSeconds(tempos, length);
    expect(seconds).toBeGreaterThanOrEqual(13);
    expect(seconds).toBeLessThanOrEqual(15);
  });
  it('roar は 2 秒以内', () => {
    const { tempos, length } = parseMml(EFFECTS.roar);
    expect(length).toBeGreaterThan(0);
    expect(tickToSeconds(tempos, length)).toBeLessThanOrEqual(2);
  });
  it('roar を足しても、鳴っている dragon の和音と合わせて、同時に鳴らせる音の数に収まる', () => {
    const [dragon, roar] = [parseMml(EFFECTS.dragon), parseMml(EFFECTS.roar)];
    // 太鼓は 1 打ごとに 1 音を使い、前の音を次々に止めてしまう
    expect(roar.tracks.map(({ name }) => name).filter((name) => name.startsWith('R'))).toEqual([]);
    const since = ROAR_AT - AWAKE_TIMES.flash;
    const held = dragon.tracks
      .filter(({ name }) => !name.startsWith('R'))
      .flatMap(({ events }) => events)
      .filter((event) => event.type === 'note')
      .filter(({ tick, gate }) => tickToSeconds(dragon.tempos, tick + gate) > since);
    expect(held.length).toBeGreaterThanOrEqual(2);
    expect(held.length + roar.tracks.length).toBeLessThanOrEqual(SE_VOICES);
  });
  it.each(['bump', 'splash'] as const)('%s は 1 秒以内', (id) => {
    const { tempos, length } = parseMml(EFFECTS[id]);
    expect(tickToSeconds(tempos, length)).toBeLessThanOrEqual(1);
  });
  it('finale の 5 小節目の頭が、竜に変わる時刻と合う', () => {
    const [tempo, ...others] = parseMml(SONGS.finale).tempos;
    expect(others).toEqual([]);
    const seconds = START_DELAY + (16 * 60) / (tempo?.bpm ?? 0);
    expect(Math.abs(seconds - FALLS_TIMES.flash)).toBeLessThan(0.05);
  });
});
