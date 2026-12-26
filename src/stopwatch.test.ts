import { describe, expect, it } from 'vitest';
import { createStallLog, createStopwatch } from './stopwatch';

/** 手で進める時計 */
function makeClock() {
  let ms = 0;
  return {
    now: () => ms,
    pass: (more: number) => {
      ms += more;
    },
  };
}

describe('作る時間の測定', () => {
  it('中で測った絵の時間は、形の時間に入らない', () => {
    const { now, pass } = makeClock();
    const watch = createStopwatch(now);
    const made = watch.time('shape', () => {
      pass(10);
      watch.time('picture', () => pass(30));
      pass(5);
      return '池';
    });
    expect(made).toBe('池');
    expect(watch.take()).toEqual({ shape: 15, picture: 30, shader: 0 });
    expect(watch.take()).toEqual({ shape: 0, picture: 0, shader: 0 });
  });

  it('仕事が例外を投げても、測り終える', () => {
    const { now, pass } = makeClock();
    const watch = createStopwatch(now);
    const fail = () => {
      pass(7);
      throw new Error('作れない');
    };
    expect(() => watch.time('shape', () => watch.time('picture', fail))).toThrow('作れない');
    watch.time('shader', () => pass(4));
    expect(watch.take()).toEqual({ shape: 0, picture: 7, shader: 4 });
  });
});

describe('止まった時間の記録', () => {
  const parts = (shape: number) => ({ shape, picture: 0, shader: 0 });

  it('画面が変わってから 1 秒間で、いちばん長いコマの間隔を残す', () => {
    const log = createStallLog();
    log.frame(0, parts(0));
    log.enter('コイ 1', 5);
    log.frame(400, parts(120));
    log.frame(420, parts(1));
    log.frame(1100, parts(2));
    log.frame(3000, parts(9)); // 1 秒を過ぎてからの遅れは、切り替わりのせいではない
    expect(log.rows()).toEqual([{ label: 'コイ 1', ms: 680, parts: parts(2) }]);
  });

  it('同じ切り替わりが 2 回あれば、長い方を残す', () => {
    const log = createStallLog();
    log.frame(0, parts(0));
    log.enter('コイ 1', 0);
    log.frame(300, parts(100));
    log.enter('コイ 2', 310);
    log.frame(350, parts(20));
    log.enter('コイ 1', 360);
    log.frame(400, parts(30));
    expect(log.rows().map(({ label, ms }) => [label, ms])).toEqual([
      ['コイ 1', 300],
      ['コイ 2', 50],
    ]);
  });

  it('裏に回っていた間は、止まっていたことにしない', () => {
    const log = createStallLog();
    log.frame(0, parts(0));
    log.enter('コイ 1', 0);
    log.frame(50, parts(10));
    log.pause();
    log.frame(9000, parts(0));
    log.frame(9500, parts(0));
    expect(log.rows()).toEqual([{ label: 'コイ 1', ms: 50, parts: parts(10) }]);
  });

  it('前もって用意したコマは切り替わりと分け、全部の中でいちばん長い 1 つを最後に出す', () => {
    const log = createStallLog();
    log.frame(0, parts(0));
    log.enter('コイ 1', 0);
    log.frame(50, parts(10));
    log.prepared('コイ 1');
    log.frame(350, parts(200)); // 用意で止まった
    log.frame(390, parts(0));
    log.prepared('コイ 2');
    log.frame(490, parts(5));
    log.enter('コイ 3', 500);
    log.frame(560, parts(1));
    expect(log.rows().map(({ label, ms }) => [label, ms])).toEqual([
      ['コイ 1', 50],
      ['コイ 3', 70],
      ['用意（コイ 1）', 300],
    ]);
  });

  it('始めの絵が出るまでの時間は、1 回目だけを覚え、最後に出す', () => {
    const log = createStallLog();
    log.shown('絵', 900);
    log.shown('絵', 950);
    log.frame(0, parts(0));
    log.enter('コイ 1', 0);
    log.frame(50, parts(10));
    expect(log.rows().map(({ label, ms }) => [label, ms])).toEqual([
      ['コイ 1', 50],
      ['絵', 900],
    ]);
  });
});
