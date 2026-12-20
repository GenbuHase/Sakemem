# Sakemem（サケメム）

晩酌のお酒とおつまみをミニマルに記録するライフログアプリです。

## 技術スタック

- **Frontend / API:** Next.js 16（App Router）
- **Database / Auth:** Supabase（PostgreSQL + Supabase Auth）
- **External API:** [さけのわAPI](https://sakenowa.com)（日本酒の銘柄・蔵元サジェスト）

設計の詳細は [Sakemem_Context.md](./Sakemem_Context.md) を参照してください。

## セットアップ

### 1. 依存関係のインストール

```bash
npm install
```

### 2. 環境変数

`.env.example` をコピーして `.env.local` を作成し、値を設定します。

```bash
cp .env.example .env.local
```

| 変数 | 説明 |
| :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase プロジェクト URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon（公開）キー |
| `NEXT_PUBLIC_SITE_URL` | アプリの公開 URL（認証リダイレクト・**共有リンク・OGP** に必須。ローカル: `http://localhost:3000`） |
| `NEXT_PUBLIC_GA_ID` | Google Analytics 4 の測定 ID（任意。例: `G-XXXXXXXXXX`。未設定時は計測しない） |

### 3. データベース

Supabase CLI または Supabase SQL Editor を使って、`supabase/migrations/` 配下の**全マイグレーションを順に適用**します。

```bash
# Supabase CLI を使う場合（プロジェクト link 済み・推奨）
supabase db push
```

SQL Editor で手動適用する場合は、`001_create_records.sql` から最新のタイムスタンプ付きマイグレーション（`20260828115745_secure_public_sharing_rpcs.sql`、`20260828125036_add_public_profile_record_count.sql`、`20261220141500_harden_security_and_pair_rpcs.sql` を含む）まで順に実行してください。

> **注意:** `20261220141500_harden_security_and_pair_rpcs.sql` は RPC シグネチャ変更（`check_username_available` の引数変更、`get_public_profile` の `id` 除外、ペア操作のトランザクション RPC 追加）を含むため、本バージョンのデプロイ前に必ず DB へ適用してください。

### 4. 開発サーバー

```bash
npm run dev
```

[http://localhost:3000](http://localhost:3000) を開きます。

**共有機能の動作確認**（プロフィール設定・公開範囲・`/@username` など）の詳細は [docs/sharing-implementation-plan.md](./docs/sharing-implementation-plan.md) §15 を参照してください。要点:

1. `.env.local` の `NEXT_PUBLIC_SITE_URL` を `http://localhost:3000` に設定
2. Supabase に `supabase/migrations/` 配下の全マイグレーションを適用
3. Supabase Auth の Redirect URLs に `http://localhost:3000/auth/callback` を登録
4. ログイン → プロフィール設定 → 記録を `unlisted` / `public` に変更 → `/@{username}/{id}` で確認

**プロフィール画像:** 選択と同時にアップロードされ DB に反映される。`next.config.ts` 変更後は開発サーバーの再起動が必要。詳細は [docs/sharing-implementation-plan.md](./docs/sharing-implementation-plan.md) §8.6・§15.6 を参照。

## スクリプト

| コマンド | 説明 |
| :--- | :--- |
| `npm run dev` | 開発サーバー起動 |
| `npm run build` | 本番ビルド |
| `npm run start` | 本番サーバー起動 |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript 型チェック（`tsc --noEmit`） |
| `npm test` | ユニットテスト（Vitest） |
| `npm run test:watch` | ユニットテスト（ウォッチモード） |
| `npm run icons` | PWA / アプリ用アイコン生成 |

## Vercel へのデプロイ

1. GitHub リポジトリを Vercel にインポートします。
2. **Environment Variables** に `.env.example` と同じ変数を設定します（`NEXT_PUBLIC_GA_ID` は任意）。
   - `NEXT_PUBLIC_SITE_URL` は本番 URL（例: `https://sakemem.vercel.app`）にします。
3. デプロイ後、Supabase の **Authentication → URL Configuration** で以下を設定します。
   - **Site URL:** 本番アプリ URL
   - **Redirect URLs:** `https://your-domain/auth/callback`
4. Supabase にマイグレーションが未適用の場合は、本番 DB にも `supabase/migrations/` 配下の全マイグレーションを順に適用します。
5. 共有機能の OG 検証は X Card Validator 等で `/@username` と記録 URL を確認します。

## 主な機能

- メール / パスワード認証（Supabase Auth）
- お酒のみ・おつまみのみ・ペアでの記録（`pair_id` によるペアリング、後から変更可能）
- タイムライン一覧
- 名前・カテゴリ・種別による検索・フィルタ
- カテゴリ別の記録数・平均評価の分析
- 日本酒カテゴリでのさけのわ API サジェスト
- **共有（Phase A）:** プロフィール（`/@username`）、記録の公開範囲（`private` / `unlisted` / `public`）、共有ページ・動的 OGP、URL コピー / X intent / Web Share API
- **プロフィール設定:** 画像の即時アップロード、差し替え・削除時の Storage クリーンアップ、username 変更時の公開 URL プレビュー
- **PWA / オフライン対応:** Serwist による Service Worker と `/~offline` フォールバック
- **更新情報:** タイムライン上部のお知らせバナーと `/changelog` ページ

共有機能の設計・実装詳細は [docs/sharing-feature.md](./docs/sharing-feature.md) と [docs/sharing-implementation-plan.md](./docs/sharing-implementation-plan.md) を参照してください。
