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
| `NEXT_PUBLIC_GA_ID` | Google Analytics 4 の測定 ID（任意。例: `G-XXXXXXXXXX`。同意時のみ計測） |
| `NEXT_PUBLIC_OPERATOR_NAME` | 運営者名（任意。利用規約・プライバシーポリシーに表示） |
| `NEXT_PUBLIC_CONTACT_EMAIL` | お問い合わせメールアドレス（任意。利用規約・プライバシーポリシーに表示） |
| `NEXT_PUBLIC_REPORT_URL` | 不適切コンテンツ通報・削除依頼フォーム URL（任意） |

### 3. データベース

Supabase CLI または Supabase SQL Editor を使って、`supabase/migrations/` 配下の**全マイグレーションを順に適用**します。

```bash
# Supabase CLI を使う場合（プロジェクト link 済み・推奨）
supabase db push
```

SQL Editor で手動適用する場合は、`001_create_records.sql` から最新まで順に実行してください。

- `20260828115745_secure_public_sharing_rpcs.sql`
- `20260828125036_add_public_profile_record_count.sql`
- `20261220141500_harden_security_and_pair_rpcs.sql`
- `20261221000000_service_hardening_and_stats.sql`
- `20261221010000_search_and_avatar_folder.sql`
- `20261221020000_record_images.sql`

> **注意:** 本バージョンのデプロイ前に、`supabase/migrations/` 配下の最新マイグレーションまで必ず DB へ適用してください。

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

- メール / パスワード認証（Supabase Auth：パスワード再設定・メール再送・OTP コールバック対応）
- お酒のみ・おつまみのみ・ペアでの記録（`pair_id` によるペアリング、後から変更可能）
- 記録への写真添付（非公開バケット `record-images` + 署名 URL、`sharp` による最大 1200px WebP 最適化）
- タイムライン一覧（50件ページング・オフライン閲覧スナップショット・インライン削除確認）
- 名前・カテゴリ・種別による検索・フィルタ（51件以上はサーバー側全文検索 RPC 対応）
- カテゴリ別の記録数・平均評価の分析（51件以上は全件統計 RPC 対応）
- 日本酒カテゴリでのさけのわ API サジェスト（関連度順）、過去記録からの履歴入力補完（場所・名前・製造元）
- **共有（Phase A）:** プロフィール（`/@username`）、記録の公開範囲（`private` / `unlisted` / `public`、既定で場所非共有）、共有ページ・動的 OGP（添付写真対応）、URL コピー / 共有文コピー / X intent / Web Share API
- **プロフィール・アカウント設定:** 画像の即時アップロード（ランダム UUID フォルダで Auth UUID 非露出）、差し替え・削除時の Storage クリーンアップ、username 予約語制限・変更プレビュー、パスワード変更、JSON/CSV エクスポート、退会、表示テーマ切替（システム / ライト / ダーク）
- **PWA / オフライン対応:** Serwist による Service Worker、`/records` オフライン閲覧スナップショット、新規記録の下書き自動保存・復元、`/~offline` フォールバック
- **法務・更新情報:** 公開 `/changelog`、`/terms`（利用規約）、`/privacy`（プライバシーポリシー・GA オプトイン設定）

共有機能の設計・実装詳細は [docs/sharing-feature.md](./docs/sharing-feature.md) と [docs/sharing-implementation-plan.md](./docs/sharing-implementation-plan.md) を参照してください。
