/** 撮る台本。play(page, shoot, complain) の中で、時間を進めて撮る */
const advance = (page, seconds, want = null) =>
  page.evaluate(([s, w]) => window.game.advance(s, w), [seconds, want]);

const jump = (page, screen, scene = 0, seconds = 0) =>
  page.evaluate((args) => window.game.jump(...args), [screen, scene, seconds]);

const screenOf = (page) => page.evaluate(() => window.game.flow().screen);

/** 口の先にエサを置いて、count 個食べさせる */
const feed = (page, count) =>
  page.evaluate((n) => {
    const state = window.game.state();
    const goal = state.got + n;
    const food = state.food[0];
    for (let i = 0; i < 400 && state.got < goal; i++) {
      const { x, y, z, h } = state.me;
      Object.assign(food, { x: x + Math.cos(h) * 0.6, y, z: z - Math.sin(h) * 0.6, wait: 0 });
      window.game.advance(1 / 60);
    }
  }, count);

const place = (page, pose) => page.evaluate((p) => Object.assign(window.game.state().me, p), pose);

/** 門を開けて、くぐらせる */
const passGate = async (page) => {
  await page.evaluate(() => {
    const state = window.game.state();
    state.open = true;
    state.foes = [];
    Object.assign(state.me, { x: 14, z: 0, h: 0, rate: 0 });
  });
  await advance(page, 1);
};

/** かまれてハートが 0 になった所まで進める */
const loseNow = async (page) => {
  await page.evaluate(() => {
    const state = window.game.state();
    state.hp = 1;
    const { x, y, z } = state.me;
    Object.assign(state.foes[0], { x: x - 1.7, y, z, h: 0, rate: 0, mode: 'chase', left: 3 });
  });
  await advance(page, 0.2);
};

/** 見えているボタンが、画面に収まり、48px 以上あるか */
const checkButton = async (page, complain, label) => {
  const { width, height } = page.viewportSize();
  const box = await page.locator('button').boundingBox();
  if (!box) return complain(`${label}: ボタンがない`);
  if (Math.min(box.width, box.height) < 48) complain(`${label}: ボタンが小さい`);
  if (box.x < 0 || box.y < 0 || box.x + box.width > width || box.y + box.height > height) {
    complain(`${label}: ボタンが画面からはみ出す`);
  }
};

/** 題から終わりまで、本物のボタンを押して通す */
async function playThrough(page, shoot, complain) {
  const expectScreen = async (name) => {
    const now = await screenOf(page);
    if (now !== name) complain(`${name} のはずが ${now}`);
  };
  const press = () => page.locator('button').click();
  const see = async (label, seconds) => {
    await advance(page, seconds);
    await page.waitForTimeout(1400); // ボタンが現れる動きを待つ
    await checkButton(page, complain, label);
    await shoot(label);
  };
  await see('title', 1);
  await press();
  await expectScreen('select');
  await see('select', 1.5);
  await press();
  await expectScreen('play');
  await advance(page, 61);
  await page.evaluate(() => Object.assign(window.game.state(), { over: '' }));
  await passGate(page);
  await expectScreen('intro');
  await advance(page, 4.1);
  await expectScreen('play');
  await loseNow(page);
  await expectScreen('retry');
  await see('retry', 1.5);
  await press();
  await expectScreen('play');
  await passGate(page);
  await expectScreen('intro');
  await advance(page, 1.6);
  await passGate(page);
  await expectScreen('finale');
  await advance(page, 1.1);
  await expectScreen('end');
  await see('end', 1);
  await press();
  await expectScreen('select');
  await see('record', 0.5);
}

export const SCRIPTS = {
  flow: { play: playThrough },
  wide: { width: 760, height: 390, play: playThrough },
  scenes: {
    async play(page, shoot) {
      for (const no of [0, 1, 2]) {
        await jump(page, 'play', no);
        await advance(page, 0.7, { turn: 0.3, rise: 0 });
        await shoot(`${no + 1}`);
      }
    },
  },
  gate: {
    async play(page, shoot) {
      await jump(page, 'play');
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
      await jump(page, 'intro', 1);
      for (const [label, seconds] of Object.entries({ a: 0.7, b: 0.9, c: 1, d: 1 })) {
        await advance(page, seconds);
        await shoot(label);
      }
    },
  },
  scare: {
    async play(page, shoot) {
      await jump(page, 'intro', 2);
      await advance(page, 0.4);
      await shoot('seen');
      await advance(page, 0.7);
      await shoot('flee');
    },
  },
  hidden: {
    async play(page, shoot) {
      await jump(page, 'play', 1);
      await place(page, { x: 5.5, z: 6 });
      await advance(page, 0.3);
      await shoot();
    },
  },
  chased: {
    async play(page, shoot) {
      await jump(page, 'play', 1);
      await page.evaluate(() => {
        Object.assign(window.game.state().foes[0], { x: -6, z: 1, h: 0, mode: 'chase', left: 4 });
      });
      await advance(page, 0.3);
      await shoot();
    },
  },
  touch: {
    // 本物の操作（指）で曲がるか
    live: true,
    async play(page, _shoot, complain) {
      await jump(page, 'play');
      const heading = () => page.evaluate(() => window.game.state().me.h);
      const before = await heading();
      await page.mouse.move(200, 500);
      await page.mouse.down();
      await page.mouse.move(270, 500, { steps: 3 });
      await page.waitForFunction((h) => window.game.state().me.h < h - 0.1, before, {
        timeout: 15_000,
      });
      const finger = await page.locator('.finger').isVisible();
      if (finger) complain('動かしても指の絵が消えない');
      await page.mouse.up();
    },
  },
  no3d: {
    // 3D が使えないブラウザ
    broken: true,
    before: () => {
      HTMLCanvasElement.prototype.getContext = () => null;
    },
    async play(page, _shoot, complain) {
      const text = await page.locator('.message').textContent();
      if (text !== 'このブラウザでは あそべません') complain(`知らせが違う: ${text}`);
      await page.screenshot({ path: new URL('./out/no3d.png', import.meta.url).pathname });
    },
  },
};
