# become-big-fish 引き継ぎ

## 進捗
作業: めざせ オオモノ
工程:
1. コイのステージ（完了）
2. マグロのステージ ← 今ここ
3. サメのステージ
4. 公開と ankardo への掲載
段階: 実装（11 タスク中 11）
次にやること:
- 依頼者が、直した試遊のページを iPhone で両ステージ続けて遊び、終わりの画面の写真を送る
- 写真の数字を docs/stalls.md に書き、0.3 秒を超えて残った切り替わりを直すかどうかを決める
- 配信の設定を足し、main への PR を出す

## 決まったこと

- 依頼者の返事: 遊び方は説明なしで分かった、赤い魚の強さはちょうどよい、途中で選ぶ画面へ戻るボタンを付ける、4 曲と 6 つの効果音はそのままでよい
- コイを iPhone で最後まで遊んで「問題なし」。マグロへ進む
- マグロの見本は「OK」。場面 3 のサメは食べずに、体当たりで追い払う。最後は夕日へ跳び、空中で金色の巨大なマグロになる。場面は、朝の沖・小魚の群れに隠れる沖・夕方の沖
- やられた画面の ↻ の横に、選ぶ画面へ戻る家のボタンを小さめに付けた
- マグロの新しい曲 2 つと効果音 2 つ、難しさは「OK」
- 止まる時間の原因はほとんどがシェーダーだった。使い回しと前もっての用意で直す。題の 0.91 秒は、0.3 秒の目標から外す
- 本番へのデプロイ前の承認（GitHub の `production` の保護）は付けない。`main` へマージすると、そのまま本番へ出る
- マグロとサメは、始める前に、魚・景色・最後の場面の見た目を見本で合わせる

## まだのこと

- GitHub のリポジトリと Cloudflare の鍵は用意した。配信の設定（`wrangler.toml`・`deploy.yml`・`preview.yml`）と `develop` ブランチはまだ。手順は `ankardo` の `new-game` スキルにある
- 直した後の、iPhone での切り替わりの時間と、Android の速さ（`ISSUES.md`）

## 資料

- 設計書: `docs/superpowers/specs/2026-12-25-become-big-fish-design.md`（承認済み）
- マグロの設計書: `docs/superpowers/specs/2026-12-25-tuna-stage-design.md`（承認済み）
- コイの実装計画: `docs/superpowers/plans/2026-12-25-koi-stage.md`（完了）
- マグロの実装計画: `docs/superpowers/plans/2026-12-25-tuna-stage.md`（承認済み。Task 10 は、iPhone の内訳を見て書き直し、承認を受けた）
- 見本: コイは `docs/prototype/`、マグロは `docs/prototype-tuna/`（`npx vite build docs/prototype-tuna --base ./ --outDir <出力先>`）
