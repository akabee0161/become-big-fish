import { loadBest, saveBest } from './save';

const KEY = 'become-big-fish:save:v1';

function fakeStorage(saved?: string) {
  const data = new Map<string, string>(saved === undefined ? [] : [[KEY, saved]]);
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  } as Storage;
  return { open: () => storage, saved: () => data.get(KEY) };
}

it('速い記録だけを残す', () => {
  const { open } = fakeStorage();
  expect(loadBest(open)).toEqual({});
  expect(saveBest(open, 'koi', 90)).toEqual({ koi: 90 });
  expect(saveBest(open, 'koi', 120)).toEqual({ koi: 90 });
  expect(loadBest(open)).toEqual({ koi: 90 });
  expect(saveBest(open, 'koi', 80.5)).toEqual({ koi: 80.5 });
  expect(loadBest(open)).toEqual({ koi: 80.5 });
});

it.each([
  '{こわれた',
  'null',
  '3',
  '[]',
  '{"koi":"60"}',
  '{"koi":-5}',
  '{"koi":null}',
  '{"koi":1e999}',
])('壊れた記録 %s は、記録なしとして扱い、上書きできる', (broken) => {
  const { open } = fakeStorage(broken);
  expect(loadBest(open)).toEqual({});
  expect(saveBest(open, 'koi', 60)).toEqual({ koi: 60 });
  expect(loadBest(open)).toEqual({ koi: 60 });
});

it('storage を取り出せなくても投げない', () => {
  const open = () => {
    throw new Error('禁止されている');
  };
  expect(loadBest(open)).toEqual({});
  expect(saveBest(open, 'koi', 60)).toEqual({ koi: 60 });
});

it('書き込めなくても投げない', () => {
  const open = () =>
    ({
      getItem: () => null,
      setItem: () => {
        throw new Error('いっぱい');
      },
    }) as unknown as Storage;
  expect(saveBest(open, 'koi', 60)).toEqual({ koi: 60 });
});

it.each([Number.NaN, 0, -1, Number.POSITIVE_INFINITY])('秒数 %s は残さない', (seconds) => {
  const { open, saved } = fakeStorage();
  expect(saveBest(open, 'koi', seconds)).toEqual({});
  expect(saved()).toBeUndefined();
});

it('コイの記録を残したまま、マグロの記録を足せる', () => {
  const { open } = fakeStorage('{"koi":60}');
  expect(saveBest(open, 'tuna', 90)).toEqual({ koi: 60, tuna: 90 });
  expect(loadBest(open)).toEqual({ koi: 60, tuna: 90 });
});

it('コイとマグロの記録を残したまま、サメの記録を足せる', () => {
  const { open } = fakeStorage('{"koi":60,"tuna":90}');
  expect(saveBest(open, 'shark', 120)).toEqual({ koi: 60, tuna: 90, shark: 120 });
  expect(loadBest(open)).toEqual({ koi: 60, tuna: 90, shark: 120 });
});

it.each([
  ['{"koi":"x","tuna":90}', { tuna: 90 }],
  ['{"koi":60,"tuna":-1}', { koi: 60 }],
  ['{"koi":60,"tuna":90,"shark":"x"}', { koi: 60, tuna: 90 }],
])('1 つだけ壊れた %s は、ほかを残す', (saved, best) => {
  expect(loadBest(fakeStorage(saved).open)).toEqual(best);
});

it('サメの記録だけが壊れていても、書き直すと 3 つともそろう', () => {
  const { open } = fakeStorage('{"koi":60,"tuna":90,"shark":"x"}');
  expect(saveBest(open, 'shark', 120)).toEqual({ koi: 60, tuna: 90, shark: 120 });
  expect(loadBest(open)).toEqual({ koi: 60, tuna: 90, shark: 120 });
});

it('知らない名前の記録は読まない', () => {
  expect(loadBest(fakeStorage('{"whale":5}').open)).toEqual({});
});
