/** 撮る台本。play(page, shoot, complain) の中で、時間を進めて撮る */
const show = (page, time, eye) => page.evaluate(([t, e]) => window.game.show(t, e), [time, eye]);

export const SCRIPTS = {
  koi: {
    async play(page, shoot) {
      await show(page, 0.3, [1.5, 3, 3.5]);
      await shoot('side');
      await show(page, 0.6, [-3.5, 4, 1.5]);
      await shoot('back');
    },
  },
};
