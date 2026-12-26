# become-big-fish 引き継ぎ

## 進捗
作業: めざせ オオモノ
工程:
1. コイのステージ（完了）
2. マグロのステージ（完了）
3. サメのステージ ← 今ここ
4. 公開と ankardo への掲載（完了）
段階: 実装（8 タスク中 8）
次にやること:
- iPhone の Safari で本番を遊んで確かめる
- サメの曲 2 つとメガロドンの声を、依頼者に聴いてもらう
- サメを iPhone で最後まで遊んでもらい、終わりの画面の数字を `docs/stalls.md` と README に足す
- 依頼者の合図で、`feat/shark-stage` を push して `develop` への PR を作る

## 決まったこと

- 依頼者の返事: 遊び方は説明なしで分かった、赤い魚の強さはちょうどよい、途中で選ぶ画面へ戻るボタンを付ける、4 曲と 6 つの効果音はそのままでよい
- コイを iPhone で最後まで遊んで「問題なし」。マグロへ進む
- マグロの見本は「OK」。場面 3 のサメは食べずに、体当たりで追い払う。最後は夕日へ跳び、空中で金色の巨大なマグロになる。場面は、朝の沖・小魚の群れに隠れる沖・夕方の沖
- やられた画面の ↻ の横に、選ぶ画面へ戻る家のボタンを小さめに付けた
- マグロの新しい曲 2 つと効果音 2 つ、難しさは「OK」
- 止まる時間の原因はほとんどがシェーダーだった。使い回しと前もっての用意で直す。題の 0.91 秒は、0.3 秒の目標から外す。直した後の iPhone では、題を除く全部の切り替わりが 0.06 秒以下になった
- 本番へのデプロイ前の承認（GitHub の `production` の保護）は付けない。`main` へマージすると、そのまま本番へ出る
- サメの見本は「OK」。シャチの数と強さだけは、測って見本から変えた（理由は設計書）
- サメの区切り 1 の試遊（つなぎの曲）は「OK」。シャチの強さと隠れ方は変えない。速さの数字は、まだもらっていない
- 区切り 2 の試聴は、依頼者の手が離せず、返事を待たずに進めた
- マグロとサメは、始める前に、魚・景色・最後の場面の見た目を見本で合わせる

## まだのこと

- 初めて開く端末での止まり方と、Android の速さ（`ISSUES.md`）

## 資料

- 設計書: `docs/superpowers/specs/2026-12-25-become-big-fish-design.md`（承認済み）
- マグロの設計書: `docs/superpowers/specs/2026-12-25-tuna-stage-design.md`（承認済み）
- サメの設計書: `docs/superpowers/specs/2026-12-26-shark-stage-design.md`（承認済み）
- サメの実装計画: `docs/superpowers/plans/2026-12-26-shark-stage.md`（承認済み）
- コイの実装計画: `docs/superpowers/plans/2026-12-25-koi-stage.md`（完了）
- マグロの実装計画: `docs/superpowers/plans/2026-12-25-tuna-stage.md`（承認済み。Task 10 は、iPhone の内訳を見て書き直し、承認を受けた）
- 試遊のページ: サメは https://claude.ai/artifact/XJz1K8ZLwcEY1Fp2vRbFAv 、サメの曲の試聴は https://claude.ai/artifact/4dTA3soFZfrXzKdatSjAEq （どちらも非公開）
- 見本: コイは `docs/prototype/`、マグロは `docs/prototype-tuna/`、サメは `docs/prototype-shark/`（`npx vite build docs/prototype-shark --base ./ --outDir <出力先>`）
