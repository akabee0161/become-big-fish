/** 撮る台本。play(page, shoot, complain) の中で、時間を進めて撮る */
const advance = (page, seconds, want = null) =>
  page.evaluate(([s, w]) => window.game.advance(s, w), [seconds, want]);

const load = (page, no, withIntro = true) =>
  page.evaluate(
    ([n, i]) => {
      window.game.pause();
      window.game.load(n, i);
    },
    [no, withIntro],
  );

/** 口の先にエサを置いて、count 個食べさせる */
const feed = (page, count) =>
  page.evaluate((n) => {
    const state = window.game.state();
    const goal = state.got + n;
    for (let i = 0; i < 400 && state.got < goal; i++) {
      const { me } = state;
      const food = state.food[0];
      Object.assign(food, {
        x: me.x + Math.cos(me.h) * 0.6,
        y: me.y,
        z: me.z - Math.sin(me.h) * 0.6,
      });
      food.wait = 0;
      window.game.advance(1 / 60);
    }
  }, count);

const place = (page, pose) => page.evaluate((p) => Object.assign(window.game.state().me, p), pose);

export const SCRIPTS = {
  scenes: {
    async play(page, shoot) {
      for (const no of [0, 1, 2]) {
        await load(page, no, false);
        await advance(page, 0.7, { turn: 0.3, rise: 0 });
        await shoot(`${no + 1}`);
      }
    },
  },
  gate: {
    async play(page, shoot) {
      await load(page, 0);
      await advance(page, 0.1);
      await shoot('0');
      await feed(page, 4);
      await place(page, { x: 5, z: 0, h: 0, rate: 0 });
      await advance(page, 0.5);
      await shoot('flying');
      await advance(page, 0.6);
      await shoot('4');
      await feed(page, 4);
      await place(page, { x: 3, z: 1, h: 0, rate: 0 });
      await advance(page, 1.2);
      await shoot('8');
    },
  },
  rescue: {
    async play(page, shoot) {
      await load(page, 1);
      for (const [label, seconds] of [
        ['a', 0.7],
        ['b', 0.9],
        ['c', 1],
        ['d', 1],
        ['e', 0.6],
      ]) {
        await advance(page, seconds);
        await shoot(label);
      }
    },
  },
  scare: {
    async play(page, shoot) {
      await load(page, 2);
      await advance(page, 0.4);
      await shoot('seen');
      await advance(page, 0.7);
      await shoot('flee');
    },
  },
  hidden: {
    async play(page, shoot) {
      await load(page, 1, false);
      await place(page, { x: 5.5, z: 6 });
      await advance(page, 0.3);
      await shoot();
    },
  },
  chased: {
    async play(page, shoot) {
      await load(page, 1, false);
      await page.evaluate(() => {
        Object.assign(window.game.state().foes[0], { x: -6, z: 1, h: 0, mode: 'chase', left: 4 });
      });
      await advance(page, 0.3);
      await shoot();
    },
  },
  touch: {
    live: true,
    // 本物の操作（指とキー）で曲がるか
    async play(page, _shoot, complain) {
      const heading = () => page.evaluate(() => window.game.state().me.h);
      const before = await heading();
      await page.mouse.move(200, 500);
      await page.mouse.down();
      await page.mouse.move(270, 500, { steps: 3 });
      await page.waitForTimeout(700);
      const turned = await heading();
      if (!(turned < before - 0.05)) complain(`右へ曲がらない: ${before} → ${turned}`);
      await page.mouse.up();
    },
  },
};
