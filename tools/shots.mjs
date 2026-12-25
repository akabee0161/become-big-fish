/** 撮る台本。play(page, shoot, complain) の中で、時間を進めて撮る */
const advance = (page, seconds, want = null) =>
  page.evaluate(([s, w]) => window.game.advance(s, w), [seconds, want]);

const load = (page, no) =>
  page.evaluate((n) => {
    window.game.pause();
    window.game.load(n);
  }, no);

export const SCRIPTS = {
  scenes: {
    async play(page, shoot) {
      for (const no of [0, 1, 2]) {
        await load(page, no);
        await advance(page, 0.7, { turn: 0.3, rise: 0 });
        await shoot(`${no + 1}`);
      }
    },
  },
  touch: {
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
