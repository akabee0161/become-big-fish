import { describe, expect, it } from 'vitest';
import { FALLS_TIMES } from '../finales/koi-falls';
import { parseMml } from '../mml-fm-audio/packages/sequencer/src/index.ts';
import { EFFECTS, SONGS } from './songs';

const BAR = 96 * 4;
/** 曲を頼んでから鳴り始めるまでの秒数（部品の決まり） */
const START_DELAY = 0.05;
const all = Object.entries({ ...SONGS, ...EFFECTS });
const songs = Object.entries(SONGS).map(([id, mml]) => ({ id, song: parseMml(mml) }));

describe('曲と効果音', () => {
  it.each(all)('%s の MML に、解析のエラーがない', (_id, mml) => {
    expect(parseMml(mml).errors).toEqual([]);
  });
  it('finale 以外の曲はループする', () => {
    const looping = songs.filter(({ song }) => song.loopStart !== null).map(({ id }) => id);
    expect(looping).toEqual(['title', 'swim', 'chase']);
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
  it('finale の 5 小節目の頭が、竜に変わる時刻と合う', () => {
    const [tempo, ...others] = parseMml(SONGS.finale).tempos;
    expect(others).toEqual([]);
    const seconds = START_DELAY + (16 * 60) / (tempo?.bpm ?? 0);
    expect(Math.abs(seconds - FALLS_TIMES.flash)).toBeLessThan(0.05);
  });
});
