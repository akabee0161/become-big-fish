# めざせ オオモノ 段階 2「マグロのステージ」Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 魚を選ぶ画面からマグロを選び、朝・昼・夕方の沖を泳いで、金色の巨大なマグロになるところまで遊べるようにする。あわせて、両方のステージの切り替わりで画面が止まる時間を 0.3 秒以下にする。

**Architecture:** 仕組みは 1 つのまま、ステージの違い（速さ・魚・敵の去り方・最後の場面・曲）を `StageConfig` の表に足し、本編がそれを見て部品を選ぶ。動く隠れ場所は、時刻だけで位置が決まる計算として `rules/` に置く。場面と最後の場面は「少しずつ作れる手順」にして、前の画面の間に用意する。

**Tech Stack:** TypeScript 5.6、Vite 7、Vitest 5、Biome 1.9、Three.js 0.187.0、mml-fm-audio（写し）

**Spec:** `docs/superpowers/specs/2026-12-25-tuna-stage-design.md`（承認済み）

**手本:** `docs/prototype-tuna/`（承認済みの見本）。形・色・動きの数字の出どころ。読める名前と小さな関数に書き直す。見本から変えるのは、この計画に書いた所だけ。

## Global Constraints

- `CLAUDE.md` の決まりをすべて守る（`three` を import しない場所、`rnd` の引数、文字、素材、`markShared`・`disposeTree`、半透明の絵は `softDot`、`src/mml-fm-audio/` は直さない）
- コイの遊び心地と難しさを変えない。`npm run bot -- 400` のコイの表は、変更前と 1 文字も違わないこと
- 規則の中で、ステージや魚の名前によって分けない。サメのステージのための仕組みは作らない
- 新しい操作（加速ボタンなど）、最後の場面での操作、説明の文は足さない
- 描く量の目安：場面 60 回・10 万面、ジャンプ 60 回・2 万面
- 速さの目標：泳ぐ場面とジャンプが平均 55 コマ/秒以上、切り替わりの停止が 0.3 秒以下
- 各タスクの終わりに `npm test`・`npm run lint`・`npm run build` が通ること。遅い確認は 2 つまで同時に動かす
- コミットは Conventional Commits＋日本語、author は akabee0161、ローカルだけ。GitHub のリポジトリ作成・push・公開は、この計画に含めない

## Review Focus

1. 群れの中で止まっているうちに、群れの方が泳いで離れる → 隠れていない扱いに戻り、サメがまた気づく（Task 2）
2. やられた画面から家へ戻り、別の魚を選ぶ → 前のステージの場面・秒数が残らない（Task 1）
3. コイの記録だけがある保存や、片方だけ壊れた保存 → 正しい方の記録は残り、新しい記録も足せる（Task 1）
4. 選ぶ画面で 2 本の指が両方の魚を押す → 先に離した方だけで始まり、途中で入れ替わらない（Task 7）
5. 前もって用意している途中で、とめる・家へ戻る・描画が途切れる・先に次へ進む → 止まったりエラーになったりせず、作りかけの物が残らない（Task 10）

## File Structure

| ファイル | 役目 |
|---|---|
| `src/stages/tuna.ts` `index.ts`（新） | マグロの設定の表／id から表を引く `STAGES` |
| `src/rules/shoal.ts`（新） | 小魚の群れの中心の位置（計算だけ） |
| `src/places/layout.ts` | 沖の水底の高さと、石・門の配置を足す |
| `src/places/sea.ts` `src/view/shoals.ts`（新） | 沖の海 3 色／小魚 1 匹ずつの描画 |
| `src/models/bend.ts` | 泳ぎの波に「体の硬さ」を足す |
| `src/models/tuna.ts` `shark.ts` `sea-fish-shape.ts` `index.ts`（新） | マグロ、サメ、2 つに共通の形作り、id から模型を作る `makeFish` |
| `src/view/scene-view.ts` `foes.ts`（新） | 場面の描画／敵の描画（泳ぐ・泳ぎ去る・飛ばされる）を分ける |
| `src/finales/finale.ts` `tuna-jump.ts`（新） | 最後の場面の共通の型／ジャンプ |
| `src/view/lobby-view.ts` `src/ui/select.ts` `src/ui/retry.ts` | 2 匹が泳ぐ題の水、2 段の選ぶ画面、家のボタン |
| `src/stopwatch.ts` `src/prepare.ts`（新） | 止まった時間の内訳／前もって少しずつ作る |
| `src/audio/songs.ts` | 新しい曲 2 つと効果音 2 つ |
| `tools/bot.ts` `shots.mjs` | 両方のステージを確かめる |

---

### Task 1: ステージを覚える土台と、家のボタン

**Files:**
- Modify: `src/rules/types.ts` `src/stages/koi.ts` `src/flow.ts` `src/save.ts` `src/ui/retry.ts` `src/style.css` `src/main.ts` `tools/shots.mjs`
- Test: `src/flow.test.ts` `src/save.test.ts`

**Interfaces:**
- Produces:

```ts
export type StageId = 'koi' | 'tuna';                                    // rules/types.ts
export interface StageConfig { id: StageId; name: string; pace: number; scenes: readonly [SceneConfig, SceneConfig, SceneConfig] } // pace: コイを 1 とした速さ
export interface Flow { screen: Screen; stage: StageId; scene: 0 | 1 | 2; seconds: number } // START の stage は 'koi'
// FlowEvent の pick は { type: 'pick'; stage: StageId }
export type Best = Partial<Record<StageId, number>>;                      // save.ts
export function saveBest(storage: () => Storage, stage: StageId, seconds: number): Best;
export function createRetry(onAgain: () => void, onHome: () => void): HTMLElement;
```

- [ ] **Step 1:** 変更前の測定を残す：`npm run bot -- 400 > tools/out/koi-before.txt`
- [ ] **Step 2: 落ちるテストを書く**（今ある `flow.test.ts` の期待値には `stage` を足す）

```ts
it('選んだステージを、終わりの画面まで覚えている');            // pick tuna → next… → finale → end のどこでも stage === 'tuna'
it('やられた画面から quit で選ぶ画面へ戻れる');
it('マグロでやられて戻り、コイを選ぶと、場面 1・0 秒のコイから始まる'); // Review Focus 2
it('コイの記録を残したまま、マグロの記録を足せる');            // '{"koi":60}' に tuna 90 → { koi: 60, tuna: 90 }
it.each([['{"koi":"x","tuna":90}', { tuna: 90 }], ['{"koi":60,"tuna":-1}', { koi: 60 }]])('片方だけ壊れた %s は、もう片方を残す'); // Review Focus 3
it('知らない名前の記録は読まない');                            // '{"shark":5}' → {}
```

- [ ] **Step 3:** `npm test` → FAIL を確かめ、`flow.ts` と `save.ts` を実装して PASS にする。`KOI.pace` は `1`
- [ ] **Step 4:** `createRetry` に家のボタンを足す。↻ の右に、とめる画面の家のボタンと同じ `quiet-button` を使い、`aria-label` は `やめて さかなを えらぶ`、一辺は 48px 以上で ↻ より小さくする。フォーカスは ↻ に当たるままにする
- [ ] **Step 5:** `main.ts` の `KOI.scenes`・記録の `'koi'` を `flow.stage` から引く形に替える。この時点の表は `{ koi: KOI, tuna: KOI }` とし（`tuna` は Task 2 で差し替える）、画面から選べるのはコイだけにしておく。場面の時間は `tick(state, want, dt * stage.pace, rnd)` で進め、クリア時間・描画・芝居には元の `dt` を渡す。指の絵を消す 8 秒は、実際の秒数で数える
- [ ] **Step 6:** `shots.mjs` に台本 `retryHome`（やられる → 家 → 選ぶ画面、↻ と家が横画面でも重ならない）を足す。`npm run build` のあと、`node tools/shot.mjs retryHome` と `flow` が通ること
- [ ] **Step 7:** `npm run bot -- 400` の結果が `tools/out/koi-before.txt` と同じことを `diff` で確かめる
- [ ] **Step 8:** `git commit -m "feat: 遊ぶステージを覚え、やられた画面に家のボタンを付ける"`

### Task 2: 動く隠れ場所とマグロの設定の表

**Files:**
- Create: `src/rules/shoal.ts` `src/stages/tuna.ts` `src/stages/index.ts`
- Modify: `src/rules/types.ts` `src/rules/scene.ts` `src/stages/koi.ts` `src/places/layout.ts` `src/places/index.ts` `src/view/scene-view.ts` `src/main.ts` `tools/bot.ts` `docs/balance.md`
- Test: `src/rules/shoal.test.ts` `src/rules/scene.test.ts` `src/places/layout.test.ts`

**Interfaces:**
- Consumes: Task 1 の `StageConfig`・`StageId`
- Produces:

```ts
export type PlaceId = 'pond' | 'river' | 'basin' | 'morning-sea' | 'day-sea' | 'evening-sea';
export type FishId = 'white-koi' | 'red-koi' | 'tuna' | 'gold-tuna' | 'shark';
// SceneConfig に shoals: number（泳ぎ回る群れの数。コイは 3 場面とも 0）
// StageConfig に fish: { me: FishId; foe: FishId }、foeExit: 'eaten' | 'knocked'
// SceneState に hides: Hide[]（今の隠れ場所。動かない物と群れの両方）
export function shoalsAt(count: number, time: number): Hide[];            // rules/shoal.ts
export function seaGroundHeight(x: number, z: number): number;            // places/layout.ts
export const TUNA: StageConfig;
export const STAGES: Record<StageId, StageConfig>;
```

- [ ] **Step 1: 落ちるテストを書く**

```ts
it('群れの位置は時刻だけで決まり、半径は 2.1');                          // shoalsAt(4, 30) を 2 回 → toEqual
it('600 秒の間、群れは門（16, 0）から 4 以上、始めの自分（0, 0）から 2.1 以上離れている');
it('群れは、どの 1/60 秒でも 0.05 より大きく動かない');
it('群れの中では見失われる。群れが離れると、隠れていない扱いに戻る');     // Review Focus 1：自分の位置を固定し、hidden が true → false
it('新しく始めた場面の群れは、いつも同じ所から始まる');                   // newScene 直後の hides が shoalsAt(4, 0)
it('コイの隠れ場所は、時間がたっても動かない');
// layout.test.ts：沖の 3 つの place で
it('門までの直線に石がない');                                             // 今あるコイのテストと同じ条件
it('門のまわり 6 に、石の中心がない（門の柱を除く）');
it('沖には動かない隠れ場所がない');                                       // hides が []
```

- [ ] **Step 2:** FAIL を確かめて実装する。`shoalsAt` の式は見本 `sea.ts` の `makeShoals` と同じ。ただし規則の時間は 1.3 倍で進むため、見本と同じ速さに見えるよう、時間の係数 0.085 と 0.11 は 0.065 と 0.085 にする。`tick` は毎回 `state.hides = [...layout.hides, ...shoalsAt(config.shoals, state.time)]` を入れ、隠れたかの判定・芝居の描画・`settleActor` は `layout.hides` でなく `state.hides` を読む
- [ ] **Step 3:** 沖の配置を書く。数字は見本の `seaLayout`・`seaGround` と同じ（石 34 個、門と柱はコイと同じ位置）。ただし道の幅は、見本だと大きな石がはみ出すので、コイと同じ「2＋石の大きさ」にする。`makePlace` の沖の 3 つは、Task 4 までのつなぎとして `makePond` を指す（画面からはまだ選べない）
- [ ] **Step 4:** `TUNA` を書く。`name: 'マグロ'`、`pace: 1.3`、`fish: { me: 'tuna', foe: 'shark' }`、`foeExit: 'knocked'`、`tuning` は 3 場面とも `{ warn: 0.7, chase: 5, rest: 2, speed: 1.0, lead: 0.8 }`。`KOI` は `{ me: 'white-koi', foe: 'red-koi' }` と `'eaten'`

| 場面 | kind | place | need | food | foes | shoals | from | to |
|---|---|---|---|---|---|---|---|---|
| 1 | eat | morning-sea | 8 | 14 | 0 | 0 | 0.65 | 0.9 |
| 2 | hide | day-sea | 10 | 18 | 2 | 4 | 0.95 | 1.2 |
| 3 | hunt | evening-sea | 3 | 0 | 3 | 0 | 1.7 | 1.9 |

- [ ] **Step 5:** `bot.ts` を、`npm run bot -- [回数] [koi|tuna]` で選べるようにする。ステージを省くと、コイの表（今と同じ書式）のあとに `マグロ` の見出しと表を出す。規則には `DT * pace` を渡し、秒は実際の秒数で数える
- [ ] **Step 6:** `npm run bot -- 400 koi` と `npm run bot -- 400 tuna` を同時に実行する。合格：コイが `koi-before.txt` と同じ／マグロは全部の組で 400/400 着く／マグロの場面 2 のやり直しが「逃げる < 無視」で、どちらもコイの同じ遊び方より多い。外れたら、まず規則の間違いを疑い、無ければ `speed` を 0.95〜1.05 の間で 0.01 ずつ変えて合わせる
- [ ] **Step 7:** 結果の表を `docs/balance.md` に足し、`git commit -m "feat: 動く隠れ場所とマグロの設定の表を作る"`

### Task 3: マグロとサメの模型

**Files:**
- Create: `src/models/tuna.ts` `src/models/shark.ts` `src/models/sea-fish-shape.ts` `src/models/index.ts`
- Modify: `src/models/bend.ts`
- Test: `src/models/bend.test.ts`

**Interfaces:**
- Consumes: `FishId`（Task 2）、`FishModel`（`models/koi.ts`）
- Produces:

```ts
export const bendUniforms: (stiff?: number) => BendUniforms;   // BendUniforms に uStiff を足す。既定は 0
export function makeTuna(look: 'blue' | 'gold'): FishModel;
export function makeShark(): FishModel;
export function makeFish(id: FishId): FishModel;                // models/index.ts
```

- [ ] **Step 1: 落ちるテストを書く**

```ts
it('硬さ 0 では、波の形がコイのまま');       // x = 1, 0.5, 0, -0.5, -1.2 で、変更前の式を書き写した値と toBeCloseTo(…, 10)
it('硬さ 1 では、体の前 4 割の振れが uAmp の 1 割より小さく、尾の先は 9 割より大きい');
it('硬さが 0.35 のサメの振れは、硬さ 0 と 1 の間');
```

- [ ] **Step 2:** FAIL を確かめ、`bend.ts` の計算とシェーダーの両方に硬さを足す。波の大きさは `mix(.16 - .5d + 1.3d², .03 + .95d³, uStiff)`。PASS を確かめる
- [ ] **Step 3:** 模型を書く。形・色・ひれは見本 `fish.ts` と同じで、硬さはマグロ 1、サメ 0.35。皮の絵は `markShared` で使い回す。影用の材質と、`setOpacity`（自分の半透明、消えるサメ）が両方に効くこと
- [ ] **Step 4:** `?debug` の `window.game` に、模型 1 匹だけを横・上・斜めから見せる `showFish(id)` を足し、台本 `fish` で 5 種類を撮る。見本を `npx vite build docs/prototype-tuna --base ./ --outDir tools/out/tuna-sample` で作って同じ向きを撮り、並べて見比べる。コイの絵が変更前と同じことも見る
- [ ] **Step 5:** `git commit -m "feat: マグロとサメを作る"`

### Task 4: 沖の海と小魚の群れ

**Files:**
- Create: `src/places/sea.ts` `src/view/shoals.ts`
- Modify: `src/places/index.ts`

**Interfaces:**
- Consumes: `seaGroundHeight`、`Hide`（Task 2）、`PlaceView`・`makeFloor` などの共通部品（`places/common.ts`）
- Produces:

```ts
export function makeSea(look: 'morning' | 'day' | 'evening'): (layout: Layout, rnd: Rnd) => PlaceView;
export function makeShoals(count: number, rnd: Rnd): { mesh: THREE.InstancedMesh; update(time: number, hides: readonly Hide[], me: Fish): void };
```

- [ ] **Step 1:** 沖の海を書く。3 色・水面・光の筋・石・水底は見本 `sea.ts` の `LOOKS` と `makeSea` と同じ。`places/index.ts` のつなぎの `makePond` を差し替える
- [ ] **Step 2:** 群れを書く。1 つ 280 匹、よける距離 1.1、動きは見本と同じ。中心は自分で計算せず、渡された `hides` を使う。描く回数は、群れがいくつでも本体と影の 1 回ずつにする
- [ ] **Step 3:** `game.jump` に 4 つ目の引数 `stage: StageId = 'koi'` を足し、台本 `tunaScenes` でマグロの場面 1〜3 を撮る（魚はまだコイ、群れはまだ出ない）。確かめること：3 つの海が一目で違う、エサ・門・光の道が背景に紛れない、夕方の海で赤い「！」が読める
- [ ] **Step 4:** `git commit -m "feat: 沖の海と小魚の群れを作る"`

### Task 5: 場面をステージの魚で描く

**Files:**
- Create: `src/view/foes.ts`
- Modify: `src/view/scene-view.ts` `src/main.ts` `tools/shots.mjs`
- Test: `src/view/foes.test.ts`

**Interfaces:**
- Consumes: `makeFish`、`makeShoals`、`StageConfig.fish`・`foeExit`、`SceneState.hides`
- Produces:

```ts
export function createSceneView(renderer: THREE.WebGLRenderer, stage: StageConfig, first: SceneState, rnd: Rnd): SceneView;
export const KNOCK_SECONDS = 2;                                 // view/foes.ts
/** 体当たりから t 秒後の、ずれ（away の向き）・高さの増え方・回り方・濃さ。描画だけで使う */
export function knockAt(t: number): { push: number; lift: number; spin: number; roll: number; opacity: number };
```

- [ ] **Step 1: 落ちるテストを書く**

```ts
it('体当たりされたサメは、離れ続け、戻ってこない');       // push は 0..2 秒で増える一方
it('始めは濃く、2 秒でちょうど消え、その後も 0 のまま');   // opacity: 0.5 秒で 1、2 秒で 0、10 秒で 0
```

- [ ] **Step 2:** FAIL を確かめて実装する。`push`・`lift` は見本 `swim.ts` の `drawKnocked` の速さを時間で足し合わせた式にし、コマ数で動きが変わらないようにする。回り方と濃さの式は見本と同じ
- [ ] **Step 3:** 敵の描画を `foes.ts` へ移し、`foeExit` が `eaten` ならすぐ消し（今と同じ）、`knocked` なら `knockAt` で飛ばす。`knocked` のときは、始めの 1 秒「！」を出し、画面を 1 回揺らす。当たった印の輪は、どちらのステージでも出す
- [ ] **Step 4:** 自分・小魚・敵を `makeFish(stage.fish…)` に替える。芝居の小魚は、自分と同じ種類を大きさ 0.6 で使う。次の数字は魚の種類ごとに表にして `scene-view.ts` に置く

| | 自分の尾の速さ | 曲がるときの傾き・反り | 隠れたときの濃さ | 敵の大きさの倍率（x・y・z） |
|---|---|---|---|---|
| コイ | 1.1 + 0.35×曲がり | 0.16・0.13 | 0.45 | 1.15・0.9・1.15 |
| マグロ | 2.1 + 0.4×曲がり | 0.28・0.07 | 0.5 | 1・1・1 |

- [ ] **Step 5:** 群れを場面に足す。芝居の間は規則の時間が進まないので群れの中心は動かず、小魚だけが回る
- [ ] **Step 6:** `shots.mjs` の `rescue` `scare` `hidden` `chased` `lost` を両方のステージで撮れるようにし、台本 `knock`（体当たりの 0・0.4・1・2 秒後）を足す。確かめること：群れに入ると小魚がよける、自分の位置を見失わない、群れに隠れた後サメの「？」が出る、最後の 1 匹に当てた直後に門をくぐってもエラーが出ない、描く量が目安に収まる。コイの絵が変わっていないこと
- [ ] **Step 7:** `git commit -m "feat: マグロで泳ぎ、サメを体当たりで追い払えるようにする"`

### Task 6: 金色のマグロのジャンプ

**Files:**
- Create: `src/finales/finale.ts` `src/finales/tuna-jump.ts`
- Modify: `src/rules/types.ts` `src/stages/koi.ts` `src/stages/tuna.ts` `src/finales/koi-falls.ts` `src/main.ts` `tools/shots.mjs`
- Test: `src/finales/tuna-jump.test.ts`

**Interfaces:**
- Consumes: `makeFish('tuna' | 'gold-tuna')`
- Produces:

```ts
export interface Finale { update(dt: number): { flash: number; ended: boolean }; render(): void; resize(): void; skip(): void; dispose(): void; readonly cues: readonly { at: number; effect: EffectId }[] } // finales/finale.ts。cues は鳴らす時刻
// StageConfig に finale: 'falls' | 'jump'
export const JUMP_TIMES = { out: 3.6, flash: 4.9, land: 7.4, end: 13 } as const;
export const LOOP_SECONDS = 4.6;
export function tunaAt(t: number): THREE.Vector3;                // 時刻だけで決まる通り道。y = 0 が水面
export function flashAt(t: number): number;
export function createTunaJump(renderer: THREE.WebGLRenderer, rnd: Rnd): Finale;
```

- [ ] **Step 1: 落ちるテストを書く**

```ts
it('3.6 秒で水の上に出て、7.4 秒で水に戻る');             // 3.5 で y < 0、3.7 で y > 0、7.3 で y > 0、7.5 で y < 0
it('60 秒間、水の上にいる間は、1/60 秒の動きが 0.5 を超えない'); // 次に跳ぶ所へは、水の中にいる間に移る
it('飛び出す 3.6 秒の前後で、場所が跳ばない');
it('4.9 秒だけ真っ白になり、3 秒と 13 秒では白くない');
it('終わりの後も、約 4.6 秒ごとに水の上へ跳ぶ');
```

- [ ] **Step 2:** FAIL を確かめ、見本 `jump.ts` を手本に、海・夕日・雲・しぶき・カメラを小さな関数に分けて書く。通り道と時間割の数字は見本と同じ。雲としぶきは `softDot` を使う
- [ ] **Step 3:** 滝のぼりも `Finale` の新しい型にそろえ、`main.ts` にあった竜の音を `cues`（8.1 秒に `dragon`）へ移す。ジャンプの `cues` は、この時点では 4.9 秒の `dragon` だけ。効果音は `finale` の画面の間だけ鳴らし、⏭ の後と終わりの画面では鳴らさない
- [ ] **Step 4:** `main.ts` は `stage.finale` から `createKoiFalls` か `createTunaJump` を選ぶ
- [ ] **Step 5:** 台本 `jump`・`jumpWide` で 1・3.4・4.2・4.9・6・7.6・10・13・20 秒を撮り、見本と見比べる。縦でも横でも頂上のマグロが画面に収まること、60 回・2 万面以内。滝のぼりの `falls` が前と同じこと
- [ ] **Step 6:** `git commit -m "feat: 夕日へ跳んで金色のマグロになる場面を作る"`

### Task 7: 魚を選ぶ画面

**Files:**
- Modify: `src/ui/select.ts` `src/view/lobby-view.ts` `src/style.css` `src/main.ts` `tools/shots.mjs`
- Test: `src/ui/select.test.ts`（jsdom）

**Interfaces:**
- Consumes: `STAGES`、`Best`、`makeFish`
- Produces: `export function createSelect(best: Best, onPick: (stage: StageId) => void): HTMLElement`

- [ ] **Step 1: 落ちるテストを書く**

```ts
it('ボタンは「コイで あそぶ」「マグロで あそぶ」の順に 2 つ');
it('押した魚の id で onPick を呼ぶ');
it('記録がある魚だけに時間が出る');                                   // { tuna: 63 } → 時計は 1 つで「1:03」
it('両方のボタンを続けて押しても、始まるのは先に離した方だけ');       // Review Focus 4：advance につなぎ、stage が変わらないこと
```

- [ ] **Step 2:** FAIL を確かめて実装する。2 つのボタンで画面全体を半分ずつにし、間にすき間を作らない（縦画面は上下、`orientation: landscape` では左右）。名前と時間は、それぞれの半分の下寄りに置く。音のボタンは右上で、魚のボタンより手前にする
- [ ] **Step 3:** `lobby-view.ts` にマグロを足す。題ではコイだけ、選ぶ画面では 2 匹を、それぞれのボタンの真ん中に見えるよう、カメラの上下（横画面では左右）へずらして泳がせる。向きの判定は `camera.aspect > 1`、題 ↔ 選ぶ画面の移り変わりは今と同じなめらかさにする
- [ ] **Step 4:** `main.ts` でマグロを選べるようにする。`shots.mjs` の `flow`・`wide`・`twoFingers`・`skip`・`memory` を両方のステージで通せるようにし、記録なし・コイだけ・両方の 3 通りの選ぶ画面を、縦 390×760・縦 320×568・横 760×390 で撮る。文字と魚が重ならず、音のボタンを押しても遊びが始まらないこと
- [ ] **Step 5:** 両方のステージを題から終わりの画面までブラウザで通し、`git commit -m "feat: コイとマグロを選べるようにする"`

### Task 8: 新しい曲と効果音

**Files:**
- Modify: `src/audio/songs.ts` `src/rules/types.ts` `src/stages/koi.ts` `src/stages/tuna.ts` `src/finales/tuna-jump.ts` `src/main.ts`
- Test: `src/audio/songs.test.ts`

**Interfaces:**
- Produces:

```ts
export type SongId = 'title' | 'swim' | 'chase' | 'finale' | 'sea' | 'jump';
export type EffectId = 'eat' | 'seen' | 'lost' | 'bite' | 'open' | 'dragon' | 'bump' | 'splash';
// StageConfig に songs: { swim: SongId; chase: SongId; finale: SongId }、foeSound: EffectId
```

- [ ] **Step 1: 落ちるテストを書く**

```ts
it('ループするのは title・swim・chase・sea');
it('sea は 16 小節以上あり、swim よりテンポが速い');
it('jump の山になる小節の頭が、金色に変わる 4.9 秒と 0.05 秒以内で合う'); // 山の小節番号を定数で書く。鳴り始めの 0.05 秒を含む
it('jump の長さは 12〜14 秒');
```

- [ ] **Step 2:** FAIL を確かめて書く。`sea` は長調で、長い音符と広い音程のメロディに、細かく刻む伴奏。`jump` は 4.9 秒まで上がっていき、山で全部の楽器が鳴り、最後は伸ばして終わる。`bump` は低い「ドン」、`splash` は水のはねる音で、どちらも 1 秒以内
- [ ] **Step 3:** 表につなぐ。コイは `swim`・`chase`・`finale` と `eat`、マグロは `sea`・`chase`・`jump` と `bump`。ジャンプの `cues` に、3.6 秒と 7.4 秒の `splash` を足す
- [ ] **Step 4:** `npm run songs` で、新しい 4 つに音割れがなく、大きさが今の曲・効果音とそろっていることを見る。台本 `sound` をマグロでも通す
- [ ] **Step 5:** `git commit -m "feat: 沖の曲とジャンプの曲、新しい効果音を作る"`

### Task 9: 切り替わりで止まる時間を測る

**Files:**
- Create: `src/stopwatch.ts`
- Modify: `src/main.ts` `src/view/scene-view.ts` `src/finales/koi-falls.ts` `src/finales/tuna-jump.ts` `src/places/*.ts` `src/models/*.ts`（絵を作る所に印を付ける） `src/ui/fps-panel.ts` `tools/shots.mjs`
- Test: `src/stopwatch.test.ts`

**Interfaces:**
- Produces:

```ts
export type Part = 'shape' | 'picture' | 'shader';
export interface Stopwatch { time<T>(part: Part, work: () => T): T; take(): Record<Part, number> } // 中で別の part を測ったら、外側から引く。take は合計を返して 0 に戻す
export function createStopwatch(now: () => number): Stopwatch;
```

- [ ] **Step 1:** `createStopwatch` のテスト（`it('中で測った絵の時間は、形の時間に入らない')`・`it('仕事が例外を投げても、測り終える')`）を書き、FAIL → 実装 → PASS
- [ ] **Step 2: 今の停止を測る。** 画面が変わってから 1 秒間でいちばん長いコマの間隔と、その内訳（形・絵・シェーダー）を、`?debug` の表示に `コイ 2 芝居 480ms（形 120・絵 60・シェーダー 300）` の形で出す。シェーダーは `renderer.compile` と最初の 1 回の描画を合わせた時間。台本 `stalls` で両方のステージの全部の切り替わりを表にし、`tools/out/stalls-before.txt` に残す
- [ ] **Step 3:** `?debug` の表示に、両方のステージの全部の切り替わりの内訳を、遊び終わるまで消さずに並べる。終わりの画面で、1 枚の写真に収まること（縦 390×760）
- [ ] **Step 4:** `git commit -m "feat: 画面の切り替わりで止まる時間の内訳を出す"`

### 区切り 1: 音を聴き、iPhone で遊んで測ってもらう

設計書では試聴だけだったが、iPhone での内訳を見てから Task 10 の直し方を決めるため、試遊もここに入れる（依頼者が承認、試してもらう回数は 2 回のまま）。

- [ ] 非公開の Artifact を 2 つ作り、リンクを渡して**止まる**
  - 試聴：曲 2 つと効果音 2 つを 1 つずつ鳴らせるページ。`jump` は、ジャンプの場面と一緒に見られるようにする
  - 試遊：`?debug` の表示を出した状態で、両方のステージを遊べるページ
- [ ] 聞くこと：音はこれでよいか、マグロの難しさ、群れに隠れる遊びが説明なしで分かったか、両方のステージを最後まで遊んだ後の数字の写真
- [ ] 音は、承認された物だけを残す。直しは MIDI の用語で話す
- [ ] 写真の数字を `docs/stalls.md` に書き、内訳で時間の長い物を確かめる。**Task 10 の手順がその内訳に合わない場合**（例：ほとんどがシェーダーなら、形と絵を細かく分けても短くならない）は、直し方を変えた計画を依頼者に見せ、承認を受けてから進む。返事をもらうまで Task 10 を始めない

### Task 10: 切り替わりで止まる時間を短くする

区切り 1 の写真（`docs/stalls.md`）では、止まる時間のほとんどがシェーダーだった。形と絵を細かく分ける元の手順では短くならないため、直し方を変えた（2026-12-25 に依頼者が承認）。題の 0.91 秒は、前もって用意する時間がないので、0.3 秒の目標から外す（同じ日に承認）。

**Files:**
- Create: `src/prepare.ts` `src/view/warmer.ts`
- Modify: `src/main.ts` `src/graphics/dispose.ts` `src/view/scene-view.ts` `src/view/lobby-view.ts` `src/finales/finale.ts` `src/finales/koi-falls.ts` `src/finales/tuna-jump.ts` `tools/shots.mjs`
- Test: `src/prepare.test.ts` `src/view/warmer.test.ts` `src/graphics/dispose.test.ts`

**Interfaces:**
- Consumes: Task 9 の `stalls` の台本と `tools/out/stalls-before.txt`、区切り 1 の `docs/stalls.md`
- Produces:

```ts
export interface Warmable {
  warm(): Promise<unknown>;   // シェーダーを裏で作り始める
  touch(): boolean;           // 部品を 1 つだけ試しに描く。まだ残っていれば true
}
export function createWarmer(renderer, scene, camera): Warmable;   // 場面・題・最後の場面が、これを持つ

export interface Preparer<T> {
  want(jobs: { key: string; make: () => T }[]): void;   // 要る物の一覧。外れた物は片付ける。同じ key は 2 度作らない
  step(): boolean;                                       // 仕事を 1 つだけ進める。残っていれば true
  take(key: string): T | undefined;                      // 作ってあれば渡す。まだなら undefined
}
export function createPreparer<T extends Warmable>(discard: (value: T) => void): Preparer<T>;
```

- [ ] **Step 1:** 選ぶ画面で止まる原因を測って確かめる。マグロのシェーダーでなければ、Step 5 の題の行を見直す
- [ ] **Step 2:** シェーダーを捨てない：`disposeTree` は、形と絵は今までどおり片付け、材質（シェーダーを持つ物）は片付けない。落ちるテストを先に書く
- [ ] **Step 3:** `prepare.ts` を、落ちるテストから作る

```ts
it('step 1 回で進むのは 1 つだけ。作る → warm → 終わるのを待つ → touch の順');
it('作った後なら、warm の途中でも take で渡す。あとから touch も discard もしない');   // Review Focus 5
it('作る前に take すると undefined で、あとから作らない');
it('一覧から外れた物は discard する。warm の途中なら、終わっても touch しない');       // Review Focus 5
it('作る途中で例外が出たら忘れ、take は undefined。warm や touch の失敗でも物は渡せる');
it('同じ key を続けて頼んでも、作るのは 1 回');
```

- [ ] **Step 4:** `warmer.ts` を、落ちるテストから作る。1 回に描くのは 1 つだけ、隠れている物も描く、明かりは全部そろえる、終わったら見え方の設定を元に戻す
- [ ] **Step 5:** `main.ts` につなぐ。仕事は 3 コマに 1 つ、画面に入って 1 秒たってから、描く直前に進める（`touch` の絵は、同じコマの本番の絵で上書きされる）。助ける芝居の小魚は、場面と一緒に作る

| 今の画面 | 用意する物 |
|---|---|
| 題・選ぶ | 選ぶ画面のマグロ、コイの場面 1、マグロの場面 1 |
| 場面 1・2（芝居と遊び） | 次の場面 |
| 場面 3（芝居と遊び） | そのステージの最後の場面 |
| やられた・とめる | 次の場面の用意を残す（同じ場面は、シェーダーを使い回すので前もって作らない） |

  - 画面が裏に回る・描画が途切れる間は進めない。描画が戻ったら用意をやり直す。使う前に `resize` を呼ぶ
- [ ] **Step 6:** 台本 `prepare` を足す。用意の途中で、とめる・家・別の魚・すぐ次の場面・`WEBGL_lose_context` をそれぞれ行い、エラーが出ず、次の画面が正しく描けること。用意した場面へ移るときに、新しいシェーダーが 1 つも作られないこと。`memory` を両方のステージの 10 周で通し、2 周目と 10 周目で形・絵・シェーダーの数が同じこと
- [ ] **Step 7:** `stalls` をもう一度測り、前後の表を `docs/stalls.md` に書く。合格：どの切り替わりも前より長くならず、用意した場面の「形」と「絵」がほぼ 0。遊んでいる間の平均コマ/秒が、用意を切ったときより 5% を超えて落ちない。サーバーの 3D は CPU で描いているので、0.3 秒の合否は iPhone で決める
- [ ] **Step 8:** `git commit -m "perf: 次の場面のシェーダーを前もって作り、使い回す"`

### Task 11: 仕上げと記録

**Files:**
- Modify: `README.md` `CLAUDE.md` `HANDOVER.md` `ISSUES.md` `docs/balance.md`

- [ ] **Step 1:** 全部を確かめる（独立した物は 2 つずつ同時に）：`npm test`・`npm run lint`・`npm run build`・`npm run bot -- 400`・`node tools/shot.mjs` の全台本。コイの bot の表が `koi-before.txt` と同じこと
- [ ] **Step 2:** README（2 つのステージ、構成、測った数字）、CLAUDE.md（沖とジャンプの描く量の目安、前もって用意する決まり）、ISSUES.md（片付いた行を消し、残りを足す）、HANDOVER.md の `## 進捗` を直す。設計書は書き換えない
- [ ] **Step 3:** `git commit -m "docs: マグロのステージを README と引き継ぎに書く"`
- [ ] **Step 4:** ブランチ全体のレビューを受け、Minor も含めて直す

### 区切り 2: 完成版を iPhone で遊んでもらう

- [ ] 試遊のページを非公開の Artifact で更新し、リンクを渡して**止まる**。聞くこと：マグロの難しさ、群れに隠れる遊びが説明なしで分かったか、画面左下の数字（コマ/秒と停止）の写真
- [ ] 0.3 秒を超えて残った切り替わりは、数字と理由を添えて報告し、直すかどうかを決めてもらう
