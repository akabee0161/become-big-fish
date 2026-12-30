# めざせ オオモノ (become-big-fish)

魚になって3Dの水の中を泳ぎ、食べて大きくなり、最後に「オオモノ」へ変身するゲームです。コイ・マグロ・サメのステージがあります。4〜8歳を対象にしています。

*A 3D swimming game for ages 4 to 8: become a carp, a tuna, or a shark, eat and grow, and finally turn into something legendary. → [English README](README.en.md)*

▶ [遊ぶ](https://ankardo.com/play/become-big-fish/)（スマホの縦向き・PC。無料で、広告も登録もありません）

<img src="https://ankardo.com/screenshots/become-big-fish/02.png" width="280" alt="めざせ オオモノの画面">

## 遊び方

- 画面を押したまま指をずらすと、その向きに泳ぐ。PC では矢印キーも使える
- エサを集めると門が開き、くぐると次の場面へ進む
- 水草や小魚の群れに入ると、こわい相手から隠れられる
- ハートがなくなっても、同じ場面からやり直せる

## 開発

TypeScript と Three.js で書いています。Node.js の 22 系（22.22.2 以上）か、24.15 以上を使います。

```bash
npm ci
npm run dev     # 開発サーバ
npm test        # テスト
npm run lint    # 書き方の検査
npm run build   # 型の検査とビルド
```

| 場所 | 中身 |
|---|---|
| `src/rules/` | 遊びの規則。3D の描画には頼らない |
| `src/stages/` | ステージごとの違いを書いた表 |
| `src/models/`・`src/places/` | 魚の形と、景色 |
| `src/view/`・`src/ui/` | 場面の描画と、ボタンなどの画面 |
| `tools/` | 難しさの測定、撮影、曲の書き出し |

`develop` へのマージで確認用のプレビュー、`main` へのマージで本番に、GitHub Actions が公開します。

## 詳しい文書

- [開発の手引き](docs/development.md)：遊びの細かい決まりと、作り方・確かめ方
- [`docs/balance.md`](docs/balance.md)：難しさの測定結果
- [`CLAUDE.md`](CLAUDE.md)：Claude が守る決まり

## ライセンスとクレジット

- Three.js（MIT License）: [`public/three-LICENSE.txt`](public/three-LICENSE.txt)
- 曲の音色の一部: [`public/LICENSE-YMF825.txt`](public/LICENSE-YMF825.txt)
