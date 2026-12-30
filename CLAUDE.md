# めざせ オオモノ

紹介は `README.md`、遊び方・コマンド・構成は `docs/development.md`、今の状況は `HANDOVER.md`、残っている課題は `ISSUES.md`。
設計の理由は `docs/superpowers/`（書いた時点の記録なので、あとから直さない）。

## コードの決まり

- `src/rules/`・`src/stages/`・`src/places/layout.ts`・`src/flow.ts` は `three` を import しない。乱数は引数 `rnd` で受け取る
- ステージごとの違いは `src/stages/` の表に書き、規則の中で魚の名前によって分けない
- まだ作ると決まっていないステージのための仕組みを、先に入れない
- 向き: h=0 が +x、右へ曲がると h が減る。上が +y。魚の模型は鼻先が +x
- `three` の版は固定する。上げるときは、`public/three-LICENSE.txt` も新しい版のものに替える
- `src/mml-fm-audio/` は直さない。本体のリポジトリで直して、コピーし直す
- 場面を離れるときは、形と絵を `disposeTree` で片付ける。使い回す物は `markShared` で印を付ける。材質の `dispose` は呼ばない（シェーダーも捨てられ、次の場面で作り直して画面が止まる）
- 場面で使う物は、途中から出る物も、始めに作って `visible` で隠しておく。後から作ると、前もっての用意（`src/prepare.ts`・`src/view/warmer.ts`）から漏れて、出た瞬間に止まる。後から変わる背景の絵は `createWarmer` の `later` に渡す

## 見た目と素材の決まり

- 画面に出す文字は、題・魚の名前・クリア時間・エラーの知らせだけ。ひらがなとカタカナで書く
- ボタンは絵で示し、日本語の `aria-label` を付ける
- 外の素材（画像・モデル・音・フォント）と、費用のかかる生成は使わない
- 画面の細かさは `min(devicePixelRatio, 2)` まで。遅いときは、細かさ → 影の順で下げる
- 雲や光の粒のような、半透明にぼけた絵は canvas に描かず、数から直接作る（`src/graphics/soft-dot.ts`）。canvas に描くと、iPhone で色のついたざらざらが混ざった
- 描く量の目安は、池で 60 回・8 万面、滝で 130 回・10 万面。敵のいる場面は、見本 5 の実測（川 65 回・9.1 万面、滝つぼ 77 回・9.9 万面）。沖と深い海は 60 回・10 万面（深い海は始めの芝居も含む）、ジャンプは 60 回・2 万面、メガロドンになる場面は 60 回・6 万面、選ぶ画面は 60 回・8 万面

## 確かめ方

- 規則や設定を変えたら `npm run bot`（`scene=`・`seed=` で場面と乱数を選べる）。全部の組で必ず着くことと、場面 2 で「逃げる」のやり直しが「無視」より少ないことを見て、`docs/balance.md` に足す
- 見た目や画面の動きを変えたら `npm run build` のあと `node tools/shot.mjs`。撮った絵も目で見る
- 景色・模型・場面の切り替えを変えたら、台本 `memory` `memoryTuna` `memoryShark` `lost` `prepare` `prepareCut` も通す
- 曲に使える音色は、同梱の 16 種だけ（`src/mml-fm-audio/voices/ymf825/gm.json`）。無い番号を書くと無音になる（`npm test` が見つける）
- 曲や効果音を変えたら `npm run songs` で音割れがないかを見て、依頼者に聴いてもらう
- DOM が要るテストは、ファイルの先頭で jsdom を指定する（既定は node）

## 公開

- 公開のパスは `/play/become-big-fish/`
- 機能ブランチ → `develop` への PR をマージすると、確認用のプレビュー（`https://develop-ankardo-game-become-big-fish.akabee0161.workers.dev/play/become-big-fish/`、ログインが要る）が上がる。`develop` → `main` への PR をマージすると本番に出る
- 本番に出す前の承認は付けていない。`main` へのマージが、そのまま本番のデプロイになる。マージは依頼者が行う
- `package-lock.json` は、`node_modules` の無い場所で `npx npm@10 install --package-lock-only` で作る（CI の npm 10 と違う版で作ると、`npm ci` が止まることがある）
- `.github/workflows/preview.yml` は ankardo の `new-game` スキルのひな形の写し。ここでは直さない
- GitHub のリポジトリ作成・push・PR・公開は、依頼者が頼んだときだけ行う
