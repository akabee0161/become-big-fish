/** 前もって用意できる物 */
export interface Warmable {
  /** 次の部品のシェーダーを、裏で作り始める */
  warm(): Promise<unknown>;
  /** その部品を試しに描き、次へ進む。まだ残っていれば true */
  touch(): boolean;
}

export interface Preparer<T> {
  /** 要る物の一覧。外れた物は片付ける。同じ key は 2 度作らない */
  want(jobs: readonly { key: string; make: () => T }[]): void;
  /** 仕事を 1 つだけ進める。することがなければ false */
  step(): boolean;
  /** 作ってあれば渡し、あとは手を出さない。まだなら undefined */
  take(key: string): T | undefined;
  /**
   * もう待たなくてよいか。シェーダーは片付けても残って使い回されるので、一度済めば、作り直しても true。
   * 用意に失敗した物も、待っても進まないので true（使うときにまとめて作り、止まることがある）。
   * 用意の途中で渡した物は、済んでいない
   */
  isDone(key: string): boolean;
  /** 描画が途切れてシェーダーも消えた。全部を片付け、まだ済んでいない扱いに戻す */
  forget(): void;
}

interface Job<T> {
  key: string;
  make: () => T;
  value?: T;
  state: 'waiting' | 'made' | 'warming' | 'warm' | 'done';
}

const giveUp = (error: unknown) => console.warn('前もって用意できません', error);

/** 次に使う物を、遊びの合間に 1 つずつ用意する。失敗しても遊びは止めず、使うときに作らせる */
export function createPreparer<T extends Warmable>(discard: (value: T) => void): Preparer<T> {
  let jobs: Job<T>[] = [];
  /** 用意が最後まで済んだか、失敗してあきらめた物の key */
  const known = new Set<string>();

  function finish(job: Job<T>): void {
    job.state = 'done';
    known.add(job.key);
  }

  function want(wanted: readonly { key: string; make: () => T }[]): void {
    const keys = new Set(wanted.map(({ key }) => key));
    for (const { key, value } of jobs) if (value && !keys.has(key)) discard(value);
    jobs = wanted.map(
      ({ key, make }) => jobs.find((job) => job.key === key) ?? { key, make, state: 'waiting' },
    );
  }

  function startWarm(job: Job<T>, value: T): void {
    job.state = 'warming';
    value
      .warm()
      .catch(giveUp)
      .then(() => {
        job.state = 'warm';
      });
  }

  function advance(job: Job<T>): void {
    const { value } = job;
    if (!value) {
      job.value = job.make();
      job.state = 'made';
    } else if (job.state === 'made') startWarm(job, value);
    else if (job.state === 'warm') {
      if (value.touch()) startWarm(job, value);
      else finish(job);
    }
  }

  return {
    want,
    step() {
      const job = jobs.find(({ state }) => state !== 'done');
      if (!job) return false;
      try {
        advance(job);
      } catch (error) {
        giveUp(error);
        // 待っても進まないので、使うときに作らせる
        finish(job);
      }
      return true;
    },
    take(key) {
      const job = jobs.find((one) => one.key === key);
      jobs = jobs.filter((one) => one !== job);
      return job?.value;
    },
    isDone: (key) => known.has(key),
    forget() {
      known.clear();
      want([]);
    },
  };
}
