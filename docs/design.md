# パスワード生成器 設計書

この文書は、パスワード生成器の設計・構成の「正」である。機能の振る舞いについては [spec.md](spec.md)、開発のルールと手順については [AGENTS.md](../AGENTS.md) と [docs/skills/](skills/) を参照。

## 1. 全体構成

- シングルページアプリケーション（SPA）。ビルド成果物は静的ファイルのみで、GitHub Pages（`/password-generator/`）から配信される。バックエンドはない
- React + Vite + TypeScript。UIは Mantine。独自CSSは持たない
- 保存するのは設定（長さ・文字種）のみで、localStorage に置く。生成したパスワードは保存も送信もしない。外部サービスとの通信は行わない
- PWA対応（vite-plugin-pwa、自動更新）

| ファイル                             | 主な公開物                                                                                                                                                                         | 役割                                                               |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `src/domain/types.ts`                | `PasswordOptions`                                                                                                                                                                  | 設定の形の定義                                                     |
| `src/domain/logic.ts`                | `generatePassword` / `secureRandomInt` / `selectedCharsets` / `normalizeOptions` / `estimateEntropyBits` / `strengthLabel` / `estimateCrackTimeLabel` / `CRACK_GUESSES_PER_SECOND` | 生成・乱数・強度概算。生成は純粋関数で、乱数は引数で渡す           |
| `src/domain/storage.ts`              | `loadSettings` / `saveSettings`                                                                                                                                                    | localStorage への設定の保存・読み込みと、壊れたデータの防御        |
| `src/components/PasswordDisplay.tsx` | `PasswordDisplay`                                                                                                                                                                  | 生成結果の表示、コピー、強度の目安表示                             |
| `src/App.tsx`                        | `App` コンポーネント                                                                                                                                                               | 組み立て専用。設定と生成結果の状態、設定変更時の再生成、保存の同期 |
| `src/main.tsx`                       | —                                                                                                                                                                                  | エントリポイント                                                   |

## 2. 状態と更新

- 設定は React の state で持ち、初期値は localStorage から読み込む。生成結果も state で持ち、初期表示時に1つ生成する
- 設定（長さ・文字種）が変わるたびに再生成し、設定を localStorage へ保存する（`useEffect`）
- 全ての文字種が無効になる変更は受け付けない（UI側で抑止し、ロジック側でも小文字へフォールバックする二重の防御）
- 「再生成する」で同じ設定のまま生成し直す

## 3. 生成の計算

- 有効な各文字種から最低1文字を選び、残りは有効な全文字種のプールから選ぶ。最後に Fisher-Yates シャッフルして、保証分の位置が偏らないようにする
- 乱数は `secureRandomInt`（`crypto.getRandomValues` + 棄却サンプリングで剰余の偏りを除去）を既定とし、`generatePassword` には引数で注入できる形にしてテスト可能にする。`Math.random` は使わない
- 長さは `normalizeOptions` で8〜64の整数に丸める
- 強度の概算はエントロピー（長さ × log2(文字プールサイズ)）で、40/60/80ビットを境に弱い／普通／強い／非常に強いと表示する
- 推定解読時間は、平均で探索空間の半分（2^(ビット数-1)通り）を毎秒100億回（`CRACK_GUESSES_PER_SECOND`）試す前提で計算する。最大設定では約412ビットとなり秒数が桁あふれするため、対数（log10）で計算し、10^20年以上は指数表記にする。0以下は「1秒未満」、NaN・Infinityは「推定不可」とし、境界値でも表示が破綻しない

## 4. 保存

- キーは `password-generator-settings`、形式は `{ version: 1, options }`（`SCHEMA_VERSION = 1`）
- 生成したパスワードは保存しない
- 読み込みは防御的に行う: 壊れたJSON・未知のバージョンは既定値、不正な値は正規化して読む
- 保存に失敗しても（容量超過等）生成自体は続けられるよう、例外は握りつぶす

## 5. テスト

- ロジック（生成の保証・文字種・長さの丸め・強度概算・推定解読時間の単位と境界値）と保存（往復・壊れたデータ・パスワードを保存しないこと）は単体テストで検証する。乱数は決定的な関数を注入する
- 画面は React Testing Library で、長さ変更・文字種の切替・最後の文字種を外せないこと・コピー・設定の保存と復元を検証する
- E2E（Playwright）はタイトル表示と、設定変更・再読み込み後の設定復元を確認する
