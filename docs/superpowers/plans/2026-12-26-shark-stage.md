# めざせ オオモノ 段階 3「サメのステージ」Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 魚を選ぶ画面からサメを選び、青い谷・沈没船・光る深海を泳いで、メガロドンになるところまで遊べるようにする。

**Architecture:** マグロのときに作った「仕組みは 1 つ、違いは `StageConfig` の表」の続き。自分の魚を場面ごとの表に移し、海 3 つ・魚 4 匹・最後の場面 1 つを、今ある差し込み口（`places/index.ts`・`models/index.ts`・`main.ts` の `FINALES`）に足す。泳ぎ・敵・隠れる・門の計算は変えない。

**Tech Stack:** TypeScript 5.6、Vite 7、Vitest 5、Biome 1.9、Three.js 0.187.0、mml-fm-audio（写し）

**Spec:** `docs/superpowers/specs/2026-12-26-shark-stage-design.md`（2026-12-26 に承認済み）

**手本:** `docs/prototype-shark/`（承認済みの見本）。形・色・動きの数字の出どころ。読める名前と小さな関数に書き直し、見本のファイルは import しない。見本から変えるのは、この計画に書いた所だけ。

## Global Constraints

- `CLAUDE.md` の決まりをすべて守る（`three` を import しない場所、`rnd` の引数、文字、素材、`markShared`・`disposeTree`、材質の `dispose` を呼ばない、始めに作って `visible` で隠す、半透明の絵は `softDot`、`src/mml-fm-audio/` は直さない）
- コイとマグロの遊び心地と難しさを変えない。`npm run bot -- 400 koi` と `400 tuna` の表は、変更前と 1 文字も違わないこと
- 規則の中で、ステージや魚の名前によって分けない
- 新しい操作、最後の場面での操作、ステージの鍵、説明の文は足さない
- 描く量の目安：場面 60 回・10 万面、最後の場面 60 回・6 万面
- 速さの目標：泳ぐ場面と最後の場面が平均 55 コマ/秒以上、題を除く切り替わりの停止が 0.3 秒以下（iPhone で決める）
- 各タスクの終わりに `npm test`・`npm run lint`・`npm run build` が通ること。遅い確認は 2 つまで同時に動かす。`memory` の台本と `lost`、`sound`・`stalls` とほかの台本は、同時に動かさない
- コミットは Conventional Commits＋日本語、author は akabee0161、`feat/shark-stage` にローカルだけ。push・PR・公開は、この計画に含めない

## Review Focus

1. 始めの芝居で子どもが岩の門に入る → 自分ではなく、その子どもの上の岩が透ける。透けないと「隠れて助かった」が見えない（Task 3・4）
2. コイとマグロの記録だけがある保存、`shark` だけ壊れた保存 → 正しい記録は残り、サメの記録も足せる（Task 5）
3. 最後の場面を、骨をくぐる前に ⏭ で飛ばす → すぐメガロドンが画面の中にいて、その後 5 分たっても画面の外へ出たままにならない（Task 6）
4. サメの場面 3 でやられて家へ戻り、マグロを選ぶ → 敵は前と同じ灰色のサメで、サメのステージの魚や海が残らない（Task 5）
5. 選ぶ画面に着いてすぐ、用意が済む前にサメを選ぶ。用意の途中で描画を取り上げられる → エラーも作りかけの物もなく始まる（Task 5）

## File Structure

| ファイル | 役目 |
|---|---|
| `src/models/blue-shark.ts`（新） | 自分の青いサメ。子どもと、大きいサメ |
| `src/models/orca.ts` `megalodon.ts`（新） | シャチ／メガロドン（口が開く） |
| `src/models/shark-skin.ts`（新） | えら・口・歯を描いた皮。青いサメとメガロドンで使う |
| `src/stages/shark.ts`（新） | サメの設定の表 |
| `src/places/layout.ts` | 岩の門・沈没船の位置と、深い海の石・隠れ場所・水底の高さ |
| `src/places/deep.ts` `glowing.ts` `arches.ts` `ship.ts`（新） | 深い海 3 色／光る枝とクラゲ／岩の門／沈没船 |
| `src/view/scene-view.ts` `foes.ts` `lobby-view.ts` | 場面ごとの自分の魚、シャチの泳ぎ方、3 匹の選ぶ画面 |
| `src/finales/megalodon.ts`（新） | あごの骨をくぐり、メガロドンになる場面 |
| `src/ui/select.ts` `src/save.ts` `src/main.ts` | 3 段の選ぶ画面、記録、前もっての用意 |
| `src/audio/songs.ts` | 新しい曲 2 つと声 1 つ |
| `tools/bot.ts` `shots.mjs` | 3 つのステージを確かめる |

---

### Task 1: 4 匹の模型

**Files:**
- Create: `src/models/shark-skin.ts` `src/models/blue-shark.ts` `src/models/orca.ts` `src/models/megalodon.ts`
- Modify: `src/rules/types.ts`（`FishId`） `src/models/index.ts` `src/view/scene-view.ts`・`src/view/foes.ts`（`LOOKS` の行） `tools/shots.mjs`

**Interfaces:**
- Produces:

```ts
export type FishId = 'white-koi' | 'red-koi' | 'tuna' | 'gold-tuna' | 'shark' | 'kid-shark' | 'big-shark' | 'orca' | 'megalodon'; // 'shark' はマグロの敵の灰色のサメのまま
export function sharkSkin(rows: Rows, teeth: number, marks?: Marks): THREE.CanvasTexture;   // models/shark-skin.ts
export function makeBlueShark(look: 'kid' | 'big'): FishModel;                            // models/blue-shark.ts
export function makeOrca(): FishModel;
export interface Megalodon extends FishModel { setMouth(open: number): void }             // 0（閉じる）〜1
export function makeMegalodon(): Megalodon;
```

- [ ] **Step 1:** 変更前の測定と絵を残す。`npm run bot -- 400 koi > tools/out/koi-before.txt` と `npm run bot -- 400 tuna > tools/out/tuna-before.txt` を同時に動かす。続けて `npm run build` のあと `node tools/shot.mjs fish scenes tunaScenes` を撮り、絵を `tools/out/before/` へ写す
- [ ] **Step 2:** 模型を書く。形・色・ひれ・目・歯・きずの数字は、見本 `fish.ts` の `KID`・`BIG`・`ORCA`・`MEGA` と同じ。皮の絵は、今のサメ（`shark.ts`）と同じやり方で `markShared` を付けて使い回す。シャチは、泳ぎの波が左右のずれなので、形を X 軸で寝かせて波を付け、外側で起こす（見本 `makeOrca` と同じ）。`setPose` の `turn` は、シャチでは使わない
- [ ] **Step 3:** 泳ぎ方の表に足す。自分（`scene-view.ts`）の `kid-shark`・`big-shark` は `beats 1.5・moreBeats 0.4・lean 0.28・bend 0.07・amp 0.2・hidden 0.5`。敵（`foes.ts`）の `orca` は `SEA_LOOK` の `scale` だけを `[1.06, 1.06, 1.06]` にした物（見本の大きさ 2 と 1.35 に合わせる）。ほかの組み合わせは画面に出ないので、`SEA_LOOK` をそのまま使う
- [ ] **Step 4:** 台本 `fish` に 4 匹を足し、横・斜め・上から撮る。見本を `npx vite build docs/prototype-shark --base ./ --outDir "$PWD/tools/out/shark" --emptyOutDir` で作って同じ向きを撮り、並べて見比べる。今ある 5 匹の絵が `before/` と同じことも見る
- [ ] **Step 5:** `git commit -m "feat: 青いサメとシャチとメガロドンを作る"`

### Task 2: 設定の表と、深い海の配置

**Files:**
- Create: `src/stages/shark.ts`
- Modify: `src/rules/types.ts` `src/stages/koi.ts` `src/stages/tuna.ts` `src/stages/index.ts` `src/places/layout.ts` `src/places/index.ts` `src/view/scene-view.ts` `src/view/foes.ts` `tools/bot.ts` `docs/balance.md`
- Test: `src/places/layout.test.ts`

**Interfaces:**
- Consumes: `FishId`（Task 1）、`rescueAt`・`RESCUE_SECONDS`（`rules/intro.ts`）
- Produces:

```ts
export type StageId = 'koi' | 'tuna' | 'shark';
export type PlaceId = /* 今ある 6 つ */ | 'valley' | 'wreck' | 'abyss';
// SceneConfig に me: FishId（その場面の自分）。StageConfig の fish: { me, foe } は消し、foe: FishId にする
export const SHARK: StageConfig;                                   // stages/shark.ts
// places/layout.ts
export function deepGroundHeight(x: number, z: number): number;
export const ARCHES: readonly { x: number; z: number; turn: number }[];
export const SHIP: { x: number; z: number; turn: number; bow: number; stern: number; half: number; wide: number };
export function shipToWorld(x: number, z: number): { x: number; z: number };
```

- [ ] **Step 1: 落ちるテストを書く**（`layout.test.ts`。`seeded(1)`〜`seeded(20)` の 20 通りで調べる）

```ts
describe.each(['valley', 'wreck', 'abyss'] as const)
  it('門までの直線に石がない');                              // 今ある池・沖のテストと同じ条件
  it('門のまわり 6 に、石の中心がない（門の柱を除く）');       // rocksToDraw が 34 個
it('谷と深海には、隠れ場所がない');
it('沈没船には、岩の門 4 つと、船の前後 2 つの順に隠れ場所がある'); // r は 1.9 ×4、2.2 ×2
it('岩の門の柱と船の横腹は、当たりはあるが石としては描かない');     // rocks は 34 + 2 + 8 + 16 個
it('どの隠れ場所にも、横から入れる道がある');                    // 隠れ場所の真ん中から 16 方向へ高さ 1.5 で 3 進む線のうち、石との間が 0.4 以上ある物が 1 本以上
it('助かる芝居の通り道が、石に当たらない');                      // 300 通り。t = 0〜4 を 0.05 刻みで rescueAt(t, hides[0])。子どもは半径 0.25、シャチは 0.6 の玉とし、どの石とも離れている
```

- [ ] **Step 2:** FAIL を確かめて配置を書く。数字は見本 `deep.ts` の `deepGround`・`ARCHES`・`SHIP`・`deepLayout` と同じ。見本から変えるのは、ばらまく石を、芝居の通り道（子どもとシャチの x・z）から「石の大きさ＋1」以内に置かないことだけ。船の横腹の高さは 0.9、半径は 0.5
- [ ] **Step 3:** `KOI` と `TUNA` を新しい形に直す（`me` は 3 場面とも今と同じ魚）。`SHARK` を書く。`name: 'サメ'`、`pace: 1.2`、`foe: 'orca'`、`foeExit: 'knocked'`、`foeSound: 'bump'`、`tuning` は 3 場面とも `{ warn: 0.6, chase: 5, rest: 2, speed: 0.95, lead: 0.8 }`。曲と最後の場面は、Task 6・7 までのつなぎとして `sea`・`chase`・`jump` と `'jump'`

| 場面 | kind | place | me | need | food | foes | shoals | from | to |
|---|---|---|---|---|---|---|---|---|---|
| 1 | eat | valley | kid-shark | 8 | 14 | 0 | 0 | 0.65 | 0.9 |
| 2 | hide | wreck | kid-shark | 10 | 18 | 3 | 0 | 0.95 | 1.2 |
| 3 | hunt | abyss | big-shark | 3 | 0 | 3 | 0 | 1.8 | 2 |

- [ ] **Step 4:** 描画は、自分と芝居の子どもを `makeFish(config.me)`、敵を `makeFish(stage.foe)` に替える。`makePlace` の新しい 3 つは、Task 3 までのつなぎとして `makeSea('day')` を指す。画面からは、まだサメを選べない
- [ ] **Step 5:** `bot.ts` でサメも選べるようにし、ステージを省いたときは 3 つとも出す。`scene=2` で場面を 1 つに絞り、`seed=101` で乱数の種を替えられるようにする。どちらも無いときの結果は、今と同じにする
- [ ] **Step 6:** 測る。`npm run bot -- 400 koi`・`400 tuna`・`400 shark` のあと、`npm run bot -- 1000 shark scene=2 seed=101` と `seed=202` を同時に動かして足す（合わせて 2000 回）。合格：
  - コイとマグロは、`diff` で `koi-before.txt`・`tuna-before.txt` と同じ
  - サメは、全部の組で必ず着く
  - サメの場面 2（2000 回）は、「逃げる」のやり直しが「無視」より少なく、「逃げる」は 81、「無視」は 130（マグロ）より多い
- [ ] **Step 7:** 外れたら、まず配置の間違いを疑う。無ければ `speed` を 0.90〜1.00 の間で 0.01 ずつ、次に `chase` を 4.5〜5.5 の間で 0.25 ずつ動かす。選んだ設定は、選ぶときに使っていない種で 2000 回測り直してから採用する。どれも合わなければ、数字を添えて依頼者に聞く
- [ ] **Step 8:** 結果の表を `docs/balance.md` に足し、`git commit -m "feat: サメの設定の表と深い海の配置を作る"`

### Task 3: 深い海の景色

**Files:**
- Create: `src/places/deep.ts` `src/places/glowing.ts` `src/places/arches.ts` `src/places/ship.ts`
- Modify: `src/places/common.ts`（`PlaceView`） `src/places/index.ts` `src/places/sea.ts` `pond.ts` `river.ts` `basin.ts`（`fog`） `src/view/scene-view.ts` `src/view/lobby-view.ts` `tools/shots.mjs`

**Interfaces:**
- Consumes: `ARCHES`・`SHIP`・`shipToWorld`・`deepGroundHeight`（Task 2）
- Produces:

```ts
// PlaceView に fog: { near: number; far: number } を足す（今ある 6 つは 15・46、深い海は 13・44）
// PlaceView.update(time, center, hider?: { x: number; z: number })：hider は隠れ場所に入る魚。省くと center
export function makeDeep(look: 'valley' | 'wreck' | 'abyss'): (layout: Layout, rnd: Rnd) => PlaceView;
export function makeArches(colors: readonly string[]): { root: THREE.Group; fade(hider: { x: number; z: number }, dt: number): void };
export function makeShip(rnd: Rnd, dot: THREE.Texture): { root: THREE.Group; fade(isHiding: boolean, dt: number): void };
export function makeGlowers(colors: readonly string[], layout: Layout, dot: THREE.Texture, rnd: Rnd): { root: THREE.Group; update(time: number): void };
export function makeJellies(count: number, colors: readonly string[], rnd: Rnd): { mesh: THREE.InstancedMesh; update(time: number, center: { x: number; z: number }): void };
```

- [ ] **Step 1:** 霧の濃さを `PlaceView` から読む形に替え、`scenes`・`tunaScenes` の絵が `before/` と同じことを見る
- [ ] **Step 2:** 3 つの海を書く。色・明かり・光の筋・光る枝・クラゲの数は、見本 `deep.ts` の `LOOKS` と `makeDeep` と同じ。水面は出さない。`places/index.ts` のつなぎの `makeSea('day')` を差し替える
- [ ] **Step 3:** 岩の門と船を書く。透ける濃さは、門の上の岩が 0.28、船室が 0.22。見本はコマごとに 0.15 ずつ近づけていて、速さがコマ数で変わるので、`1 - Math.exp(-9.75 * dt)` ずつにする。`dt` は `update` に渡る `time` の、前回との差。透ける材質は、始めから `transparent: true` にして、シェーダーを作り直さない
- [ ] **Step 4:** 描く量を目安に収める。次の順に行い、収まった所で止める。止めた所を README の描く量の表に書く
  1. 岩の門の柱と足元の石を、4 つ分まとめて 1 つの形にする（色は頂点の色）。船の窓も、5 枚で 1 つの形にする
  2. クラゲのかさを 14×7 から 10×5、光る枝の筒を 6×3 から 5×1 に下げる
  3. シャチの体の輪切りを 54 から 36 に下げる
  4. 残りの面が多い順に細かさを下げ、見本と並べて、違いが分からない所で止める
- [ ] **Step 5:** 台本 `sharkScenes` を足す（`tunaScenes` と同じ形で、場面 1〜3 と、門と船の中に入った所）。確かめること：3 つの海が一目で違う、エサ・門・光の道が背景に紛れない、暗い海で赤い「！」が読める、門と船の中で自分が見える、クラゲがカメラをふさがない、場面 2 と 3 が 60 回・10 万面以下
- [ ] **Step 6:** `git commit -m "feat: 青い谷と沈没船と光る深海を作る"`

### Task 4: サメで泳ぎ、隠れ、シャチを追い払う

**Files:**
- Modify: `src/view/scene-view.ts` `src/view/foes.ts` `tools/shots.mjs`

**Interfaces:**
- Consumes: `PlaceView.update` の `hider`（Task 3）

- [ ] **Step 1:** `drawCommon` の `dodged` を、群れがよける相手と、景色に渡す `hider` の両方に使う。名前は `hider` に変える。芝居の間は追われる子ども、泳いでいる間は自分になる
- [ ] **Step 2:** 体当たりでシャチが回って見えるかを確かめる。シャチの波は寝かせた内側に付いているので、外側の `root` の `rotation` の順（`YZX`）を、ほかの魚と同じにしておく
- [ ] **Step 3:** 台本 `rescue`・`scare`・`hidden`・`chased`・`knock`・`gate` を、サメでも撮れるようにする。確かめること：
  - 芝居で、岩の門に入った子どもが、上の岩の下から透けて見える（Review Focus 1）
  - 芝居のシャチが船や岩に重ならず、「！」と「？」が読める
  - 場面 2 で門・船の前・船の後ろの 3 か所に入ると、自分が半透明になり、シャチの「？」が出る
  - 飛ばされたシャチが 2 秒で消え、最後の 1 匹に当てた直後に門をくぐってもエラーが出ない
  - 芝居の間も 60 回・10 万面以下
- [ ] **Step 4:** コイとマグロの同じ台本の絵が、変更前と同じことを見る
- [ ] **Step 5:** `git commit -m "feat: サメで泳ぎ、シャチを体当たりで追い払えるようにする"`

### Task 5: 3 匹から選ぶ画面と記録

**Files:**
- Modify: `src/ui/select.ts` `src/style.css` `src/save.ts` `src/view/lobby-view.ts` `src/main.ts` `tools/shots.mjs`
- Test: `src/ui/select.test.ts` `src/save.test.ts`

**Interfaces:**
- Consumes: `STAGES.shark`（Task 2）、`makeFish('big-shark')`（Task 1）

- [ ] **Step 1: 落ちるテストを書く**

```ts
it('ボタンは「コイで あそぶ」「マグロで あそぶ」「サメで あそぶ」の順に 3 つ');
it('押した魚の id で onPick を呼ぶ');                                  // [['koi'], ['tuna'], ['shark']]
it('記録がある魚だけに時間が出る');                                    // { shark: 63 } → ['コイ', 'マグロ', 'サメ1:03']
it('コイとマグロの記録を残したまま、サメの記録を足せる');                // {"koi":60,"tuna":90} に shark 120（Review Focus 2）
it('サメの記録だけが壊れていても、ほかは残す');                        // {"koi":60,"tuna":90,"shark":"x"} → { koi: 60, tuna: 90 }
it('知らない名前の記録は読まない');                                    // 今ある例の "shark" を "whale" に替える
```

- [ ] **Step 2:** FAIL を確かめて実装する。クラス名 `half` は、もう半分ではないので `slot` に変える。3 つで画面を等分し、すき間を作らない（縦画面は上下、横画面は左右）
- [ ] **Step 3:** `lobby-view.ts` に大きいサメを足す。題ではコイだけ。選ぶ画面では、3 匹がそれぞれのボタンの中に、名前の札に隠れずに収まるよう、`APART` の位置とカメラの距離を決め直す。サメもマグロと同じ動きで泳いで入ってくる。3 匹とも同じ円の上を同じ向きに泳がせる
- [ ] **Step 4:** `main.ts` の用意に、サメの場面 1 を足す（順は、選ぶ画面の魚 → コイ → マグロ → サメ）
- [ ] **Step 5:** `shots.mjs` の `onBothStages` を `onEveryStage` にして、サメを足す。`playThrough` は、魚の並び順からボタンを選ぶ。`select` は、記録なし・コイだけ・3 つとも、の 3 通りを縦 390×760・縦 320×568・横 760×390 で撮り、3 つのボタンの面積の合計が画面と同じことと、どのボタンも一辺 48px 以上あることを見る。台本 `memoryShark` を足し、`prepareCut` と `lost` でサメも通す
- [ ] **Step 6:** 台本 `backToTuna` を足す。サメの場面 3 でやられる → 家 → マグロを選ぶ → 場面 2 で、`flow().stage` が `tuna`、秒数が 0 から、敵が灰色のサメ（Review Focus 4）。絵でも見る
- [ ] **Step 7:** 選ぶ画面に着いて 1 コマ目にサメを押す場合と、用意の途中で描画を取り上げて戻した後にサメを押す場合が、エラーなしで始まること（Review Focus 5。`prepareCut` に入れる）
- [ ] **Step 8:** `flow`・`wide`・`select`・`backToTuna`・`prepare`・`prepareCut`、別に `memoryShark`、別に `lost` を通す。選ぶ画面が 60 回・8 万面以下のこと。`git commit -m "feat: サメを選べるようにする"`

### Task 6: メガロドンになる場面

**Files:**
- Create: `src/finales/megalodon.ts`
- Modify: `src/rules/types.ts` `src/stages/shark.ts` `src/main.ts` `tools/shots.mjs`
- Test: `src/finales/megalodon.test.ts`

**Interfaces:**
- Consumes: `makeFish('big-shark' | 'orca')`・`makeMegalodon`（Task 1）、`makeShip`（Task 3）、`Finale`・`createWarmer`・`makePuffs`
- Produces:

```ts
// StageConfig の finale は 'falls' | 'jump' | 'awake'
export const AWAKE_TIMES = { flash: 4.6, end: 14 } as const;
export const EYE: THREE.Vector3;                     // 変わった後のカメラ (0, 3.2, -27)
export function diveAt(t: number): THREE.Vector3;    // 骨へ下りる大きいサメ
export function megalodonAt(t: number): THREE.Vector3;
export function mouthAt(t: number): number;          // 0〜1
export function flashAt(t: number): number;
export function createAwake(renderer: THREE.WebGLRenderer, rnd: Rnd): Finale;
```

- [ ] **Step 1: 落ちるテストを書く**

```ts
it('4.6 秒に、サメもメガロドンも、あごの骨の真ん中（0, 3.6, 0）にいる');
it('4.6 秒だけ真っ白になり、4 秒と 6 秒では白くない');          // flashAt(4.6) は 1、ほかは 0
it('5 分間、メガロドンの 1/60 秒の動きが 0.25 を超えない');
it('5 分間、カメラから 9〜34 の間を泳ぎ、水底より上にいる');     // EYE からの距離、y は 3.5 以上
it('口は、近づく 6.2〜7.2 秒に大きく開き、通り過ぎた後は閉じぎみ'); // 0.95 以上／9 秒より後は 0.2 以下
```

- [ ] **Step 2:** FAIL を確かめ、見本 `awake.ts` を手本に、海・骨・泡と光・魚の動き・カメラを小さな関数に分けて書く。通り道と時間割の数字は見本と同じ。船は `places/ship.ts` の `makeShip`、水底は `makeFloor` を使う
- [ ] **Step 3:** `skip()` は時刻を 14 秒に進め、カメラの向きをその場で合わせる。見本の「少しずつ追う」向きのままだと、飛ばした後にカメラが大きく振れる（Review Focus 3）
- [ ] **Step 4:** `main.ts` の `FINALES` に `awake: createAwake` を足し、`SHARK.finale` を `'awake'` にする。`cues` は、この時点では 4.6 秒の `dragon` だけ
- [ ] **Step 5:** 台本 `awake`・`awakeWide` で 1・3・4.5・4.7・5.5・6.5・8・10・14・20・60 秒と、2 秒で ⏭ を押した直後と 0.5 秒後を撮り、見本と見比べる。縦でも横でもメガロドンが画面に入っていること、逃げるシャチと「！」が見えること、60 回・6 万面以内
- [ ] **Step 6:** `flow`・`memoryShark` をもう一度通し、`git commit -m "feat: あごの骨をくぐってメガロドンになる場面を作る"`

### 区切り 1: iPhone で速さを見てもらう

設計書の「海の景色ができた所で、曲を作る前に一度測る」。最後の場面まで入れておくと、サメのステージの全部を 1 回で測れる。

- [ ] `?debug` の表示を出した試遊のページを、非公開の Artifact で作り、リンクを渡して**止まる**。サメの曲はまだつなぎの物だと伝える
- [ ] 聞くこと：サメを最後まで遊んだ後の、終わりの画面の写真（数字の表が入る）。シャチの手ごわさ。岩の門と船に隠れられると分かったか
- [ ] 数字を `docs/stalls.md` に足す。55 コマ/秒に届かない場面があれば、面と描く回数の多い物から減らし、もう一度測ってもらう。0.3 秒を超えた切り替わりは、内訳を見て原因を確かめ、直し方を依頼者に見せてから進む
- [ ] 手ごわさを変えるときは、Task 2 の Step 6・7 と同じ測り方で決める

### Task 7: 新しい曲とメガロドンの声

**Files:**
- Modify: `src/audio/songs.ts` `src/stages/shark.ts` `src/finales/megalodon.ts` `tools/shots.mjs`
- Test: `src/audio/songs.test.ts`

**Interfaces:**
- Consumes: `AWAKE_TIMES`（Task 6）
- Produces: `SongId` に `'deep' | 'awake'`、`EffectId` に `'roar'`

- [ ] **Step 1: 落ちるテストを書く**

```ts
it('ループするのは title・swim・chase・sea・deep');
it('deep は 16 小節以上あり、swim よりテンポが遅い');
it('awake の山になる小節の頭が、メガロドンに変わる 4.6 秒と 0.05 秒以内で合う'); // 鳴り始めの 0.05 秒を含む
it('awake の長さは 13〜15 秒');
it('roar は 2 秒以内');
```

- [ ] **Step 2:** FAIL を確かめて書く。`deep` は低めの音域で、間の広いメロディと、ゆっくり揺れる伴奏。ふしぎな感じにとどめ、怖くしすぎない。`awake` は 4.6 秒まで低い所から上がっていき、山で全部の楽器が鳴り、最後は伸ばして終わる。`roar` は低くうなって下がる声
- [ ] **Step 3:** 表につなぐ。`SHARK.songs` は `{ swim: 'deep', chase: 'chase', finale: 'awake' }`。`cues` は、4.6 秒の `dragon` と、口が開き始める 5.7 秒の `roar`
- [ ] **Step 4:** `npm run songs` で、新しい 3 つに音割れがなく、大きさが今の曲・効果音とそろっていることを見る。台本 `sound` をサメでも通す
- [ ] **Step 5:** `git commit -m "feat: 深い海の曲とメガロドンの曲と声を作る"`

### 区切り 2: 音を聴いてもらう

- [ ] 非公開の Artifact で、曲 2 つと声 1 つを 1 つずつ鳴らせるページを作り、リンクを渡して**止まる**。`awake` と `roar` は、最後の場面と一緒に見られるようにする
- [ ] 承認された物だけを残す。直しは MIDI の用語で話す

### Task 8: 仕上げと記録

**Files:**
- Modify: `README.md` `CLAUDE.md` `HANDOVER.md` `ISSUES.md` `docs/balance.md` `docs/stalls.md` `.coderabbit.yaml`

- [ ] **Step 1:** 台本 `stalls` にサメを足して測り、`docs/stalls.md` に書く。用意した場面の「形」と「絵」がほぼ 0 で、コイとマグロの切り替わりが前より長くなっていないこと
- [ ] **Step 2:** 全部を確かめる（独立した物は 2 つずつ同時に）：`npm test`・`npm run lint`・`npm run build`・`npm run bot -- 400`・`shot.mjs` の全台本。コイとマグロの表が変更前と同じこと
- [ ] **Step 3:** README（3 つのステージの表、構成、コマンド、描く量）、CLAUDE.md（深い海と最後の場面の描く量の目安、台本 `memoryShark`、`bot` の `scene=`・`seed=`）、ISSUES.md、HANDOVER.md の `## 進捗` を直す。設計書は書き換えない
- [ ] **Step 4:** `.coderabbit.yaml` の `!**/*.test.ts` の行と、その説明の行を消す。HANDOVER の同じ約束の行も消す
- [ ] **Step 5:** `git commit -m "docs: サメのステージを README と引き継ぎに書く"`
- [ ] **Step 6:** ブランチ全体のレビューを受け、Minor も含めて直す

### 区切り 3: 完成版を iPhone で遊んでもらう

- [ ] 試遊のページを更新し、リンクを渡して**止まる**。聞くこと：サメの難しさ、最後の場面と音の合い方、終わりの画面の数字の写真
- [ ] 直しが済んだら、push と PR は依頼者の合図を待つ
