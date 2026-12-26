/** 撮る台本。play(page, shoot, complain) の中で、時間を進めて撮る */
const advance = (page, seconds, want = null) =>
  page.evaluate(([s, w]) => window.game.advance(s, w), [seconds, want]);

const jump = (page, screen, scene = 0, seconds = 0, stage = 'koi') =>
  page.evaluate((args) => window.game.jump(...args), [screen, scene, seconds, stage]);

/** 同じ台本を、いくつかのステージで続けて行う。撮った絵の名前には、ステージの名前が付く */
const onStages = (stages, play) => async (page, shoot, complain) => {
  for (const stage of stages) {
    const shootStage = (label) => shoot(label ? `${stage}-${label}` : stage);
    await play(page, shootStage, complain, stage);
  }
};
/** 選ぶ画面に並ぶ順 */
const STAGES = ['koi', 'tuna', 'shark'];
const onEveryStage = (play) => onStages(STAGES, play);

/** 隠れて見せる場所の番号。サメは、岩の門・船の前・船の後ろ */
const HIDES = { koi: { '': 0 }, tuna: { '': 0 }, shark: { arch: 0, bow: 4, stern: 5 } };

const FISH = [
  'white-koi',
  'red-koi',
  'tuna',
  'gold-tuna',
  'shark',
  'kid-shark',
  'big-shark',
  'orca',
  'megalodon',
];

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

/** 選んだ魚の用意を待つ最長（3 秒）を過ぎるまで進め、済んでいなくても始めさせる */
const waitPicked = (page) => advance(page, 3.1);

/** ボタンが現れる動きなど、終わりのある動きを全部待つ */
const waitForMotion = (page) =>
  page.evaluate(async () => {
    const moves = document.getAnimations().filter(({ effect }) => {
      return effect.getComputedTiming().endTime !== Number.POSITIVE_INFINITY;
    });
    await Promise.allSettled(moves.map(({ finished }) => finished));
  });

/** 見えているボタンが、画面に収まり、48px 以上あるか */
const checkButton = async (page, complain, label) => {
  const { width, height } = page.viewportSize();
  const box = await page.locator('.panel button').first().boundingBox();
  if (!box) return complain(`${label}: ボタンがない`);
  if (Math.min(box.width, box.height) < 48) complain(`${label}: ボタンが小さい`);
  if (box.x < 0 || box.y < 0 || box.x + box.width > width || box.y + box.height > height) {
    complain(`${label}: ボタンが画面からはみ出す`);
  }
};

/** 題から終わりまで、本物のボタンを押して通す */
async function playThrough(page, shoot, complain, stage) {
  const expectScreen = async (name) => {
    const now = await screenOf(page);
    if (now !== name) complain(`${name} のはずが ${now}`);
  };
  const press = () => page.locator('.panel button').first().click();
  const see = async (label, seconds) => {
    await advance(page, seconds);
    await waitForMotion(page);
    await checkButton(page, complain, label);
    await shoot(label);
  };
  await jump(page, 'title', 0, 0, stage);
  await see('title', 1);
  await press();
  await expectScreen('select');
  await see('select', 1.5);
  await page.locator('.select .fish').nth(STAGES.indexOf(stage)).click();
  await waitPicked(page);
  await expectScreen('play');
  const picked = await page.evaluate(() => window.game.flow().stage);
  if (picked !== stage) complain(`${stage} を押したのに ${picked} が始まる`);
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
  await advance(page, 2);
  await expectScreen('finale');
  await checkButton(page, complain, 'finale');
  await press();
  await expectScreen('end');
  await see('end', 1);
  await press();
  await expectScreen('select');
  await see('record', 0.5);
}

async function watchJump(page, shoot, complain) {
  await jump(page, 'finale', 0, 0, 'tuna');
  let now = 0;
  for (const at of [1, 3.4, 4.2, 4.9, 5.5, 6, 7.6, 10, 13, 20]) {
    await advance(page, at - now);
    now = at;
    await shoot(String(at));
  }
  if ((await screenOf(page)) !== 'end') complain('終わりの画面にならない');
}

/** メガロドンになる場面。終わりの後も回り続けるかと、⏭ で飛ばした後にカメラが振れないか */
async function watchAwake(page, shoot, complain) {
  await jump(page, 'finale', 0, 0, 'shark');
  let now = 0;
  for (const at of [1, 3, 4.5, 4.7, 5, 5.5, 6.5, 8, 9.1, 9.5, 10, 14, 20, 60]) {
    await advance(page, at - now);
    now = at;
    await shoot(String(at));
  }
  if ((await screenOf(page)) !== 'end') complain('終わりの画面にならない');
  await jump(page, 'finale', 0, 0, 'shark');
  await advance(page, 2);
  await page.locator('.finale button').first().click();
  await advance(page, 1 / 60);
  await shoot('skip');
  await advance(page, 0.5);
  await shoot('skip-0.5');
  if ((await screenOf(page)) !== 'end') complain('⏭ で終わりの画面にならない');
}

/** 場面を行き来しても、形・絵・シェーダーが増え続けないか */
const checkMemory = (stage) => async (page, _shoot, complain) => {
  const lap = async () => {
    for (const no of [0, 1, 2]) {
      await jump(page, 'play', no, 0, stage);
      await advance(page, 0.1);
    }
    await jump(page, 'finale', 0, 0, stage);
    await advance(page, 0.1);
    await page.locator('.finale button').first().click(); // 竜や金色のマグロも描かせる
    await advance(page, 0.1);
    if ((await screenOf(page)) !== 'end') complain('終わりの画面にならない');
    await jump(page, 'select');
    await advance(page, 0.1);
    return page.evaluate(() => {
      const { memory, programs } = window.game.info;
      return `形 ${memory.geometries}・絵 ${memory.textures}・シェーダー ${programs.length}`;
    });
  };
  await lap();
  const second = await lap();
  for (let i = 3; i < 10; i++) await lap();
  const last = await lap();
  console.log(`memory ${stage}: 2 周目 ${second} / 10 周目 ${last}`);
  if (second !== last) complain('増え続けている');
};

const programs = (page) => page.evaluate(() => window.game.info.programs.length);

/** 用意を steps 回進める。省くと最後まで。いちばん長くかかった 1 回のミリ秒を返す */
const prepare = (page, steps = 2000) =>
  page.evaluate(async (count) => {
    let longest = 0;
    for (let i = 0; i < count; i++) {
      const start = performance.now();
      const isLeft = window.game.prepare();
      longest = Math.max(longest, performance.now() - start);
      if (!isLeft) return Math.round(longest);
      await new Promise((done) => setTimeout(done, 5));
    }
    if (count === 2000) throw new Error('用意が終わらない');
    return Math.round(longest);
  }, steps);

/** 描画を取り上げる（lose）か、返す（restore） */
const changeContext = (page, method) =>
  page.evaluate(
    (name) =>
      new Promise((done) => {
        const type = name === 'lose' ? 'webglcontextlost' : 'webglcontextrestored';
        document.querySelector('canvas').addEventListener(type, () => done(), { once: true });
        window.game.lose ??= window.game.gl.getExtension('WEBGL_lose_context');
        window.game.lose[`${name}Context`]();
      }),
    method,
  );

/** 用意が済んだ画面へ移ってから最後まで、新しいシェーダーが 1 つも作られないか */
const checkPrepared = async (page, complain, stage) => {
  await jump(page, 'select');
  await advance(page, 0.1);
  for (const [screen, scene, seconds] of [
    ['play', 0, 1],
    ['intro', 1, 5],
    ['intro', 2, 5],
    ['finale', 0, 14],
  ]) {
    const longest = await prepare(page);
    const before = await programs(page);
    await jump(page, screen, scene, 0, stage);
    for (let i = 0; i < seconds; i++) await advance(page, 1);
    const more = (await programs(page)) - before;
    const label = `${stage} ${screen} ${scene + 1}`;
    console.log(
      `prepare ${label}: 用意の 1 回は最長 ${longest}ms、移ってから作ったシェーダー ${more}`,
    );
    if (more > 0) complain(`${label}: 用意したのにシェーダーを作る`);
  }
};

/** 用意の途中で割り込んでも、次の画面が正しく描けて、作りかけの物が残らないか */
const interruptPrepare = async (page, shoot, complain) => {
  const home = async () => {
    await jump(page, 'select');
    await advance(page, 0.1);
    return page.evaluate(() => {
      const { geometries, textures } = window.game.info.memory;
      return `形 ${geometries}・絵 ${textures}`;
    });
  };
  // 使い回す絵と背景の板は、1 回描くと残り続けるので、全部の場面を先に描いてから数える
  for (const stage of STAGES) {
    for (const [screen, no] of [
      ['play', 0],
      ['play', 1],
      ['play', 2],
      ['finale', 0],
    ]) {
      await jump(page, screen, no, 0, stage);
      await advance(page, 0.1);
    }
  }
  const first = await home();
  const expectScreen = async (name) => {
    const now = await screenOf(page);
    if (now !== name) complain(`${name} のはずが ${now}`);
  };
  const press = (selector) => page.evaluate((s) => document.querySelector(s).click(), selector);
  for (const steps of [1, 2, 4, 9]) {
    await home();
    await prepare(page, steps);
    await press('.select .fish');
    await waitPicked(page);
    await expectScreen('play');
    await prepare(page, steps);
    await press('.hud [aria-label="とめる"]');
    await expectScreen('pause');
    await prepare(page, 1);
    await press('.panel .quiet-button');
    await expectScreen('select');
    await jump(page, 'play', 1, 0, 'tuna');
    await prepare(page, steps);
    await passGate(page);
    await expectScreen('intro');
    await prepare(page, steps);
    await passGate(page);
    await expectScreen('finale');
  }
  const last = await home();
  if (first !== last) complain(`作りかけの物が残る: ${first} → ${last}`);
  await prepare(page);
  await changeContext(page, 'lose');
  await changeContext(page, 'restore');
  await page.evaluate(() => window.game.pause());
  // 選ぶ画面のまま途切れて戻っても、マグロとサメまで用意し直すか
  await jump(page, 'title');
  await prepare(page);
  const before = await programs(page);
  await jump(page, 'select');
  await advance(page, 1);
  if ((await programs(page)) !== before) complain('戻った後に、選ぶ画面でシェーダーを作る');
  await jump(page, 'play', 1, 0, 'tuna');
  // 途切れる前に作った物を片付けた分のエラーは読み捨てる
  const readError = () => page.evaluate(() => window.game.gl.getError());
  await readError();
  await advance(page, 1);
  await shoot('restored');
  const checkError = async (label) => {
    const error = await readError();
    if (error) complain(`${label}: WebGL のエラー ${error}`);
  };
  await checkError('戻った後のマグロ');

  /** サメのボタンを押して、場面 1 が描けるか */
  const pickShark = async (label, isRestored = false) => {
    await press('.select .slot:last-of-type .fish');
    await waitPicked(page);
    // 選ぶ画面を、途切れる前に作った物ごと片付けた分のエラーは読み捨てる
    const old = await readError();
    if (old && !isRestored) complain(`${label}: 片付けで WebGL のエラー ${old}`);
    await advance(page, 0.5);
    await expectScreen('play');
    const picked = await page.evaluate(() => window.game.flow().stage);
    if (picked !== 'shark') complain(`${label}: サメでなく ${picked} が始まる`);
    await checkError(label);
    await shoot(label);
  };
  // 選ぶ画面に着いて 1 コマ目に押す
  await jump(page, 'title');
  await jump(page, 'select');
  await advance(page, 1 / 60);
  await pickShark('shark-first');
  // 用意の途中で描画を取り上げて、戻した後に押す
  await jump(page, 'title');
  await jump(page, 'select');
  await advance(page, 0.1);
  await prepare(page, 3);
  await changeContext(page, 'lose');
  await changeContext(page, 'restore');
  await page.evaluate(() => window.game.pause());
  await prepare(page, 2);
  await checkError('戻った後の選ぶ画面');
  await pickShark('shark-restored', true);
};

export const SCRIPTS = {
  flow: { play: onEveryStage(playThrough) },
  wide: { width: 760, height: 390, play: onEveryStage(playThrough) },
  scenes: {
    async play(page, shoot) {
      for (const no of [0, 1, 2]) {
        await jump(page, 'play', no);
        await advance(page, 0.7, { turn: 0.3, rise: 0 });
        await shoot(`${no + 1}`);
      }
    },
  },
  select: {
    // 記録なし・コイだけ・3 つともの 3 通りを、4 つの大きさで。音のボタンで遊びが始まらないか
    async play(page, shoot, complain) {
      const SAVED = { none: {}, koi: { koi: 83 }, all: { koi: 83, tuna: 754, shark: 599 } };
      const SIZES = { tall: [390, 760], small: [320, 568], wide: [760, 390], pad: [1024, 768] };
      for (const [size, [width, height]] of Object.entries(SIZES)) {
        await page.setViewportSize({ width, height });
        for (const [label, best] of Object.entries(SAVED)) {
          await page.evaluate((saved) => {
            localStorage.setItem('become-big-fish:save:v1', JSON.stringify(saved));
          }, best);
          await jump(page, 'select');
          await advance(page, 4);
          await page.waitForTimeout(100); // 画面の大きさが変わった分の描き直しを待つ
          await advance(page, 0.02);
          await shoot(`${size}-${label}`);
        }
        const boxesOf = (selector) =>
          page.locator(selector).evaluateAll((all) =>
            all.map((one) => {
              const { left, right, top, bottom, width, height } = one.getBoundingClientRect();
              return { left, right, top, bottom, width, height };
            }),
          );
        const buttons = await boxesOf('.select .fish');
        const names = await boxesOf('.select .name');
        const area = buttons.reduce((sum, box) => sum + box.width * box.height, 0);
        if (buttons.length !== STAGES.length || Math.abs(area - width * height) > 1)
          complain(`${size}: ボタンの間にすき間がある`);
        buttons.forEach((button, i) => {
          if (Math.min(button.width, button.height) < 48) complain(`${size}: ボタンが小さい`);
          const name = names[i];
          if (name.left < button.left || name.right > button.right || name.top < button.top)
            complain(`${size}: 名前の札がボタンからはみ出す`);
        });
        await page.locator('.select .sound-button').click();
        if ((await screenOf(page)) !== 'select') complain(`${size}: 音のボタンで遊びが始まる`);
        await page.locator('.select .sound-button').click();
      }
    },
  },
  fish: {
    // 全部の魚を、横・斜め・上から見る
    async play(page, shoot) {
      await page.addStyleTag({ content: '.panel { display: none }' });
      for (const id of FISH) {
        for (const [label, turn, tilt] of [
          ['side', 1.57, 0.1],
          ['slant', 2.45, 0.16],
          ['top', 1.57, 1.4],
        ]) {
          await page.evaluate((args) => window.game.showFish(...args), [id, turn, tilt]);
          await shoot(`${id}-${label}`);
        }
      }
    },
  },
  tunaScenes: {
    async play(page, shoot) {
      for (const no of [0, 1, 2]) {
        await jump(page, 'play', no, 0, 'tuna');
        await advance(page, 0.7, { turn: 0.3, rise: 0 });
        await shoot(`${no + 1}`);
      }
      // 門が開いたときの光の道と、夕方の海での「！」
      await jump(page, 'play', 0, 0, 'tuna');
      await page.evaluate(() => Object.assign(window.game.state(), { open: true, got: 8 }));
      await advance(page, 1);
      await shoot('path');
      await jump(page, 'intro', 2, 0, 'tuna');
      await advance(page, 0.4);
      await shoot('mark');
    },
  },
  sharkScenes: {
    async play(page, shoot) {
      const see = (...args) => jump(page, ...args, 'shark');
      for (const no of [0, 1, 2]) {
        await see('play', no, 0);
        await advance(page, 0.7, { turn: 0.3, rise: 0 });
        await shoot(`${no + 1}`);
      }
      // 岩の門・船の前・船の後ろの中で、上が透けて自分が見えるか
      for (const [label, no] of Object.entries({ arch: 0, bow: 4, stern: 5 })) {
        await see('play', 1, 0);
        await page.evaluate((i) => {
          const state = window.game.state();
          const { x, z } = state.hides[i];
          Object.assign(state.me, { x: x - 1.2, y: 2, z, h: 0, rate: 0 });
        }, no);
        await advance(page, 0.5);
        await shoot(label);
      }
      // 開いた門と光の道、暗い海での「！」
      await see('play', 0, 0);
      await page.evaluate(() => Object.assign(window.game.state(), { open: true, got: 8 }));
      await advance(page, 1);
      await shoot('path');
      await see('intro', 2, 0);
      await advance(page, 0.4);
      await shoot('mark');
    },
  },
  gate: {
    play: onEveryStage(async (page, shoot, _complain, stage) => {
      await jump(page, 'play', 0, 0, stage);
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
    }),
  },
  rescue: {
    play: onEveryStage(async (page, shoot, _complain, stage) => {
      await jump(page, 'intro', 1, 0, stage);
      for (const [label, seconds] of Object.entries({ a: 0.7, b: 0.9, c: 1, d: 1 })) {
        await advance(page, seconds);
        await shoot(label);
      }
    }),
  },
  scare: {
    play: onEveryStage(async (page, shoot, _complain, stage) => {
      await jump(page, 'intro', 2, 0, stage);
      await advance(page, 0.4);
      await shoot('seen');
      await advance(page, 0.7);
      await shoot('flee');
    }),
  },
  hidden: {
    // 隠れると自分が透け、追っていた敵が「？」を出すか
    play: onEveryStage(async (page, shoot, complain, stage) => {
      for (const [label, no] of Object.entries(HIDES[stage])) {
        await jump(page, 'play', 1, 0, stage);
        await page.evaluate((i) => {
          const state = window.game.state();
          const { x, z } = state.hides[i];
          Object.assign(state.me, { x: x - 0.5, z });
          const foe = { x: x + 4.5, y: 2, z, h: Math.PI, mode: 'chase', left: 4 };
          Object.assign(state.foes[0], foe);
        }, no);
        await advance(page, 0.3);
        await shoot(label);
        const { hidden, lost } = await page.evaluate(() => {
          const state = window.game.state();
          return { hidden: state.hidden, lost: state.foes[0].lost };
        });
        if (!hidden || lost <= 0) complain(`${stage} ${label}: 隠れても見失わない`);
      }
    }),
  },
  chased: {
    play: onEveryStage(async (page, shoot, _complain, stage) => {
      await jump(page, 'play', 1, 0, stage);
      await page.evaluate(() => {
        Object.assign(window.game.state().foes[0], { x: -6, z: 1, h: 0, mode: 'chase', left: 4 });
      });
      await advance(page, 0.3);
      await shoot();
    }),
  },
  knock: {
    // 灰色のサメやシャチが飛ばされて消えるか。最後の 1 匹に当てた直後に門をくぐっても、続けられるか
    play: onStages(['tuna', 'shark'], async (page, shoot, complain, stage) => {
      const hit = (no) =>
        page.evaluate((i) => {
          const { me, foes } = window.game.state();
          const [x, z] = [me.x + Math.cos(me.h) * 1.6, me.z - Math.sin(me.h) * 1.6];
          Object.assign(foes[i], { x, y: me.y, z });
          window.game.advance(1 / 60);
        }, no);
      await jump(page, 'play', 2, 0, stage);
      await advance(page, 0.3);
      await hit(0);
      await shoot('0');
      await advance(page, 0.4);
      await shoot('0.4');
      await advance(page, 0.6);
      await shoot('1');
      await advance(page, 1);
      await shoot('2');
      await hit(1);
      await place(page, { x: 14.6, z: 0, h: 0, rate: 0 });
      await hit(2);
      if (!(await page.evaluate(() => window.game.state().open))) complain('門が開かない');
      await advance(page, 1);
      if ((await screenOf(page)) !== 'finale') complain('門をくぐれない');
    }),
  },
  pause: {
    async play(page, shoot, complain) {
      await jump(page, 'play');
      await advance(page, 1);
      const before = await page.evaluate(() => window.game.state().me.x);
      await page.locator('.small').last().click();
      await advance(page, 1);
      await shoot();
      const after = await page.evaluate(() => window.game.state().me.x);
      if (after !== before) complain('止めている間に進む');
      await checkButton(page, complain, 'pause');
      await page.locator('.panel button').first().click();
      if ((await screenOf(page)) !== 'play') complain('続きに戻らない');
      await advance(page, 0.5);
      await page.locator('.small').last().click();
      await page.locator('.quiet-button').click();
      if ((await screenOf(page)) !== 'select') complain('選ぶ画面へ戻らない');
    },
  },
  twoFingers: {
    // 1 本の指で泳いだまま、別の指でボタンを押せるか。最後の場面と止める画面でも音を消せるか
    play: onEveryStage(async (page, shoot, complain, stage) => {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
      const swim = { x: 150, y: 550, id: 1 };
      const touch = (type, touchPoints) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
      const tap = async (locator) => {
        const { x, y, width, height } = await locator.boundingBox();
        const thumb = { x: x + width / 2, y: y + height / 2, id: 2 };
        await touch('touchStart', [swim, thumb]);
        await touch('touchEnd', [thumb]); // 離す指だけを渡す
      };
      const label = () => page.locator('.sound-button').getAttribute('aria-label');
      await jump(page, 'play', 0, 0, stage);
      await advance(page, 0.5);
      await touch('touchStart', [swim]);
      await tap(page.locator('.sound-button'));
      if ((await label()) !== 'おとを だす') complain('泳ぎながら音を消せない');
      await tap(page.locator('.corner [aria-label="とめる"]'));
      if ((await screenOf(page)) !== 'pause') complain('泳ぎながら止められない');
      await shoot('pause');
      await tap(page.locator('.pause .sound-button'));
      if ((await label()) !== 'おとを けす') complain('止める画面で音を出せない');
      await tap(page.locator('.pause .round').first());
      if ((await screenOf(page)) !== 'play') complain('指を置いたまま、続きに戻れない');
      if (!(await page.locator('.corner .sound-button').isVisible()))
        complain('音のボタンが戻らない');
      await touch('touchEnd', [swim]);
      await jump(page, 'finale', 0, 0, stage);
      await advance(page, 4);
      await page.locator('.finale .sound-button').click();
      if ((await label()) !== 'おとを だす') complain('最後の場面で音を消せない');
      if ((await screenOf(page)) !== 'finale') complain('音のボタンで最後の場面が飛ぶ');
      await shoot('finale');
      await page.locator('.finale .sound-button').click();
    }),
  },
  falls: {
    // 滝のぼり。終わりまで飛ばさずに見て、終わりの画面でも竜が動くか
    async play(page, shoot, complain) {
      await jump(page, 'finale');
      let now = 0;
      for (const at of [0.9, 4, 7.4, 9, 10.5, 12, 15]) {
        await advance(page, at - now);
        now = at;
        await shoot(String(at));
      }
      if ((await screenOf(page)) !== 'end') complain('終わりの画面にならない');
      await advance(page, 60);
      await shoot('75');
    },
  },
  fallsWide: {
    width: 760,
    height: 390,
    async play(page, shoot) {
      await jump(page, 'finale');
      await advance(page, 4);
      await shoot('4');
      await advance(page, 6.5);
      await shoot('10.5');
    },
  },
  // 夕日へのジャンプ。終わりまで飛ばさずに見て、終わりの画面でも跳び続けるか
  jump: { play: watchJump },
  jumpWide: { width: 760, height: 390, play: watchJump },
  awake: { play: watchAwake },
  awakeWide: { width: 760, height: 390, play: watchAwake },
  sound: {
    // 本物の音源で、曲が鳴り、消して、また出せるか
    play: onEveryStage(async (page, shoot, complain, stage) => {
      const label = () => page.locator('.small').first().getAttribute('aria-label');
      const until = async (what, ok) => {
        for (let i = 0; i < 60; i++) {
          if (ok(await page.evaluate(() => window.game.loudness()))) return;
          await page.waitForTimeout(100);
        }
        complain(what);
      };
      await jump(page, 'title');
      await page.locator('.panel .round').click();
      await until('曲が鳴らない', (peak) => peak > 0.01);
      await jump(page, 'title');
      await page.locator('.small').click();
      if ((await label()) !== 'おとを だす') complain('ボタンが変わらない');
      await until('音が消えない', (peak) => peak < 0.0001);
      await jump(page, 'play', 0, 0, stage);
      await advance(page, 0.5);
      await shoot();
      if ((await label()) !== 'おとを だす') complain('消したことを忘れる');
      await page.locator('.small').first().click();
      await until('音が戻らない', (peak) => peak > 0.01);
      await jump(page, 'finale', 0, 0, stage);
      await advance(page, 5);
      await until('最後の場面の曲が鳴らない', (peak) => peak > 0.01);
    }),
  },
  log: {
    async play(page, shoot) {
      await jump(page, 'play', 1);
      await place(page, { x: 12, y: 2.5, z: 4, h: -0.5 });
      await advance(page, 0.1);
      await shoot();
    },
  },
  skip: {
    // 芝居の始めに押しても飛ばず、後で押すと飛び、その指でそのまま曲がれるか
    play: onEveryStage(async (page, _shoot, complain, stage) => {
      await jump(page, 'intro', 1, 0, stage);
      await advance(page, 0.5);
      await page.mouse.move(200, 500);
      await page.mouse.down();
      if ((await screenOf(page)) !== 'intro') complain('始めに押しただけで芝居が飛ぶ');
      await page.mouse.up();
      await advance(page, 2.2);
      await page.mouse.down();
      if ((await screenOf(page)) !== 'play') complain('見せ終わった後に押しても飛ばない');
      await page.mouse.move(264, 500);
      await page.evaluate(() => window.game.advance(1 / 60));
      if (!(await page.locator('.stick').isVisible())) complain('飛ばした指で操作できない');
      await page.mouse.up();
    }),
  },
  // 数えるだけなので、早く終わるように小さい画面で行う
  memory: { width: 200, height: 390, play: checkMemory('koi') },
  memoryTuna: { width: 200, height: 390, play: checkMemory('tuna') },
  memoryShark: { width: 200, height: 390, play: checkMemory('shark') },
  prepare: {
    width: 200,
    height: 390,
    play: onEveryStage((page, _shoot, complain, stage) => checkPrepared(page, complain, stage)),
  },
  prepareCut: { width: 200, height: 390, play: interruptPrepare },
  cold: {
    // 初めて開いた人が、用意の前に急いで押しても、ボタンはすぐ出て、押した印が付き、済んだら始まるか
    live: true,
    width: 130,
    height: 253,
    before: () => {
      // ページを開いてから、見え方が変わった時刻と、コマの間隔のいちばん長い所を残す
      window.seen = { longest: 0 };
      let last;
      const watch = (now) => {
        const { seen } = window;
        const note = (what, isNow) => {
          if (isNow) seen[what] ??= Math.round(performance.now());
        };
        const canvas = document.querySelector('canvas');
        note('button', document.querySelector('.title button'));
        note('hidden', canvas?.classList.contains('waiting'));
        note('picture', canvas && !canvas.classList.contains('waiting'));
        note('chosen', document.querySelector('.select .chosen'));
        note('play', document.querySelector('.hud'));
        if (last !== undefined) seen.longest = Math.max(seen.longest, Math.round(now - last));
        last = now;
        requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    },
    async play(page, shoot, complain) {
      const press = (selector) => page.evaluate((s) => document.querySelector(s).click(), selector);
      await press('.title button');
      await shoot('waiting');
      await page.waitForFunction(() => window.seen.picture, null, { timeout: 30_000 });
      await page.waitForTimeout(600); // 絵がゆっくり現れるのを待つ
      await shoot('select');
      await press('.select .slot:last-of-type .fish');
      if ((await screenOf(page)) !== 'select') complain('用意の前なのに、待たずに始まる');
      await press('.select .fish'); // 待っている間に別の魚を押しても、変わらない
      const count = await page.locator('.select .chosen').count();
      if (count !== 1) complain(`押した印が ${count} つ`);
      await shoot('chosen');
      await page.waitForFunction(() => window.game.flow().screen === 'play', null, {
        timeout: 30_000,
      });
      const { stage } = await page.evaluate(() => window.game.flow());
      if (stage !== 'shark') complain(`サメでなく ${stage} が始まる`);
      await shoot('play');
      const seen = await page.evaluate(() => window.seen);
      console.log(`cold: ${JSON.stringify(seen)}`);
      if (seen.hidden === undefined || seen.hidden >= seen.picture)
        complain('題の絵を待たせていない');
      if (seen.button >= seen.picture) complain('題のボタンが、絵より先に出ない');
      const rows = await page.evaluate(() => window.game.stalls());
      const [first] = rows.find(([label]) => label.startsWith('始めの絵')) ?? [];
      if (first !== '始めの絵（選ぶ）が出るまで') complain(`始めに見えた画面が違う: ${first}`);
    },
  },
  stalls: {
    // 全部の切り替わりで止まった時間を測り、終わりの画面に 1 枚で収まるか。GPU がなくても測れるように小さい画面で遊ぶ
    live: true,
    width: 130,
    height: 253,
    async play(page, shoot, complain) {
      const until = (screen) =>
        page.waitForFunction((name) => window.game.flow().screen === name, screen, {
          timeout: 20_000,
        });
      /** 止まった時間として数える 1 秒が過ぎるまで待つ */
      const settle = async () => {
        await page.waitForTimeout(1300);
        await prepare(page); // 人が遊ぶ長さの間に進む用意を、ここで済ませる
      };
      const press = (i = 0) =>
        page.evaluate((no) => document.querySelectorAll('.panel button')[no].click(), i);
      /** 門の前に置き、次のコマで本当の切り替わりを起こす */
      const leave = () =>
        page.evaluate(() => {
          const state = window.game.state();
          state.open = true;
          state.foes = [];
          Object.assign(state.me, { x: 15.2, z: 0, h: 0, rate: 0 });
        });
      const watchIntro = async () => {
        await until('intro');
        await settle();
        await advance(page, 3.5);
        await until('play');
        await settle();
      };
      await settle();
      await press();
      await until('select');
      await settle();
      for (const no of STAGES.keys()) {
        await press(no);
        await until('play');
        await settle();
        await leave();
        await watchIntro();
        await leave();
        await watchIntro();
        await leave();
        await until('finale');
        await settle();
        await press();
        await until('end');
        await settle();
        if (no < STAGES.length - 1) {
          await press();
          await until('select');
          await settle();
        }
      }
      const rows = await page.evaluate(() => window.game.stalls());
      console.log(rows.map((row) => row.join(' ')).join('\n'));
      if (rows.length !== 25)
        complain(`切り替わり 23・用意 1・始めの絵 1 の 25 行でなく ${rows.length}`);
      await page.setViewportSize({ width: 390, height: 760 });
      await page.waitForTimeout(2500);
      const box = await page.locator('.fps').boundingBox();
      if (box.x < 0 || box.y < 0 || box.x + box.width > 390 || box.y + box.height > 760)
        complain('内訳の表が画面に収まらない');
      await shoot();
    },
  },
  lost: {
    // 端末に 3D の描画を取り上げられても、返ったら続きから遊べるか
    play: onEveryStage(async (page, shoot, complain, stage) => {
      await jump(page, 'play', 1, 0, stage);
      // 前のステージで途切れたとき、消えた物を片付けようとした分のエラーは読み捨てる
      await page.evaluate(() => window.game.gl.getError());
      await advance(page, 1);
      const time = () => page.evaluate(() => window.game.state().time);
      await changeContext(page, 'lose');
      const before = await time();
      await page.waitForTimeout(500);
      if ((await time()) !== before) complain('描けない間に進む');
      await changeContext(page, 'restore');
      await page.waitForFunction((t) => window.game.state().time > t, before, { timeout: 15_000 });
      if ((await time()) > before + 1) complain('描けない間の分を、まとめて進める');
      await page.evaluate(() => window.game.pause());
      await shoot();
      const error = await page.evaluate(() => window.game.gl.getError());
      if (error) complain(`WebGL のエラー ${error}`);
      await jump(page, 'finale', 0, 0, stage);
      await advance(page, 10);
      await shoot('finale');
    }),
  },
  backToTuna: {
    // サメの場面 3 でやられて家へ戻り、マグロを選ぶと、マグロの決まりと敵で始まるか
    async play(page, shoot, complain) {
      await jump(page, 'play', 2, 0, 'shark');
      await advance(page, 1);
      await page.evaluate(() => Object.assign(window.game.state(), { hp: 0, over: 'lose' }));
      await advance(page, 1.5);
      if ((await screenOf(page)) !== 'retry') complain('やられた画面にならない');
      await waitForMotion(page);
      await shoot('retry');
      await page.locator('.retry .quiet-button').click();
      await advance(page, 1);
      await page.locator('.select .fish').nth(STAGES.indexOf('tuna')).click();
      await waitPicked(page);
      const { stage, seconds } = await page.evaluate(() => window.game.flow());
      if (stage !== 'tuna') complain(`マグロでなく ${stage} が始まる`);
      if (seconds > 1) complain(`秒数が 0 からでない: ${seconds}`);
      await passGate(page);
      await advance(page, 4.1);
      if ((await screenOf(page)) !== 'play') complain('場面 2 が始まらない');
      await place(page, { x: -10, y: 2, z: 0, h: 0, rate: 0 });
      await page.evaluate(() => {
        const [foe] = window.game.state().foes;
        Object.assign(foe, { x: -5, y: 2, z: 0, h: 1.2, mode: 'walk', left: 4 });
      });
      await advance(page, 0.2);
      await shoot('scene2');
    },
  },
  retryHome: {
    // やられた画面から、選ぶ画面へ戻れるか。↻ と家が、縦でも横でも重ならないか
    async play(page, shoot, complain) {
      for (const [label, width, height] of [
        ['tall', 390, 760],
        ['wide', 760, 390],
      ]) {
        await page.setViewportSize({ width, height });
        await jump(page, 'play', 1);
        await loseNow(page);
        await advance(page, 1.5);
        await waitForMotion(page);
        await checkButton(page, complain, label);
        const again = await page.locator('.retry .round').first().boundingBox();
        const home = await page.locator('.retry .quiet-button').boundingBox();
        if (home.x < again.x + again.width) complain(`${label}: ↻ と家が重なる`);
        if (home.width < 48 || home.width >= again.width) complain(`${label}: 家の大きさが違う`);
        if (home.x + home.width > width || home.y + home.height > height)
          complain(`${label}: 家がはみ出す`);
        const focused = await page.evaluate(() => document.activeElement?.ariaLabel);
        if (focused !== 'もういちど') complain(`${label}: 始めに ${focused} が選ばれている`);
        await shoot(label);
        await page.locator('.retry .quiet-button').click();
        if ((await screenOf(page)) !== 'select') complain(`${label}: 選ぶ画面へ戻らない`);
        if (await page.evaluate(() => !!window.game.state())) complain('前の場面が残る');
      }
    },
  },
  retryKey: {
    // やり直しを、キーボードだけで始められるか。最後にかまれた赤い光も出るか
    async play(page, _shoot, complain) {
      await jump(page, 'play', 1);
      await loseNow(page);
      if (!(await page.locator('.hit').isVisible())) complain('最後にかまれた光が出ない');
      await page.waitForTimeout(1500);
      await page.keyboard.press('Enter');
      if ((await screenOf(page)) !== 'play') complain('Enter でやり直せない');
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
