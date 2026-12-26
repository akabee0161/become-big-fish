import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createPreparer } from './prepare';

/** 仕事の順番を log に残す、にせの場面 */
function fake(name: string, log: string[], touches = 2) {
  let left = touches;
  let finish = () => {};
  let fail = () => {};
  const value = {
    name,
    warm() {
      log.push(`${name} warm`);
      return new Promise<void>((resolve, reject) => {
        finish = resolve;
        fail = () => reject(new Error('warm'));
      });
    },
    touch() {
      log.push(`${name} touch`);
      return --left > 0;
    },
  };
  const settle = async (how: 'finish' | 'fail') => {
    (how === 'finish' ? finish : fail)();
    await new Promise((done) => setTimeout(done));
  };
  return {
    value,
    finish: () => settle('finish'),
    fail: () => settle('fail'),
    job: {
      key: name,
      make: () => {
        log.push(`${name} make`);
        return value;
      },
    },
  };
}

let log: string[];
const make = () =>
  createPreparer<{ name: string } & ReturnType<typeof fake>['value']>(({ name }) =>
    log.push(`${name} discard`),
  );
beforeEach(() => {
  log = [];
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

it('step 1 回で進むのは 1 つだけ。作る → 部品ごとに、warm を待って touch の順', async () => {
  const [a, b] = [fake('a', log), fake('b', log)];
  const preparer = make();
  preparer.want([a.job, b.job]);
  expect(log).toEqual([]);
  expect(preparer.step()).toBe(true);
  expect(log).toEqual(['a make']);
  preparer.step();
  expect(log).toEqual(['a make', 'a warm']);
  expect(preparer.step()).toBe(true);
  expect(log).toEqual(['a make', 'a warm']);
  await a.finish();
  // 次の部品を頼むのは軽いので、描いたのと同じ 1 回で済ませる
  preparer.step();
  expect(log.slice(2)).toEqual(['a touch', 'a warm']);
  preparer.step();
  expect(log.slice(4)).toEqual([]);
  await a.finish();
  expect(preparer.step()).toBe(true);
  expect(log.slice(4)).toEqual(['a touch']);
  preparer.step();
  expect(log.slice(5)).toEqual(['b make']);
  preparer.step();
  await b.finish();
  preparer.step();
  await b.finish();
  // 最後の部品を描いた回も「仕事をした」とし、同じコマで次の物へ進ませない
  expect(preparer.step()).toBe(true);
  expect(preparer.step()).toBe(false);
  expect(log.slice(6)).toEqual(['b warm', 'b touch', 'b warm', 'b touch']);
});

it('作った後なら、warm の途中でも take で渡す。あとから touch も discard もしない', async () => {
  const a = fake('a', log);
  const preparer = make();
  preparer.want([a.job]);
  preparer.step();
  preparer.step();
  expect(preparer.take('a')).toBe(a.value);
  await a.finish();
  expect(preparer.step()).toBe(false);
  preparer.want([]);
  expect(log).toEqual(['a make', 'a warm']);
});

it('作る前に take すると undefined で、あとから作らない', () => {
  const preparer = make();
  preparer.want([fake('a', log).job]);
  expect(preparer.take('a')).toBeUndefined();
  expect(preparer.step()).toBe(false);
  expect(log).toEqual([]);
});

it('一覧から外れた物は discard する。warm の途中なら、終わっても touch しない', async () => {
  const [a, b] = [fake('a', log), fake('b', log)];
  const preparer = make();
  preparer.want([a.job, b.job]);
  preparer.step();
  preparer.step();
  preparer.want([b.job]);
  await a.finish();
  preparer.step();
  expect(log).toEqual(['a make', 'a warm', 'a discard', 'b make']);
});

it('作る途中で例外が出たら忘れ、take は undefined', () => {
  const b = fake('b', log);
  const preparer = make();
  const make1 = vi.fn(() => {
    throw new Error('make');
  });
  preparer.want([{ key: 'a', make: make1 }, b.job]);
  preparer.step();
  preparer.step();
  expect(make1).toHaveBeenCalledTimes(1);
  expect(log).toEqual(['b make']);
  expect(preparer.take('a')).toBeUndefined();
});

it.each(['warm', 'touch'] as const)('%s の失敗でも、作った物は渡せる', async (part) => {
  const a = fake('a', log, 1);
  const preparer = make();
  if (part === 'touch') {
    a.value.touch = () => {
      throw new Error('touch');
    };
  }
  preparer.want([a.job]);
  preparer.step();
  preparer.step();
  await (part === 'warm' ? a.fail() : a.finish());
  preparer.step();
  expect(preparer.step()).toBe(false);
  expect(preparer.take('a')).toBe(a.value);
});

it('同じ key を続けて頼んでも、作るのは 1 回', () => {
  const a = fake('a', log);
  const preparer = make();
  preparer.want([a.job]);
  preparer.step();
  preparer.want([fake('a', log).job]);
  expect(preparer.take('a')).toBe(a.value);
  expect(log).toEqual(['a make']);
});

it('最後の部品まで済んだ物だけ、isDone になる', async () => {
  const a = fake('a', log, 1);
  const preparer = make();
  preparer.want([a.job]);
  expect(preparer.isDone('a')).toBe(false);
  preparer.step();
  preparer.step();
  await a.finish();
  expect(preparer.isDone('a')).toBe(false);
  preparer.step();
  expect(preparer.isDone('a')).toBe(true);
});

it('用意の途中で渡した物は、次に頼んだときも済んでいない', async () => {
  const a = fake('a', log);
  const preparer = make();
  preparer.want([a.job]);
  preparer.step();
  preparer.step();
  expect(preparer.take('a')).toBe(a.value);
  await a.finish();
  preparer.want([a.job]);
  expect(preparer.isDone('a')).toBe(false);
});

it('用意に失敗した物は、待っても進まないので isDone になる', () => {
  const preparer = make();
  const fail = () => {
    throw new Error('make');
  };
  preparer.want([{ key: 'a', make: fail }]);
  preparer.step();
  expect(preparer.isDone('a')).toBe(true);
});

it('一度済んだ物は、渡しても作り直しても待たせない。forget すると、また待つ', async () => {
  const a = fake('a', log, 1);
  const preparer = make();
  preparer.want([a.job]);
  preparer.step();
  preparer.step();
  await a.finish();
  preparer.step();
  expect(preparer.take('a')).toBe(a.value);
  preparer.want([a.job]);
  expect(preparer.isDone('a')).toBe(true);
  preparer.forget();
  expect(preparer.isDone('a')).toBe(false);
});
