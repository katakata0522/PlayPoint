# 多言語記事の正本管理

一部の英語・韓国語・繁体字記事は、地域別の事実確認と編集内容を保持するため、公開HTMLを手動管理の正本として扱います。

## 編集手順

1. 対象のHTMLを編集する。
2. `node scripts/build-html.js` を実行する。
3. `node .github/scripts/preflight.cjs` を実行する。
4. 生成差分と地域別回帰テストを確認する。

手動管理対象は `scripts/manual-intl-articles.cjs` の一覧を正本として管理します。この一覧に入った記事は国際記事台帳へ `manual` 所有権が自動反映され、自動生成側の対象から除外されます。対象を追加・削除するときは一覧と回帰テストを同じ変更で更新し、別の所有権一覧を増やさないでください。

公開HTMLだけを生成対象として扱うのか、手動管理の正本として扱うのかを曖昧にしないことが再発防止の基本ルールです。

## 海外記事の執筆・更新チェックリスト（執筆レール）

1. **タイトル・見出し・約物**:
   - **英語（`en`）・韓国語（`ko`）**: `<title>`・`<h1>`・ハブUIに日本語の全角中黒（`・`）や全角パイプ（`｜`）を入れない（区切りは半角 `|` や `:` を使う）。
   - **繁体字中国語（`tw`）**: 日本語の中黒（`・`）を使わず、並列は `、` や `·`、区切りは `｜` や `：` を使う。また `scripts/tw-terminology-contract.cjs` に従い、台湾表記の正式名称（`黃金級`、`白金級` 等）を守る。
   - **記事タイトル末尾**: 個別記事の `<title>` 末尾に計算機サイト名（`| Google Play Points Calculator` / `| Google Play Points 계산기` / `| Google Play Points 計算器`）を付けない（記事タイトル自体または `article.seoTitle` で完結させる）。
2. **SEO・OGP・サムネイル**:
   - 各国ハブおよび手動更新記事の `description`・`og:description`・`twitter:description` を揃える。
   - 個別記事のOGPは `docs/OGP_SPECIFICATION_POLICY.md` に沿って `1200×630` の専用画像を割り当て、手動記事やハブ見出しを更新した場合は `scripts/generate-intl-article-ogp.cjs` や `scripts/generate-site-ogp-cards.cjs` でカードを再生成する。
   - 海外ハブの一覧カードでは日本語文字入りサムネイルを使わず、公式アプリアイコンがあるゲーム（FGO・プロセカ・原神・CODモバイル等）は必ず `scripts/intl-hub-discovery.cjs` で該当ゲームの公式アイコン（または現地版公式アイコン）と `app-icon` 枠（`intl-guide-card--app-icon`）を紐付け、`play-games-square-v1.webp` などの汎用サムネイルへフォールバックさせない（`dokkan.webp` のような日本語ロゴ例外のみ言語中立の共通サムネイルを使う）。
3. **導線・フィード・リダイレクト**:
   - 各国計算機トップ（`/en/`, `/ko/`, `/tw/`, `/hk/`, `/in/`）に記事メディア一覧を混ぜず、記事発見導線は `/en/articles/`・`/ko/articles/`・`/tw/articles/` に集約する。
   - `node scripts/build-html.js` 実行時に `en`/`ko`/`tw` の `feed.xml` / `atom.xml` が自動再生成され、ハブの `<link rel="alternate">` と接続される。HTMLエンティティの二重エスケープ（`&amp;amp;` 等）を出さない。
   - `.htaccess` の `/hk/articles/` → `/tw/articles/`、`/in/articles/` → `/en/articles/` の301リダイレクトと、`hk/google-play-points-guide.html`・`in/google-play-points-guide.html` の `hreflang="x-default"` を維持する。
4. **執筆後の自動チェック実行コマンド**:
   - `node scripts/build-html.js`
   - `node scripts/seo-head-audit.cjs`
   - `node --test tests/intl-localization-quality.test.cjs tests/intl-guide-discovery.test.cjs tests/seo-international-perfection.test.cjs`
   - `node .github/scripts/preflight.cjs`
