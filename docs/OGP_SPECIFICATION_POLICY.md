# OGP画像およびメタタグ標準運用方針

## 1. 標準規格
- **画像寸法**: 1200 × 630 px（アスペクト比 1.91:1）
- **Discover 最適化**: Google Discover 推奨規格である「幅 1200px 以上」「大画像表示要件」に完全準拠する。
- **配置ディレクトリ**:
  - 記事専用 OGP: `articles/ogp/<記事スラッグまたは日付-スラッグ>.png`
  - サイト共通 OGP: `ogp.png`（ルート直下）

## 2. 記事ごとの一意性（重複の禁止）
- 各記事は必ず**個別の専用 OGP 画像**を持ち、記事内容を表すビジュアル・タイトル・要点を配置する。
- サイト共通の `ogp.png` や汎用画像（`campaign.png` 等）を複数記事で使い回す重複を禁止する。

## 3. MIME Type 配信契約（重要）
- `articles/ogp/` 内の画像ファイルは、拡張子が `.png` であっても実体は **JPEG バイナリ**（マジックナンバー `0xFF 0xD8 0xFF`）とする。
- これは Apache の `.htaccess` 設定（`<FilesMatch "\.png$"> ForceType image/jpeg </FilesMatch>`）および既存の配信契約（`tests/ogp-mime-contract.test.cjs`）に準拠するためである。
- ルート直下の `ogp.png` は PNG 実体（MIME: `image/png`）とする。

## 4. 必須 HTML メタタグ要件
全記事ページおよび共通ページの `<head>` 内には以下のタグを完備すること:
```html
<meta property="og:image" content="https://playpoint-sim.com/articles/ogp/<filename>.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="<記事タイトルまたは具体的説明> OGP画像">
<meta property="og:image:type" content="image/jpeg"> <!-- 記事OGPの場合 -->
<meta property="og:locale" content="ja_JP">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://playpoint-sim.com/articles/ogp/<filename>.png">
```

## 5. 自動監査と品質ガード
- `scripts/seo-head-audit.cjs`: 全ページの OGP メタタグの完全性、画像ファイルのローカル存在、実画像寸法（1200×630）を静的監査する。
- `tests/ogp-standardization.test.cjs`: CI 自動テストで全記事の一意性、寸法、MIME型契約を検証する。

## 6. 一覧サムネイルと画像役割台帳
- 一般記事の一覧サムネイルは `articles/thumbnails/<article-id>-square-v1.webp`（256×256 WebP）、ゲーム記事はGoogle Play公式アプリアイコン（`images/game-icons/*.webp`、128×128 / 256×256 WebP）を使う。これらは記事専用OGPとは別の一覧画像である。
- **既存ゲームの公式アプリアイコン必須原則**: FGO・プロセカ・原神など公式アプリアイコンが存在する（または取得できる）ゲームの記事は、日本語版・海外版および常設・季節イベントを問わず、一覧サムネイルに必ずそのゲームの公式アプリアイコン（`thumbnailKind: "app-icon"` / `intl-guide-card--app-icon`）を使用し、汎用サムネイル（`play-games-square-v1.webp` 等）やAI生成画像で代用しない（日本語ロゴ入りの `dokkan.webp` を海外ハブで除外するような言語例外を除く）。
- `blog/articles.json` は生成済み記事の役割マニフェスト、`scripts/article-image-assets.json` は画像役割レジストリとし、`scripts/article-image-assets.cjs` を `scripts/build-html.js` から実行してマニフェスト・HTMLメタタグ・JSON-LDを同期する。
- 画像を再生成・差し替えた場合は、役割レジストリと実体を揃えてからビルドを再実行し、`tests/ogp-standardization.test.cjs` と `tests/ogp-mime-contract.test.cjs` で専用OGPの一意性、寸法、JPEG実体、一覧画像との分離を確認する。

## 7. 海外個別記事
- 英語・韓国語・繁体字の個別記事は `articles/ogp/<locale>-<slug>.png` を専用画像とする。画像実体は共通のJPEG契約に従う。
- `scripts/generate-intl-article-ogp.cjs` は公開記事の見出し・地域・ゲームアイコンから1200×630の画像を生成する。タイトル改稿時は画像も再生成して視認する。
- `scripts/intl-article-images.cjs` がビルド中にhead・Article JSON-LDを同期し、既存のSEO最終同期で実体・補助タグを照合する。画像が無い場合に共通画像へ戻さない。
- 海外個別記事の一覧サムネイルも日本版と同様に、公式アプリアイコンがあるゲームは必ず該当ゲームの公式アイコン（または現地版公式アイコン）と `app-icon` 枠を使い、汎用サムネイルへ落とさない。

## 2026年10月28日 新規画像の拡張子

新規POSA3記事のOGPは、拡張子とJPEG実体を一致させるため `.jpg` を使用する。1200×630、image/jpeg、記事ごとの一意性、台帳・head・JSON-LD・Twitterの一致は同じ検査で維持する。既存の `.png` 共有URLとApacheによるJPEG配信は互換性のため維持し、一括変更しない。
