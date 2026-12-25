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
  /** 仕事を 1 つだけ進める。まだ残っていれば true */
  step(): boolean;
  /** 作ってあれば渡し、あとは手を出さない。まだなら undefined */
  take(key: string): T | undefined;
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
      else job.state = 'done';
    }
  }

  return {
    want(wanted) {
      const keys = new Set(wanted.map(({ key }) => key));
      for (const { key, value } of jobs) if (value && !keys.has(key)) discard(value);
      jobs = wanted.map(
        ({ key, make }) => jobs.find((job) => job.key === key) ?? { key, make, state: 'waiting' },
      );
    },
    step() {
      const job = jobs.find(({ state }) => state !== 'done');
      if (!job) return false;
      try {
        advance(job);
      } catch (error) {
        giveUp(error);
        job.state = 'done';
      }
      return jobs.some(({ state }) => state !== 'done');
    },
    take(key) {
      const job = jobs.find((one) => one.key === key);
      jobs = jobs.filter((one) => one !== job);
      return job?.value;
    },
  };
}
