# パスワード生成器

![coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fkitta81%2Fpassword-generator%2Fmetrics%2Fmetrics%2Fbadge.json)

長さ（8〜64）と使う文字種（小文字・大文字・数字・記号）を選んで、ランダムなパスワードを生成するミニアプリ。生成は `crypto.getRandomValues` を使ってブラウザ内だけで行われ、生成したパスワードは保存も送信もされない。設定（長さ・文字種）だけがブラウザの localStorage に保存される。バックエンドはない。

公開先: https://kitta81.github.io/password-generator/

## 開発ルール

開発の進め方・規約は [AGENTS.md](AGENTS.md) にまとめています。作業前に必ず目を通してください。タスク別の手順書は [docs/skills/](docs/skills/) にあります。機能仕様は [docs/spec.md](docs/spec.md)、設計は [docs/design.md](docs/design.md) が正です。

## 開発

最初に依存関係をインストールしてください。

- `npm ci` — 依存関係のインストール（初回のみ）
- `npm run dev` — 開発サーバー
- `npm run typecheck` — 型チェック（tsc）
- `npm test` — テスト（Vitest + React Testing Library）
- `npm run test:coverage` — カバレッジ付きテスト
- `npm run build` — ビルド（`dist/` に出力）
- `npm run test:e2e` — E2Eテスト（Playwright、要ブラウザ）

## 機能

- 長さ（8〜64、スライダーと数値入力）と文字種（小文字・大文字・数字・記号）を選んで生成する
- 有効な各文字種から最低1文字含めることを保証する
- 紛らわしい文字（0 O 1 l I）を除外するオプション
- 生成結果のコピーボタンと、強度の目安（エントロピーの概算）・推定解読時間（毎秒100億回のオフライン総当たり想定）の表示
- 設定だけを localStorage に保存し、再訪時に復元される。パスワード自体は保存しない
- PWA（ホーム画面に追加可能）

## リリース

- バージョン管理と変更履歴（CHANGELOG）の生成には release-please を使用する
- コミットメッセージの先頭に `feat:`（新機能）、`fix:`（修正）などの種別を付けると、バージョン番号と変更履歴に反映される

## CI/CD

- PR 作成時：GitHub Actions（CI）が型チェック・Lint・カバレッジ付きテスト・ビルド・E2Eテストを実行し、カバレッジレポートをアーティファクトに保存
- README 上部のバッジで最新のカバレッジ（lines）を表示（metrics ブランチの `metrics/badge.json` から自動更新。色は 90%以上で緑、80%以上で黄、それ以下で赤）
- PR 作成時：プレビュー環境が自動で用意され、確認用URLがPRにコメントされる
- main へのマージ時：GitHub Pages（gh-pages ブランチ）へ自動デプロイ
