# PlayPoint テスト仕分けメモ

## 2026-12-04 辛口レビュー指摘のテスト契約更新

- `result-presentation-contract.test.cjs` は仮のオブジェクトではなく本番 `js/config.js` と `js/region-expansion-config.js` の6地域設定から結果表示を検証し、表示用文言の網羅と海外画面への日本語混入防止を保証する。
- `intl-locale-chrome.test.cjs` の計算機トップ法務リンク仕様を「日本語ページ注記」から「各国法務ページ（`/en/`, `/ko/`, `/tw/`、HKは台湾版・INは英語版で遷移先言語明記）への直接リンク」へ更新する。
- `ogp-standardization.test.cjs` に `scripts/ogp-baked-copy-hashes.json` とのハッシュ照合を追加し、OGP画像焼き込み文言の陳腐化をCIで検出する。
- 海外専用サイトマップの `<xhtml:link>` を廃止し、HTML `<head>` の相互 `hreflang` に一本化したことに合わせて関連6テストを更新する。

## 2026-11-27 PRの変更範囲

案内ページと単独記事は、変更したURLで見出し・canonical・横幅・内部リンクを確認する。更新日台帳とサイトマップは、該当URLの日付だけが変わった場合に同じ対象とする。社内集計用Apps Scriptの既知の変更には、関連する8つの契約テストをまとめて実行する。公開用の新規ファイル・削除・共有コード・判定不能な変更および公開時には従来の広い検証を使う。Lighthouseは既存の代表ページと専用資産に限って対象画面を選び、共有設定と定期本番計測では6画面を確認する。

## 2026-11-19 公開後の実ブラウザ検査

PR Gateでは実カタログの操作に加え、架空の長い表、画像・検索の故障注入、合成記事の4種類の並び順を検査する。通常配信では実際に届いた計算機、記事・検索、同意、埋め込みを検査し、この3つの人工条件はPRに任せる。復旧時は対象snapshotの検査を使う。記事入口は必要な行き先で判定し、リンクの追加や並べ替えを許容する。

通常配信は主な利用導線と、それ以外の5検査を同じランナー上で並行実行する。各列の終了と公開SHAの一致を確認してから、各証跡のファイル名とSHA-256を記録する。各検査の秒数は配信ログの `[browser]` 行で確認できる。

## 2026-11-18 国際SEO・Head・正規URL・CLS完全性検証

| テストファイル | 分類 | 保証 |
| --- | --- | --- |
| `seo-international-perfection.test.cjs` | 国際SEO・Head完全性統合 | 全送信URLのHead監査（`errors=0, warnings=0`）、`x-default` の英語版優先、全対応言語の `og:locale:alternate`、台湾版 `zh-TW` 統一・非日本語メタの日本語混入排除、Gakumas 日台相互 `hreflang`、内部リンク末尾 `index.html` 除去、サイドバー画像の `width`/`height` 指定を保証 |
| `intl-guide-hub-pagination-recovery.test.cjs` | 海外記事の全文検索・ページ復元 | 索引取得中は共有URLのページを保持し、取得後の範囲を反映する。通信エラー・5xxの一回再試行、失敗時のタイトル検索と再検索での回復、恒久エラーの自動連打防止を確認する |

## 2026-11-17 終了企画の注目解除・役割別の次の行動

既存 `reader-discovery.test.cjs` は4地域の常設確認先がHTMLと実行後の両方で表示されること、期限付きの旧表示が開いたまま期限を越えても消えることを担当する。終了イベントの記録記事は削除しない。

既存 `browser-smoke.cjs`・`browser-reading-ui.cjs` は入門の3リンクを目的別の5リンクと分けて確認する。記事一覧の全リンク数を3件へ固定せず、元の入門案内の保持と新しい目的別の行き先の両方を検査する。記事カードの表示・キーボード移動・検索・スマホ各幅の既存検査は維持する。

既存 `article-navigation-observability.test.cjs` は本文の文脈に合う行動の分類、役割ごとに一度だけ発生する標準イベント、入力値・断片・外部URLの除外、同意前と拒否後の非送信・拒否済み保留の非復活を担当する。既存 `article-discovery-retention.test.cjs` は標準GA4応答からの役割別集計、計測開始前と制限・欠落・重複の扱い、クリックを再訪や解決完了へ置き換えないことを担当する。新しいテストファイル・必須ゲート・管理設定は追加しない。

## 2026-11-16 ゲーム別一覧の表示整理

| テストファイル | 分類 | 保証 |
| --- | --- | --- |
| `game-directory-presentation.test.cjs` | ゲーム一覧UI・再生成安定性 | 4地域の24タイトル以上の一意リンク、個別計算機と独立した全幅レイアウト、カード絵文字撤去、検索導線・記事リンク保持、CSS版同期、再生成の冪等性、日本語のウマ娘説明と広告識別を確認する |

PCの3列・中間幅2列・スマホ1列の実配置、検索と再訪、リンクのクリック、横スクロールと実広告通信の分離は既存のPR Gateブラウザ検査を担当とする。新しい必須ゲートや配信権限は追加しない。


## 2026-11-16 AdSenseへの共有URL入力値混入

| テスト | 主担当の保証 |
| --- | --- |
| `ad-url-privacy.test.cjs` | URL・参照元・履歴・同意再通知に対する広告保留と、通常閲覧・共有条件の保持 |

`ad-url-privacy.test.cjs` はGoogle公式のページ単位保留APIと既存の履歴境界を担当する。クエリ・断片・参照元・未知キー・符号化/重複、履歴更新前の保留、引数と戻り値、戻る/BFCache相当のイベント、同意再通知、setter-only SDK、監視/代入失敗、実ゲーム一覧の検索前とクリア後を挙動で確認する。既存third-partyの所有テストには保護API欠損時の広告停止と、解析が独立して動く対照を加える。

既存growth-foundationは実公開HTMLの相対srcをページURLで解決し、inline queueより前のhead保護と、遅い再生成ページを含む一度だけの挿入を確認する。生成関数はscript/style/コメント/RCDATAを保全し、LF/CRLFと旧タグ移動の冪等性を確認する。既存browser-revenueでは共有復元、4地域の必要額フォーム、同意前/拒否後と、クエリなし通常ページの保留状態を実ブラウザで確認する。SDK stubのqueueを実広告通信の成功とは扱わない。

実AdSenseのSDK/実装を使う別の隔離受け入れでは、広告・GA通信を転送前に遮断し、URL・body・参照元を検査する。入力値付きURLで広告要求が0件、通常URLで実要求が発生する対照、既存の共有復元、再読込み、遅延同意・再試行・履歴更新を確認する。実地域CMP、公開DebugView、実スマホはそれぞれ別に成功/不合格/未実施を記録する。新しい必須ゲートや広告管理設定は追加しない。

## 2026-11-16 旧計測coreと新しい起動資材の混在

既存runtime-module-guardsのESM実行helperで、6地域の実HTMLにある先行moduleを含むimport順と旧config/coreの組合せを評価し、通常・逆算の共有クエリ保持、清掃済み計測URL、同意前の非送信を確認する。既存third-party-analytics-integrationとthird-party-resilienceは、旧bridgeのundefinedを成功扱いせずGAだけを起動しないことと広告の同意境界を担当する。既存preflight-execution-contractは、同期で変更するmainとintl-copy-overridesを成功・失敗とも復元し、配信用実行だけ保持することを担当する。現行APIを表すlatest-hubのfixtureは明示的な成功値へ合わせる。新しい必須ゲートは追加しない。隔離した実Googleタグ・旧SWのブラウザ比較と、実AdSense・実地域CMPの本番受け入れは区別して記録する。

## 2026-11-09 本番性能測定でも広告・計測を遮断

既存ci-performance-samplingの本番suite検査を「本番の外部通信は遮断しない」から「本番でも広告・計測の第三者を遮断する」へ変更する。定期実行の本番測定が広告配信量の当たり外れで成否の揺れる問題への方針変更で、予算値と遮断リスト（BLOCKED）は変更しない。PRのローカル測定の挙動、本番は証明書の通常検証を維持する保証、first-party違反を追加測定で消さない保証は維持する。新しいテストファイル・必須ゲートは追加しない。

## 2026-11-01 WordPress候補と最新記事台帳の統合

既存wordpress-article-batchで、stg更新パッケージが同じcheckoutの台帳と本文検索索引をバイト単位で出力し、表示対象全記事のURLが索引と一致することを確認する。読戻した記事PHPを上書きせず、既存の本文payloadを保持する保証も確認する。既存WP投稿の自動上書きや本番切替は追加しない。

同じ所有テストで、読取り専用の三者比較が旧WPのままの項目、WP側編集、双方の衝突、同値への変更を区別することを確認する。本文・題名・説明・抜粋・表示日と更新時刻を分け、WP未取得・取り込み元hash不一致・欠落項目・重複投稿・package破損を成功扱いしない。CLIの未確認終了コード、PHPを実行しない入力読取り、原稿を出力せずファイルも更新しない保証を実行で確認する。

## 2026-10-29 原神・空月記事の改稿

既存 `game-seo-depth.test.cjs` の旧表現「合計最大」の逐語固定を、HTMLの強調タグを除いた表示文で最大3,000原石相当と創世結晶の1:1換算が示される検査へ変更する。30日・Google Play経由・未確認価格と公式リンクの保証は維持する。新しいテストファイルや必須ゲートは追加しない。

## 2026-10-28 eFootball記事の改稿と再生成

既存game-seo-wave5のeFootball検査は旧本文の逐語固定を、両ポイントの区別・4種類の比較表の確認に置き換える。記事欠落時の再生成ではFAQと構造化データ、国・地域とUTC期限、KONAMI ID連携、編集済み記事の保持と再同期を検証する。新しいテストファイルや必須ゲートは追加しない。

## 2026-10-28 POSA3記事の公開準備

既存article-image-assetsの冪等性fixtureを.jpgへ切り替え、台帳・head・JSON-LD・TwitterでJPEG名が保持されることを確認する。ogp-standardizationは.pngの既存契約と新規.jpgを両方検査し、全画像のJPEG実体・1200×630・一意性を維持する。台帳の件数を3記事増加分に同期する。記事の公式条件・期限切れ状態は既存article-fact-regressionで確認する。新しいテストファイル・必須ゲートは追加しない。

## 2026-10-27 CSPを変えないメディア操作の代替

既存wordpress-article-batchで、stg専用メディア補助のhost・ABSPATH・管理画面・権限の境界、画像の実体／URL検査、生成HTMLのエスケープと読取り専用動作、配列入力・0件・20件区切り・標準一覧へのフォールバックを確認する。アップロードは標準media-newのHTMLフォームとコアのnonce／権限／ファイル検査を使い、独自の書込みAPIを増やさない。隔離WordPressのHTTP操作と実stgのブラウザー受入を区別し、標準グリッド・選択モーダル・画像加工を復旧済みとしない。既存public-deployment-tree・pr-gate-impact・http-cache-contract・service-worker-behavior・security-seo-hardeningの保証を維持し、CSP・公開物・必須チェックを追加変更しない。

## 2026-10-27 stg記事へのWP画像追加

既存wordpress-article-batchで、stgのuploads画像のsrc・srcset・拡大リンクをstgへ保持し、本番・外部の画像と固定assetの許可範囲を変更しないことを確認する。PHPのHTML変換とJSの再変換を通し、似たパスと親階層への参照を対象外として検査する。実stgでは既存メディアの仮挿入・画像表示・リンク先を確認した後、投稿本文と題名を元へ戻して照合する。新しいテストファイルや必須ゲートは追加しない。

同じ所有テストで、現台帳の先頭コメント付き記事を実ファイルから全件読み、コメント・hero・本文のバイト保持と完全再構成を確認する。先頭の非コメント本文を黙って捨てずに拒否し、入力付き3種類は実buildで引き続き拒否する。代表3記事の選定と生成済み候補を変えず、旧広告・ゲーム・国際記事の実行対応が完了したとは扱わない。

先頭コメントはカーソルを前進させて読み、繰返し正規表現を使わない。大量の連続コメント内に偽headerを含む入力と、閉じ忘れの長い入力も検査し、元バイトを保持するか明示的に拒否する。

## 2026-10-26 stg記事のサイドバー検索接続

既存wordpress-article-batchで、サイドバーの検索語を既存ヘッダー検索へ引き継ぎ、ダイアログが開いた時だけ通常GETを止めることを検査する。未初期化・無効・開けない場合は元のactionとhiddenパラメーターを保持した通常検索へ戻す。検索エンジン、記事本文、保存、広告処理は変更しない。実stgのデスクトップ／スマホで候補・URL保持・閉じる操作を確認する。

## 2026-10-26 プロフィール構造化データの更新日時

既存author-hreflangで公開4言語と再生成3言語のProfilePageを解析し、dateModifiedがタイムゾーン付きISO日時で、既存の日付台帳・last-modifiedの日付を保持することを確認する。記事と同じ日単位→日本時間日境界の直列化を再利用し、表示日・サイトマップ・本文を変えない。新しいテストファイルや必須ゲートは追加しない。

既存ogp-mime-deploymentの実SEOコマンドfixtureで、公開済みWP先行1記事のインライン処理を識別し、保存・テーマ・同意／計算機アダプターの欠落、JSON-LDへの偽装、対象外記事での外部JS欠落は引き続き失敗することを確認する。公開物・配信切替・広告設定は変更せず、今回の公開を妨げる旧検査との不整合だけを修正する。

## 2026-10-24 1記事の切替・切り戻し最終確認

既存Apache HTTP検証で、実際のルート設定とCMS設定fixtureを使い、目印OFF→ON→OFF、同じURLの内部転送、対象外の記事・ホストの保持、公開記事へのnoindex／Vary:*混入防止とCMSログインの保存拒否を確認する。PHP転送先が故障しても目印OFFで静的記事へ復帰することを検査する。WordPress／MariaDB・編集保存は専用CMSで別途確認する。service-worker-behaviorの既存入力境界へCMS管理・REST・画像と似た公開パスを追加し、CMSを保存せず他の公開パスは保持することを検査する。既存PR Gateを使い、新しい必須ゲートやテストファイルは増やさない。

## 2026-10-24 本番CMS設置前のデプロイ保護

本番専用 `/cms` を既存stgと同じ別管理領域として、静的転送・削除・snapshot・履歴保存から分離する。既存deploy-cleanupで実rsync／復元時の保持と同名ファイル・リンクの混入防止、snapshot-historyで保存からの除外と汚染履歴の有効化拒否、public-deployment-treeでCMS設定の公開物混入拒否を検査する。既存PR Gateを使い、新しい検査ファイルや必須ゲートは追加しない。記事、配信ルート、SWは変更せず、WP／MariaDBの検証は別途行う。

## 2026-10-23 1記事のWordPress移行準備

本番CMS `/cms` も、既存の別管理領域と同じく静的公開・削除・snapshot・履歴から分離する。既存deploy-cleanupの実rsync／復元とsnapshot-historyの保存／汚染履歴拒否をstgとCMSの両方へ適用し、public-deployment-treeでCMS設定の混入を拒否する。新しいテストファイルや必須ゲートは増やさない。1記事の内部rewriteは専用目印の存在時だけ有効にし、目印OFF時は同じURLの静的HTMLへ戻す。実サーバーでの切替・切り戻し、本番WordPressのDB復旧は別工程で検証する。

## 2026-10-21 検証用サブドメインの公開・復元保護

既存のdeploy-cleanupで実rsyncによる通常更新・削除と検証領域の保持、同名ディレクトリー・通常ファイル・リンクの混入、snapshot保存・復元・汚染元の拒否を検査する。snapshot-historyは実履歴保存からの除外と汚染履歴の有効化拒否、public-deployment-treeは検証用フォルダーが公開対象生成へ紛れた場合の拒否を担当する。既存PR Gate内で実行し、新しいworkflow・必須ゲートは追加しない。Xserverの権限・HTTP設定とWordPressのDB復旧は別段階の確認事項とする。

## 2026-10-16 設置案内とコピー後の手順

既存ui-contract-browserでコピー拒否・API非対応時の手動案内とフォーカス、失敗を成功として計測しないことを確認する。成功経路では実Chromiumのクリップボードと表示コードの一致、その2行を変更せず記事に貼った際の獲得ポイント計算を確認する。公開配布JSの独立読込と4言語の計算は既存embed-widget-smokeが担当し、production smokeの到達確認は今回の新しい公開見出しに合わせる。新しいテストファイル・必須ゲート・公開権限は追加しない。

## 2026-10-16 トップ説明と記事入口の役割整理

既存mobile-first-view-contractの導入文チェックは旧原稿の逐語固定から、必要課金額・課金額からの獲得ポイント・週次リワード記録の3機能を説明していることへ合わせる。result-presentation-contractは旧原稿の一節ではなく、導入文の存在と途中の強制改行がないことを確認する。4つの利用例・図解・記事導線・FAQと日本語3タブ名の既存保証は維持する。記事台帳とゲーム記事カタログの同期は既存game-guide-article-hub、紹介文と検索抜粋の使い分けは既存blog-listing-uxを使う。320/390/768/1440pxで対象カードの高さを変更前後比較し、本文・数値・リンク先の保持を差分確認する。新しい検査ファイルや必須ゲートは追加しない。

## 2026-10-16 読む際の負担と検索ページの保持

既存browser-reading-uiで、本文索引を遅延させた検索結果2ページ目の初期表示・再読込・記事からの戻る操作と、索引取得後の範囲外ページ・0件への補正を確認する。表の値・見出し対応は既存content-structure、数値条件は既存の計算契約、横スクロールとキーボードは既存accessibility-browserを使う。カードと表の320/390/820/1440px表示・拡大時の折り返しはブラウザで確認し、広告と日本語3タブの既存保証を維持する。新しい検査ファイルや必須ゲートは追加しない。

## 2026-10-16 ランキングと記事の発見性

| テストファイル | 分類 | 保証 |
| --- | --- | --- |
| `reader-discovery.test.cjs` | ランキング更新・期限付き注目 | 全言語の入力検証後の順位生成と欠損時の非破壊、PV非公開、フェスから同地域Play Passへの関連性、注目1件の実在リンク、並べ替えに依存しない表示と開いたままの期限解除。 |

既存intl-related-guidesは国の違い・クーポン・ゲームの税と獲得率の導線を維持する。ゲーム記事は必要な3件を残し、その他は2件へ絞る。article-design-smokeの旧関連記事0件という期待値は、関連1件・自己リンクなし・次行動との重複なし・フォーカスとクリック可能性へ変更する。本文関連記事の保持と横はみ出し検査は維持する。既存の必須PR Gate内で実行し、新しいチェックやゲートは追加しない。

## 2026-10-16 全記事の用語・自然な表現

既存intl-demand-content-qualityで、韓国・台湾の銀級の毎週特典と上位等級の現行プログラム名、地域別公式出典を確認し、旧固定上限と古い他国比較への巻き戻りを防ぐ。韓国の実際の履歴・受取操作名を確認し、再抽選時の旧報酬喪失・48時間保存・8週期限も保持する。有効期限の比較表では3言語とも年間進捗を週次特典へ誤案内せず、等級の特典画面へ導く。地域別の積点率・ランク必要額・SEO・検索の保証は既存検査を維持し、検査ファイルや必須ゲートは増やさない。

## 2026-10-16 特典の重複見出しと検索抜粋

既存article-search-languageで4言語の表示抜粋の長さ・文末と語節・Unicodeの保持、全文一致・順位・本文アンカーが変わらないことを検査する。商品条件と公式出典の保持はintl-game-evidence、展開直後の商品名への到達はgame-calculator-browser、検索ダイアログの短い表示はarticle-design-smokeが担当する。既存の広告・地域条件・日本語3タブの保証を維持し、ゲートは追加しない。

## 2026-10-16 海外の公式商品名

既存article-search-languageで、台湾版の特級護照・進階票證・進階兌換處・開包力から該当記事へ進み、別ゲームの商品や未知の追加条件へ誤一致しないことを確認する。名称の出典・地域条件・生成物とSEOの同期は既存の多言語記事／商品検査を維持し、新しいゲートは追加しない。

## 2026-10-15 海外の強調・現地名検索・文脈リンク

既存article-search-languageで正式名・現地名・略称と未知条件のAND検索を、intl-related-guidesでゲーム購入と別サービスのPassを混同しない推薦を確認する。article-reader-improvementsは本文文字・段落・既存リンクを保持した短句の強調／リンクと冪等性を担当する。既存article-design-smokeでは記事内・一覧の同じ現地名検索と、実際のマーカーの明暗コントラストを確認する。広告・日本語3タブ・地域条件の検査と既存ゲートを維持する。

## 2026-10-15 海外スマホの再訪・選択状態と重複表示

既存article-design-smokeで海外記事の追従ヘッダーと見出し到達位置、多数一致時の全件検索リンク、閉じた絞り込みの選択表示とURL復元・解除、スマホの著者署名一度表示を検査する。article-reader-improvementsでは題名と重なるバッジだけの除去と、固有条件・本文の保持・再実行の安定性を確認する。build-io-boundariesの表示言語固定は国・アカウント条件の全文保持へ移す。既存の保存・キーボード・遅延検索・日本語3タブ・広告の保証を維持し、新しい検査ファイルやゲートは増やさない。

## 2026-10-15 海外版7項目の操作・可読性

既存mobile-first-view-contractで地域の積点単位・計算関数と図の一致、intl-guide-discoveryで公開日順と現地別の開始ガイド保持を検査する。article-reader-improvementsは長い実用記事の見出しリンク・本文保持・一段の目次を、article-design-smokeは共通エンジンによる海外記事内検索の遅延取得・同地域結果・ゼロ件・Escape・フォーカス復帰を担当する。既存の広告・日本語3タブ・地域計算の保証と必須ゲートを維持する。

目次ラベルは既存の見出し付きsummaryとプレーンなsummaryの両方で実際の表示ラベルを測る。ラベルが空でないこと、44〜56pxのタップ領域、マーカーと文字の位置の検証は維持する。

## 2026-10-15 9項目のスマホ表示改善

既存article-design-smokeで海外メニューから分類・履歴へ移動した際の閉鎖と結果を検査する。article-reader-improvementsは手書き目次のリンク・ID保持と一段の開閉を担当する。mobile-region-layout-smokeでは既存のコントラスト測定を使い、320pxの任意設定でホバー・フォーカス時の4.5:1を検査する。多言語リンクの検査は装飾を省いた表示へ合わせ、遷移先と日本語3タブ名の保証を維持する。追加ゲートは作らない。

## 2026-10-15 説明を増やさない読みやすさの改善

既存article-design-smokeで海外の検索用語と抜粋の分離、保存からメニュー内の閲覧履歴への再訪を確認する。game-calculator-browserは任意設定を開いて既存の地域計算・共有・境界値を検査する。目次の開閉と全リンク保持、3つの日本語タブ名の維持は既存の関連テストへ加え、必須ゲートやテストファイルは増やさない。

## 2026-10-15 広告以外のスマホ導線

既存の全記事・公開導線・地域条件の検査を維持し、更新情報の順序と現地語リンクの期待値を今回の導線へ合わせる。表のファクト検査はセル属性に依存せず値と見出しの対応を保護する。

| テストファイル | 分類 | 保証 |
| --- | --- | --- |
| `responsive-reading-tables.test.cjs` | 表の可読性・内容保持 | 縦読み化後も全セル・リンク・見出し対応を保持し、結合セルや複雑な比較は変更しない。再実行で重複しない。 |

## 2026-10-15 最新情報の特典一覧

既存latest-hub-operationsで時期別4タブ、旧開始予定リンク、実際の年越し後の終了境界でのタイマー更新と非表示からの復帰、対象ランクと期限不明の配布報告の区別を検査する。既存browser-smokeでスマホ初期画面の特典表示、時期タブ、空状態、条件解除、キーボード、開始前・終了後データでの詳細導線、手順・出典の展開を実操作する。広告の幅変更後の本文保護と枠内閲覧は既存browser-revenue-smokeへ/latest/を追加し、配信サービスを模した815pxの表示で確認する。実広告の内容・配信可否はこの検査の保証に含めない。新しいゲートやテストファイルは追加しない。

## 2026-10-15 購入履歴・海外の未掲載テーマ

購入履歴記事の一般サムネイル登録に合わせ、既存article-image-assetsの登録件数を一般67件・合計96件へ更新する。全登録の実manifest存在、専用OGP・一覧画像の役割分離、同期の冪等性は維持する。4つの新規記事の品質・日付・言語リンクは既存の全記事検査と必須ブラウザsuiteで確認し、新しい検査やゲートは追加しない。

## 2026-10-14 記事トップの検索・カテゴリー整理

既存blog-listing-uxで正式名・略称・旧ゲームURLが同じ記事へ一致することを検査する。既存browser-reading-uiとbrowser-smokeはカテゴリー選択、ゲーム欄の段階表示、戻る操作、スマホ各幅、メニュー内の保存・閲覧履歴を実DOMで確認する。従来の横スクロールボタンや折り畳みの存在保証は新しい操作へ置き換え、検索・ページ送り・履歴停止・保存データ保護の保証は維持する。広告の下側・展開なし設定は既存browser-revenue-smokeで読み込まれたscript属性を検査する。

## 2026-10-09 広告変更の固定期間比較

同日の全体再点検では、既存revenue-integrityでコアAPIの日付・重複・列順・通貨・数値欠落・途中切れの拒否を検証する。monitorは収益元と監視書込の両方が失敗しても独立GA4を更新し、元の障害を返す。reader-outcomesはパラメータ取得率の回数分母、ファネルsamplingの保留、台帳障害と計測の分離を担当する。measurement-baselineはP1の全GA4判断経路の品質制限とJPY明示を検証する。新しい検査ファイル・必須ゲートは追加しない。

revenue-integrityは改善計測9表の週次CSVと元期間の保存、reader-outcomesは既存ゲーム/計算後リンクの同じAPIへの追加と回数/人数の区別も確認する。

| テストファイル | 分類 | 保証 |
| --- | --- | --- |
| `playpoint-ad-change-monitor.test.cjs` | 収益・再訪の前後比較 | 未経過・欠測の非ゼロ表示、期間合計からの収益密度、日次PV再照合、記事PV分母・端末別の導線、順序付き完了人数、Wilson参考区間、既存トリガーへの独立更新接続、補助障害の分離、コホート人数の加重、重複トリガーの保護 |

元データの訂正・自動の広告復元は行わない。必須ゲートは追加しない。比較・再訪・利用品質の3表と稼働Apps Scriptへの反映は別に確認する。既存measurement-baselineは拡張の鮮度判定、revenue-integrityは照合済み数値の欠落を保護する。

## 2026-10-08 全記事の段階的な編集

既存のcontent-structureは、太字やマーカーを含む説明でも、タグを除いた本文があることを検査する。editorial-summary-integrityは個別編集へ移した記事も対象にし、生成記事の1ブロック保証、個別記事のマーカー対・重複ID・壊れた平文マーカーの禁止を維持する。TGSの検索品質検査は終了済みの記録・公開導線・公式条件を維持し、更新日を固定値ではなく記事台帳とHTMLの一致で確認する。本文の文脈リンク、比較表への導線、全87記事の目次・一次情報は既存の検査を使い、テストや必須ゲートは追加しない。

## 2026-10-08 記事の本文・タイトルと自然な関連リンク

既存 `search-intent-owner-contract.test.cjs` はクエストの新タイトルを期待し、購入を含む達成条件・保留記事の非公開保証を維持する。既存 `article-role-next-action-audit.test.cjs` のキャリア決済記事は、文脈に沿った2つの本文リンクと重複導線の除去を検査する。他記事の案内カード保証と既存のゲートは維持し、テストファイルや必須チェックは追加しない。

## 2026-10-08 GA4日次イベントと収益データ整合性

| テストファイル | 分類 | 保証 |
| --- | --- | --- |
| `playpoint-event-daily.test.cjs` | GA4日次計測 | GSC確定窓に依存しないイベント日次取得、同曜日7日比較、日内人数と週ユニーク人数の区別、未取得・重複API行の保護、既存週次処理との接続 |
| `playpoint-revenue-integrity.test.cjs` | 収益・計測整合性 | 7日収益合計と中央値の分離、欠測週の非確定表示、AdSense/GA4 PV差と日次0秒の監視、原値の非破壊維持、収益とGA4イベント取得失敗の分離 |

既存の収益・日次表を書き換えず、新しいトリガーを作らない。Apps Script実稼働への反映はGitHub PRマージと別工程で検証する。

## 2026-10-08 記事ヘッダーの検索と右側メニュー

`ui-contract-browser.cjs` でも実際の本文目次を開き、FAQ・補助導線が混入しない保証を維持する。旧ヘッダーの目次ボタンを探す検査から移す。

既存 `browser-reading-ui.cjs` で記事のみ左の検索・右側メニュー・本文の目次に切り替わることを確認する。検索の遅延読み込み、複合語・ゼロ件表示、Escape後のフォーカス復帰、768pxでも右側メニューを使えることを追加する。記事の初期表示で検索索引・検索コードを取得しない保証と、記事一覧の従来配置・検索・保存・テーマの保証を維持する。本文目次の見出し移動・キーボードフォーカスを従来のヘッダー目次検査から引き継ぐ。必須ゲートは増やさない。

## 2026-10-08 日本語検索結果と総合計算機の税抜対象額

既存browser-reading-uiで日本語一覧の検索・ゲーム絞り込み時の案内非表示、再読込、解除後の案内復帰を確認する。既存browser-smokeで6地域の任意入力・Enter計算・支払額保持・共有復元・上限超過エラー・空欄への復帰を確認する。数値境界と計算結果はplaypoint-calculation-contracts、URLの省略・不正値・0はshare-behaviorに追加し、長い説明の重複も既存表示テストの範囲で確認する。新しい必須ゲートは追加しない。

## 2026-10-08 読み心地・検索復元・購入計算の前提

既存 `browser-reading-ui.cjs` が海外一覧の絞込URL・再読み込み・同じゲーム内のゼロ件回復を担当する。主計算機は目的別の新しいモード名を期待し、地域選択・記事導線・計算の保証は維持する。既存 `game-calculator-browser.cjs` で結果直近の税の前提と、0pt基準の参考ランクを折り畳んだ状態を確認する。既存 `browser-revenue-smoke.cjs` で配信済み広告をPC幅からスマホ幅へ変更し、広告枠を横スクロールでき、本文幅を広げないことを確認する。

限定された購入・絞込イベントと同意による抑止は `analytics-core.test.cjs` が担当する。商品目的の地域差・FGOとGO Passの区別、文字数で切らない説明、実際の更新日の同期は既存の各生成・記事検査を更新する。ゲートとテストファイルは追加しない。入力前の自動広告除外はAdSenseアカウント設定の確認を別途必要とする。

本文のmain内にarticleを置くため、既存CSS検査は直下のhero指定から本文内のheroへ移し、見出し色・コントラスト・余白・横幅の保証を維持する。既存記事デザイン検査はゲーム記事の重複導入の除去と、文字数上限で切らない回答を確認する。

## 2026-10-08 海外記事の購入判断・発見・共有画像

| 既存検査 | 所有する保証 |
| --- | --- |
| `intl-game-guide-expansion.test.cjs` | 全51ゲーム記事の現地商品出典、回答を先に置く構成、文字数で切らない結論、FAQの本文・構造化データ一致。旧日本商品への固定を地域別商品出典の検証へ移す |
| `intl-guide-discovery.test.cjs` | 全17ゲームの記事入口・画像・地域別購入目的。絞込の実操作は既存ブラウザ検査が担当 |
| `ogp-standardization.test.cjs` | 海外全153個別記事の専用OGP一意性、JPEG実体・寸法、地域メタ、Twitter・Article画像の一致 |

ゲートや新しいテストファイルは追加しない。本文の読み味・ゲーム／購入目的の複合絞込・検索・キーボード・横幅は実ブラウザで確認する。
既存のランク維持・プラチナ比較検査は地域専用画像を期待するよう更新し、画像の全体契約はOGP検査が所有する。既存 `browser-reading-ui.cjs` にゲーム／体験の複合絞込、ゼロ件リセット、全文検索、キーボード操作を追加する。
`article-quality-polish.test.cjs` の旧注意枠・箇条書き件数への固定は、購入説明後のポイント条件一度表示・ゲーム計算機への実リンク・結論非重複へ置き換える。

## 2026-10-07 海外ゲームの商品根拠と検索表示

| テスト | 主担当の保証 |
| --- | --- |
| `intl-game-evidence.test.cjs` | 地域別の出典範囲・未確認価格の除去・FAQ一致・検索保留・相互hreflang |

海外の商品欄も未確認価格では金額入力へ進むため、既存game-calculator-browserの商品導線検査を日本語限定から海外にも広げる。商品・回数が不要なWave 5海外ページも、既存静的検査で金額入力と地域レートを保証する。海外版未確認のゲームは日本語ページへ案内するため、一覧の存在保証を地域別の実際のリンク先で確認する。

intl-game-evidenceの出力検査は72ページの商品根拠・固定価格除去・FAQ本文と構造化データの一致・出典範囲・検索保留・相互hreflangを担当する。全幅の描画、計算・不正入力・共有復元は既存ブラウザ検査が担当し、新しいゲートは追加しない。

既存browser-revenue-smokeの4言語原神ページも金額入力で計算する。商品欄の有無を確認した上で、既存の広告スロット・同意・外部要求・ブラウザ例外の検査を保持する。

## 2026-10-07 全ゲームの特別商品から計算へ

既存monetization-search-qualityで24ゲームの出典・未確認価格の境界・計算前の案内を検査する。既存game-calculator-browserで全日本語ゲームの紹介カードから実際に計算へ進み、同額でも商品IDを保持すること、回数を1に戻すこと、自動更新を通常率にすること、未確認価格は金額入力にフォーカスすることを確認する。折り畳みの全カードを開いて既存8幅の横はみ出し検査に含める。既存の広告・4言語・共有・入力境界の保証は継続する。

Wave 4・5の親ページは特別商品紹介を更新したため、旧調査日の固定要求から、既存content-datesと公開HTMLの一致へ変更する。未変更の深掘り記事と海外ページの調査日は維持し、商品台帳の検証日とは区別する。

## 2026-10-07 公開検証の日記読み込み待ち

商品改修の公開検証で、未変更の直前公開版も日記の5週グラフケースでタイムアウトした。最後のケースにも他の日記ケースと同じ遅延UI読み込み完了待ちを適用し、保存値50ptを確認してから結果パネルを検査する。グラフ5週の色・値・動きの抑制・横幅の保証は継続する。ゲートや本番の保存処理は変更しない。

## 2026-10-07 同額商品の共有と月額商品の区別

既存game-calculator-browserで、モンストの同額・別商品を選択して共有した際に同じ商品へ戻ること、同額の予算例が自由入力のまま復元されること、旧金額だけの曖昧な共有は商品を推測せず合計額へ戻すこと、不正商品IDからの訂正を確認する。既存game-seo-expandedで、月額サービスと別料金の会員限定パックの説明を出力で確認する。商品価格の算術・地域別計算・入力境界は既存保証を継続する。

## 2026-10-07 商品と予算例の生成

既存monetization-search-qualityの隔離生成で、SEO同期前から空の商品操作・表を出さず、パズドラパスと予算例を分けることを確認する。FGOの条件付き費用の説明は記事導線と本文で保証し、ボタンには予算だけを表示する。既存game-calculator-browserに、パス3回の購入ごとの丸め、予算ボタンでの商品回数解除、商品欄なしの予算入力と共有復元を追加する。広告枠・4言語・各幅の既存保証は継続する。

build-io-boundariesの後段安全同期は、FAQの変更対象・再実行・必須ファイル欠損を保証し、購入額の補正を生成元へ移す。rescued-pad-and-articlesの確認済みパス保証は、予算ボタンの存在から実際の商品選択肢と分離した表の存在へ更新する。

## 2026-10-07 ゲーム別計算機の入力整理

商品を選べない日本語ページは、金額欄を残して商品・回数・空の表・0円プリセットを外す。既存ゲームSEO検査は未確認価格を選択できないことと金額入力・記事導線を引き続き保証し、不要な選択欄の存在を要求しない。獲得率の表記は実データがあるFGO表で確認する。既存のgame-calculator-browserが地域別計算・入力訂正・共有復元・各幅を担当し、商品欄がないページでも不正な商品指定URLを金額訂正で回復できることを追加する。

## 2026-10-05 海外版の記事と検索の見せ方

静的HTMLにも保存欄があるため、同suiteで記事の保存操作が地域・日付情報の後にあることと、保存一覧が検索結果の後にあることを実DOMで確認する。JS生成時だけの配置確認で代用しない。

既存の必須article-design-smokeへ繁体字の交換先記事を追加し、320/390/1280pxの海外3言語で保存から一覧への再訪、初期画面の検索入力、検索中の回答入口の非表示、ゼロ件からの回復、分類結果、両テーマと横はみ出し、フォーカスを確認する。共有CSSの古い囲みやタイトル寸法は固定せず、結論の区別・本文・公式出典・関連記事の既存保証を維持する。新しいworkflowや必須ゲートは追加しない。

## 2026-10-05 Analyticsメンテナンス

| テストファイル | 分類 | 保証 |
| --- | --- | --- |
| `playpoint-analytics-maintenance.test.cjs` | 計測・履歴・編集判断の保持 | 正本台帳と検索索引の相互照合、実在する過去30日のP1期間、編集判断と日時の保護、未評価と需要不足の区別、取得失敗の監視、365日のAPI応答・対象期間の照合、壊れた再開位置と欠落記録の再検証、flush失敗時のカーソル保持、月別保存の既存上限、週次P1からの更新と失敗伝播を確認 |
| `measurement-baseline-contract.test.cjs`（P2追加分） | 計測・更新の競合保護 | URL通信中に共通ロックを占有しないこと、短い書込ロック、二重実行の期限付きリース、期限切れ・異常終了の復旧、全件失敗時の既存表保持、不完全API応答の判定を確認 |

## 2026-10-05 検索から確認・記録までの操作

検索入力中の履歴を1回にまとめ、ページ内リンクの到着位置とキーボードフォーカス、ガイドと絞り込みの両テーマでの可読性、ランク・Play Passによる任意の絞り込み、選択した確認日の実ダウンロードを既存の必須ブラウザsuiteで確認する。絞り込みの境界と同意に従う限定イベントは既存の機能別テストを担当とする。

| テストファイル | 分類 | 保証 |
| --- | --- | --- |
| `reader-calendar.test.cjs` | 日付・ファイル出力 | 日本時間の日付境界、月末・年末・うるう年、選択・未選択、3回で終わる終日予定、ICSの改行とUTF-8折り返しを確認。外部カレンダーへの取り込み自体は対象外 |

## 2026-10-04 記事の読む順番・ページ送り・根拠

| テストファイル | 分類 | 保証 |
| --- | --- | --- |
| `article-reader-improvements.test.cjs` | 読者導線・生成・SEO整合 | JavaScriptなしで全87記事へ進める静的ページ、ページ別canonical、7分類のパンくず、回答後の全端末目次と実在アンカー、購入経路と将来還元の分離、診断入口、公式手順図と税を除く計算例、目的別案内の本文・公開リンク・専用画像を確認 |

## 2026-10-04 記事一覧の探索・再訪操作

初回HTMLと通信失敗時に読める記事を6件から12件に増やす。既存ブラウザsuiteの目的カード列数指定を、検索・ゲーム・並び順の実操作領域と画面内への収まりに置き換える。ページ送りと番号指定の後は新しい先頭記事へフォーカスし、Tabで次の記事を読む。検索の関連度順、条件を保つカテゴリー、ブラウザの戻る、スキップリンク、スマホでの保存記事入口と短いPC画面での見出し表示を同suiteで確認する。表記揺れは実記事を使う検索テスト、高密度画像は既存アセット検査で保証する。広告設定・配置・既存の故障時検査は維持する。

## 2026-10-03 普段の言葉による記事検索

記事本文を変更せず、実際の一覧レコード（台帳と本文索引の結合）で質問・表記・誤入力・個別条件を確認する。既存4言語検索、カテゴリー、ゲーム絞り込み、節のリンクを維持する。短い語や曖昧な誤入力の推測は広げず、過長入力や未知の追加条件を無視しない。記事の質問に対応する一般案内の優先と、ゲーム・機種変更など個別条件を区別する。

| テストファイル | 分類 | 保証 |
| --- | --- | --- |
| `article-search-language.test.cjs` | UI・導線 | 7項目。自然な質問・表記揺れ・一文字誤入力・AND条件・ゼロ件時候補の関連度・遅延索引読み込み・入力上限を公開記事データと挙動で確認 |

## 2026-10-03 賞品履歴追加時の一覧初回表示

記事一覧の先頭に短い見出しのカードが入ると、カード全体が初回画面内に見えていても「160px以上見える」という検査が失敗した。CI画面証拠で見出し・説明・画像が表示され、検索・ページ送り・サムネイル検査まで成功していることを確認した。カードの高さを記事名に合わせて水増しせず、短いカードは全体、長いカードは160px以上に加えて見出しと説明が画面内に収まることを必須ブラウザ検査で確認する。先頭位置540px未満、実画像の取得、スマホの画像サイズ、リンク・検索・カテゴリーの既存検査は保持する。

## 2026-10-02 記事一覧の初回表示と広告挿入時の配置

初期一覧のスケルトン6枚という実装指定を、新着6件の本文・実リンク・台帳の順序を通信前のHTMLで提供する契約へ更新する。追加通信を止めた実ブラウザで見出し・リンクを確認し、通信後のカード保持と通信失敗時の利用継続も同じ必須suiteで検証する。URL入力境界はブログが静的出力と共用する実normalizerへ担当を移し、記事側の境界と既存の許可・拒否例は維持する。

固定IDで入力レイアウトを保ち、広告DOMを先頭へ追加してもflex・操作順序が変わらないことを6地域・複数幅で検証する。初回描画待ち中の非表示切替でも広告ライブラリを止めず、二重取得しないことを実タイマー境界で検証する。性能の閾値、同意条件、公開workflowは変更しない。公開広告の自動配置・実第三者処理量はローカルの成功と分けて再測定する。

## 2026-10-03 記事画像役割の同期

ゲーム記事の公式アイコン、一般記事の正方形サムネイル、記事ごとの専用OGPを同じ画像役割同期でmanifest・HTML head・Article JSON-LDへ反映する。再生成時の冪等性、実headを正本にした既存OGPの引き継ぎ、JSON-LD内のArticle以外の画像保持、一覧カードの実寸属性、サイドバーの正方形画像許可を確認する。

| テストファイル | 分類 | 保証 |
| --- | --- | --- |
| `article-image-assets.test.cjs` | 生成・資産・SEO整合 | 画像役割台帳の実manifest対応、27ゲーム・60一般・17専用OGPの対応、再生成時のmanifest/head/JSON-LD一致、Article以外のJSON-LD画像保持、256px正方形カード寸法を確認 |

初回の地域セレクターCSSはheadで取得し、後から挿入する一時CSSを省く。mobile-region-layout-smokeはheadのCSSが実際に読み込まれ、一時CSSが残っていないことを確認する。既存の幅・はみ出し・表示ラベル・選択状態の条件は維持する。

公開通信では初期カードの表示と検索・カテゴリの準備完了が異なる。読み取りUIの操作・配色検証は、台帳取得完了・カテゴリ選択・検索の有効化を待つ。通信を止めた初期表示検証はその待機を使わず、6件のリンクが先に読めて検索は準備中であることを確認する。公開検査の配色基準や対象は省略しない。

## 2026-10-02 第7段階：公開・復旧・横断検査

担当27ファイル200項目と先行移管6項目を同じ安定IDで個別精査する。T1151の先行完了を保持し、テストの実行成功と必要性の判定を区別する。件数削減は目標にしない。

公開treeの保存先が正本の親ディレクトリである入力を拒否し、正本と既存データの消失を防ぐ。IndexNowは公開allowlistに属するHTMLだけを通知候補にし、親参照・別origin・認証情報付きURLを拒否する。revision観測部品と影響判定自身の変更も、既存PR Gateの必須Chromiumへ分類する。公開先・権限・workflowは増やさない。

snapshot検証・履歴検証・履歴activateは正本のSSH heredoc本文を一時ローカル領域で動かす。実metadata不整合、別所有領域、欠損を拒否し、Linuxではsymlinkと実rsyncの復元・古いファイル削除・別所有領域保持も確認する。転送中断後はrolling_backのままでverifiedを偽装しない。これは本番rollbackの実行証明ではない。SSH転送の既存fixture原本は保持する。

自動rollbackとDeploy影響ゲート、runtime比較レーンの条件は実式を評価し、成功・失敗・skip・本番差分なしの組合せを確認する。公開OGP MIMEの主担当は実SEO CLIで、正本HTMLを読み、image/jpegと404・誤MIMEの失敗伝播を確認する。PWAランチャーは全6地域、未知地域、保存値なし、Storage障害で実scriptの移動先を確認する。公開参照・canonical・anchor・初期UIは実tagを読み、コメントで補完せず、引用符・属性順の正常変更を許容する。

articles.jsonのcache宣言、関連記事のprivate関数名、共通CSSの旧writer名、本番smoke/SEO起動・main全pushの重複、LPのprivate build呼出名、ブログ広告の旧scrollY禁止の計8項目は既存のHTTP/Apache・実DOM・runtime・CI検査へ統合する。履歴ID・移行先・理由は監査台帳に保持する。共有補助コード10原本と他段階の判定を変更しない。

## 2026-10-02 第6段階：記事・SEO・地域差

76ファイルの元442項目と先行移管30項目の計472項目を個別に精査する。現行の国別公式レートはランク・閾値・通貨単位の対応で守り、数値の集合だけの一致では合格にしない。構造検査は登録済み日本語記事とEN/KO/TW記事が対象で、通常anchorを相互hreflangの代用にせず、コメントだけの出典やmetaを認めない。日本語articles直下のOGP検査は対象範囲を明示し、固定64枚条件を外して非空・参照画像の実在・画像実体の一意性を確認する。

US/KR/TWのSuper Ticketを現在の国別Google公式ヘルプに合わせ、火曜のPlatinum/Diamond、木曜のPlay Pass Gold以上の追加配布、48時間の保存期限、提供日から8週後の最初の木曜の失効、再抽選で元の報酬を放棄し減る可能性を説明する。一般制度と個別カードの在庫・資格、Super Weekly Prizeとは区別する。公式確認日は今回照合したこの3記事だけ更新する。

ゲーム5波の内部呼出名/順序、共有CSS writer名、EN/KO/TW配列の字面禁止、第三者キャンペーンの一律禁止、Platinumの重複2項目を計10項目退役。既存build-output、手動記事所有権、生成成果物、intl-locale-registry、status-lp-meaning-consistencyが必要な保証を担当する。合法なカレンダー記述を禁止しない。既存JSON-LD parserを使用し、共有helper原本10本と既存の判断は維持する。新たなworkflow・ゲート・frameworkは追加しない。

既存必須ChromiumのUI laneに3言語の記事を追加し、320/1280pxで実本文と国別出典を確認する。14回の隔離比較で、ランク別レート入替・comment出典・偽相互alternate・html.lang欠損・FGO出典query破壊の旧pass/新failを確認。合法なカレンダー記述とmetaの引用符/属性順変更は旧fail/新pass。全mutation coverageや実購入・Googleサービス送信の証明とは扱わない。ゲーム内の現行Google Play購入価格を別プラットフォームの商品ページから確定せず、限定ガチャ/チャージセンターの公式本文も実ブラウザで照合し、当期だけの条件・終了済み海外キャンペーンを現在の全地域向け保証にしない。

## 2026-10-02 第4段階：生成・資産・配信

30ファイルの元156項目と、第3段階からの広告生成・未定義値2項目を個別判断する。件数削減を目標にせず、現在の出力・既存データ保持・入力拒否・配信境界を主担当で守る。内部の呼出名・呼出順、過去の未参照ファイルの不存在、空行の完全一致は永久契約にしない。

- `build-pipeline-simplification`: pipeline内の関数名・並びを固定する検査を、既存の必須`verify-build-output`と各成果物検査へ集約する。手動記事の所有権は実generatorを既存正本入りの隔離treeで2回動かし、通常の自動生成も成功しながら元バイトを保持することを確認。空tree側の既存manual検査とは入力状態が異なる。
- `blog-index-sync`: prepare-prの実entrypointを実行し、生成子プロセスへの日付・版の受渡し、生成後の到達性検査、読取不能時の停止を確認する。`content-date-separation`は各URLの内容日と追加localeを実sitemapへ同期し、私的な`Object.entries`表記や配列宣言の禁止を外す。
- `runtime-module-guards`: 全公開HTMLの資産実在/hash検査を1つの主担当に保つ。hrefがrelより先でも、引用符やMJSでも検査する。コメント・script本文の偽タグは除外し、欠損・古いhash・版なし・重複vを拒否する。同じ検査を既存の圧縮後レーンでも使う。主要4イベントは実coreの受理と余分な生入力の除外で確認する。
- `monetization-search-quality`: article広告entrypointは隔離I/Oで、LP normalizerと4言語game generatorは実出力で広告slotを確認する。未定義値はFGOだけでなく全game公開ページと生成出力の本文・属性を確認し、script内コードを表示値と混同しない。
- `site-shell-footer`: 実ファイル同期で9言語LPの故障を共有rendererへ修復し、本文・対象外保持、再実行0書込、footer欠落の拒否を確認。内部の関数名・markupの禁止は外す。HK/IN fallbackは配列位置や文言全体を固定せず、実URLと地域規則の注記を守る。
- `game-thumbnail-assets`: OGPを`ogp.png`だけへ固定せず、同一サイトの実在画像とArticle imageの一致、一覧icon非流用、公式appへの実anchorを確認。専用画像への更新を許容する。`build-io-boundaries`には対象外への書込を拒否する集合検査と保持sentinelを補う。

生成順序の文字列、cleanup空行、cache設定の語句は既存主担当へ統合し、旧CSS不存在の歴史検査は退役する。cacheの実validator、HTTP status・revision・応答本文・bounded retry、SWのinstall/activate/fetch・waitUntil・cache障害・版分離の挙動検査は維持。byte-canonical検査は共有生成元との出力一致を守るもので、生成元の安全な表現変更を禁止しない。

現在のH1を確認するCTA検査を「H1変更でも失効しない」と呼んでいたため、対象外H1の負例を加え実保証に合う名称へ修正した。役割/KPI・H1文脈の意味は第6段階へ、関連記事の実DOM、thumbnail runtime、content-visibility/印刷、embed操作、region初期化、afterword導線は第5段階へ、workflowのbase/head実行結線は第7段階へ移管する。未移行の旧static guardを保証なしに先行削除しない。

隔離読込み差替え16比較で、誤った生成日付、manual上書き、footer無修復、commentだけ正しい広告slot、FGO以外の未定義title、href先行の古いCSS版、commentだけ残るeventを旧pass/新failとして確認。別の実在OGPへ同じ画像参照を変更する入力は旧fail/新pass。故障を製品ファイルへ書かず、新たなCIゲートやフレームワークは追加しない。

VM/制御I/Oの成功と実ブラウザ・本番Apache・GA/AdSense通信は別の証拠。製品ランタイム、広告位置、記事本文、デザイン、公開設定は今回変更しない。

## 2026-10-02 第3段階：計測・同意・広告

12ファイルの元121項目を個別判断。過去の観測件数・確認日・次回レビュー日・文書の言い回しは保存済みbaselineと監査文書に残し、現在の回帰契約から外す。計算・日記の生入力遮断は実allowlist、取得不能と0の区別は実集計、分析異常は実分類が担当する。件数を整理の目標にしない。

- `calculator-funnel-analytics`: 実mainと実ファネル／coreを動かし、同意・現在地域の受渡しとクリック先の内部／公式／外部分類を確認。mainのDOM登録・ESMリンクは既存ブラウザ検証の担当。余分な生入力を受理するAPI一覧の禁止は、実イベントに生値を含めない検査へ置換。
- `measurement-baseline-contract`: GSCの実リクエストでFINAL・非重複窓・集計方式・ページ送り・欠損を確認。2種類の実トリガー導入で登録前に旧triggerを消さず、登録失敗では新規だけ復旧、無関係triggerを保持、timezoneと既存時の二重導入を確認。共通30日窓と5000行の切捨ては既存の実captureへ統合。
- `monetization-search-quality`: 900文字窓内のslot文字列を、実広告要素の属性へ置換。記事／ブログのGA configより先にreadinessを開放しない保証は、`third-party-resilience` の実ブログロード検査へ統合。
- `analytics-core` / `analytics-state-boundaries`: query/hashと生検索の遮断、件数の小数／非有限、Storage read/write/remove障害でも安全にイベント継続を確認。
- `consent-state` / `third-party-analytics-integration`: GoogleFCとTCFの矛盾時はGoogleFC優先、重複確定通知は待機callbackを再発火しない。広告取得が継続失敗しても一度の再試行で止まる。
- `playpoint-revenue-diagnostics`: ヘッダーを並べ替えても同じ値／通貨で読み、必須ヘッダーの欠損を拒否。実リクエストのsite/product filterを確認しソース存在の重複を外す。

11項目の保証を実行検査／保存済み履歴へ移し、現行の対象110項目は102完了・8部分引継ぎ。第4段階は広告生成・未定義値、第5段階は記事広告の実DOM接続、第6段階は記事の意味・公式レート・noindexを担当する。過去の固定値を現在の測定状態と扱わない。

一時読込み差替えの実験で、FINALやページ送りをコメントだけ残して壊す、登録失敗時の旧trigger削除、誤timezone、mainの常時同意許可・外部path偽装、生の日記値の混入、無制限の広告retry、config前のreadyを旧検査が見逃し、実行検査は検出した。無害なメソッド追加・同じFINAL文字列の表記変更は受理。故障コードや新たなCIゲートは追加しない。

VMと制御したタイマー・API／DOMスタブの成功は実GoogleFC・GA・AdSense通信やlive bound Apps Scriptの成功を意味しない。広告位置・デザイン・記事内容・製品ランタイムは今回変更しない。既存ブラウザ／公開検証と、個々のテストの必要性判断を区別する。

## 2026-10-02 第2段階：計算・入力・保存

件数は目標にしない。同じ条件・同じ層の重複は統合し、計算の既知値、入力境界、書込失敗時のデータ保護は残す。実コードを実行する検査と、文書・公開マークアップの検査は区別する。

- `playpoint-calculation-contracts`: ブロンズだけの候補検査と先頭ランクだけのID検査を、全4地域・全ランクの既存行列へ統合。候補・順序・一意性・ランクID・昇格/維持・上限を同じ生成結果で確認する。入力例1728、内部返り値の全項目、CSS名、未使用フィールドは固定しない。月平均は残日数÷30ではなく当月を含む月数であることをテスト名にも反映する。
- 0ptの完了・必要額0・最小値補正・詳細と購入導線なしは、実設定を読む既存0pt検査へ集約する。別の手書き設定と計算fixtureは削除。
- `remaining-calendar-days`: 通常年・閏年の純粋計算を維持。New YorkのDST条件で実計算を通し、185ptの必要額18,500円と日額101円を確認する。使用関数名のソース検査はここへ統合し、子プロセスには時間制限を設ける。
- `article-storage-safety-contract`: 退避先だけ書込に失敗し、元データには書けるfixtureで、退避前に初期化しないことを確認する。全書込を失敗させるfixtureでは順序の誤りを見逃す。
- `storage-safety-contract`: 別実装の計算機所有ストアにも退避失敗の挙動検査を追加する。記事側の検査で代用しない。毎回の乱数付きmodule再読込は不要なので除去。互換入口の検査は公開再exportの関数だけを担当し、UI名やコメントの禁止は除去する。
- `diary-save-behavior`: 現在週の実イベント登録を通してinput・blur・changeで保存しないことを確認。成功・失敗・サイレント保存・共有の保証は維持し、fixtureの保存キーを現行のキーへ合わせる。全画面でのイベント委譲と実DOMは第5段階で確認する。
- `playpoint-safety-guards`: 昔の実装名の禁止を、4地域の入力10ptが勝手に減らされず既知の必要額へ換算される実行検査に置換。
- `play-points-rounding-guide`: 初期試算・クリック後の更新と読み上げ・不正入力は実初期化関数を実行する。既存の入力検査には0、非有限値、購入回数1000/1001の境界を補う。FAQ同士が両方空でも合格する穴を塞ぎ、別記事のタイトルに丸め/端数があることを一律禁止する過去の条件は削除。

11ファイルの98項目を読み、4項目の保証を移し先へ統合、別実装の保存失敗1項目を追加する。現行の当該集合は95項目。記事の意味・生成整合・FAQ/目次、幅/見た目、古いカレンダー日時のソース禁止などは第5・6段階へ引き継ぎ、今回の実行成功だけで必要性精査済みとしない。

一時的な故障実験では、退避より先の初期化、補助名だけをコメントに残したDST計算の逆戻り、クリック再計算の無効化、別名でのblur自動保存を旧検査が見逃し、今回の検査が検出した。統合後もランクID欠損を検出し、無害な返り値項目の追加は受理する。実験コードは恒久CIや新しい必須ゲートへ追加しない。

## 2026-10-02 第1段階：共有補助コードと実行・集計

計算用の独自 `test` を `node:test` へ統一する。既存42項目は3ファイル単位の合格から個別の合格・失敗へ移り、Promiseの完了も待つ。未完了Promiseを成功にせず、失敗名を標準TAPへ保存する。検査内容や判定基準はこの移行で増減しない。

多言語補助は実際の要素・属性・リンクを確認し、コメントやscript内の偽タグを合格の代用にしない。canonical・CTA・hreflang・公式URL・ローカルリンクは属性順序と引用符を固定しない。本文語句はコメント・script・styleを除く。静的補助はCSSによる可視性、DOMの完全な復元、文章の意味を保証せず、ブラウザ検証と第6段階の内容精査が担当する。故障fixtureは既存の `tests/markup-contract-fixtures.test.cjs` に集約する。

Node集計は1150から1190へ変わる。この差40は既存42項目の個別集計への移行（42−3=39）と、共有多言語検査の故障fixture1項目による。論理的な検査は1189から1190へ1項目増える。件数の増減を品質評価に使わない。

共有補助コード10本を確認したことと、呼び出し元の全1190項目を精査したことは区別する。個別テストの重複・過剰固定・不足の判断は各担当段階で進める。

本番Bashの構文検査はLinux CIを担当環境とする。Windowsの `bash` がWSLかGit Bashかという偶然や、起動エラーの言語で判定を変えない。Windowsでは理由付きskip、Linuxでは起動不能・構文エラー・タイムアウトを失敗として扱う。skipはpass件数に含めない。

## 2026-10-01 テストの過剰固定を整理

公開検証で768pxへ切り替えた直後のサムネイル寸法が一時的に比率検査へ失敗したため、既存の5幅検査は期待する画像枠へ到達するまで最大5秒待つ。最終的な比率・contain・本文との非重複・横はみ出しの条件は維持し、到達しない表示は失敗させる。恒久的な不具合を再実行で隠さない。

- サイドバーの好物の記述は本人の訂正により生成元・公開HTMLから削除。自己紹介の日付・言い回しは固定せず、運営者ページへの導線を確認する。
- 過去の監査完了件数・commit・stage・Markdown文言の固定検査を削除。過去の記録は保存し、現行テストの分類台帳の網羅性だけを確認する。台帳を説明する文章の完全一致は要求しない。
- CSS圧縮は主要CSSの存在とCSS以外を通さないことを確認。内部の同期関数名や使われていない関数名の禁止は削除。内容hashと実参照はruntime-module-guards、圧縮後の配信境界、本番検証が担当する。
- performance-hardeningの資産URL形式2検査と全公開HTMLの内容hash検査を、runtime-module-guardsの1検査へ集約。参照の形式・実在・実内容の一致を一度の走査で確認し、既存の圧縮後レーンでも同じ保証を実行する。形式が不正な版や欠損ファイルを走査から飛ばさない。
- 固定ページ・計算機・法務ナビの生成呼び出し順をソース文字列で重複固定する3検査を削除。公開HTMLの一致・修復・冪等性の既存検査と、必須verify-build-outputの実生成による比較を維持する。
- 記事デザインの罫線4px・角丸・グラデーション・CSS Gridの固定を除去。結論が実際に描画され、背景・罫線・面のいずれかで本文と区別できることを確認する。見出し・関連記事の描画、はみ出し、クリック可能性、キーボードフォーカス、reduced motionは維持する。

件数を減らすことを合格条件にしない。計算・保存・同意・公開境界の検査は削減対象外。

## 2026-10-01 ガイド再設計と計算機ヘッダーの復元

利用者の依頼で、計算機トップは9月22日の地域選択・補助リンクと「通常計算／逆算モード」に戻す。記事用メニューは記事ガイドだけで使う。`browser-reading-ui.cjs` は320/390/1280pxで計算機にメニューが生じず、地域選択と記事リンクが見えることを確認する。ガイドのダイアログ、目次、保存、検索、明暗テーマの検査は維持する。

`mobile-region-layout-smoke.cjs` も日本語トップでメニューを開く旧前提を除き、国選択が直接見えることを検査する。全6地域の国旗、幅、選択状態、はみ出しの保証は維持する。

記事一覧はスマホでも画像と本文を横に並べる。`browser-smoke.cjs` は320/390/760/768/1280pxで画像と本文の非重複、1200:630の比率、containによる全体表示を検査する。画像の読み込み・エラー復旧・入力境界は旧仕様のまま検査を維持する。

重要な目的別4入口はスマホでも検索の近くに2列で表示する。`browser-reading-ui.cjs` は320～760pxで2列・44px以上の操作高さ・文字の収まりと、最初の記事が700px未満から見えることを確認する。

`browser-reading-ui.cjs` は横並びでも見出し150px以上と画像との非重複を確認する。`article-design-smoke.cjs` は結論の描画と本文との区別を確認し、罫線の太さ・角丸・グラデーションなどの表現方法は固定しない。

公開前検査で未変更の埋め込みコード領域に、右スクロール開始直後の4pxを基準に左操作し待機が失敗する揺らぎを確認。`accessibility-browser.cjs` は右移動後6フレーム位置が安定してから左操作し、右への移動と左への戻りの保証を維持する。サイトのキー操作や保護設定は変更しない。

## 2026-10-01 記事一覧のサムネイル

通常画像をスマホで隠す旧仕様を、全記事の画像表示へ更新する。既存の `browser-smoke.cjs` が実画像の読み込み、320/390/760/768/1280pxでの本文との非重複・横長比率・切り取り防止を担当する。`browser-reading-ui.cjs` はスマホでのタイトル幅と画像枠を確認する。旧非表示関数の名前に依存する静的ガードは除き、ローカル画像の入力境界・アイコン寸法の保証は維持する。

最終更新: 2026-10-01
対象: `katakata0522/PlayPoint`（本番正本。`cli-auto/PlayPoint` ではない）

## 整理の履歴（当時の本数。現在値は末尾の全件台帳）

| 時点 | 本数 | メモ |
|------|------|------|
| 整理前 | 44 | メタ検査・日付バッチ・方針固定が混在 |
| 第1弾 | 34 | 明らかに不要な10本を削除 |
| **第2弾（2026-08-07時点）** | **33** | regression ダイエット / nine+audit 統合 / intl 共通化 / 重要ガード復元 |
| **第3弾（2026-08-19）** | — | テスト本数ではなく、実装詳細依存を減らして behavior contract を強化 |
| **第4弾（2026-08-25）** | — | Browser/Lighthouseの役目済みownership・workflowメタガードを削減し、現行ownerをSSOT化 |

---

## テスト設計原則（2026-08-19 追加）

PlayPointでは、**テストを緩めるのではなく「本当に壊してはいけないものを厳格に守る」**ことを優先する。

### 1. ユーザー向け挙動は behavior / integration test を第一選択にする

本当に守りたい結果を、可能な限り実際にコードを動かして検証する。

例:
- Consent許可後にGA4が初期化され、初回 `page_view` が一度だけ送られる
- Consent未許可ならGA4を起動しない
- GA4初期化済みなら二重初期化しない
- 計算機が `NaN` / `Infinity` / min未満 / max超過 / HTML validity違反を計算へ通さない

`pendingEvents`、`sendInitialPageView`、`Number.isFinite(value)` のような**private変数名・関数名・具体的な実装方法そのものは契約ではない**。
同じ振る舞いを保つ安全なリファクタリングでテストが落ちるなら、まずテスト側が実装詳細へ依存しすぎていないか確認する。

### 2. static guard は「静的にしか守れない境界」に限定する

ソース文字列・正規表現による検査が適しているのは、主に以下。

- CSPに必要なoriginがある
- デプロイで秘密・運用ファイルを公開しない
- 記事・ブログが共通Analytics/Consent境界を迂回して直接送信しない
- canonical / hreflang / JSON-LD / 公開HTML構造など、成果物自体が契約
- 廃止した危険なUI・文言・パスを復活させない
- GitHub ActionsのtriggerやDeploy modeなど、実行されないとbehavior test自体が起動できないCI境界

private関数の名前、内部処理の並び、完全一致するコード断片は、**それ自体が外部契約・セキュリティ境界・デプロイ境界でない限りstatic guardにしない**。

### 3. 1つの保証には「主担当テスト」を決める

同じ仕様を複数テストで別々の実装文字列として固定しない。

重複が必要な場合は、**unit → integration → browser/production smoke の異なる層**で守る。同じ内部文字列を複数箇所で検査する重複は避ける。

### 4. brittle test を消す時は、先に同等以上の保証を確認する

「邪魔だから削除」は禁止。

1. そのテストが本来守ろうとしている仕様を言語化する
2. 既存のbehavior / integration / browser / production checkが同等以上を保証しているか確認する
3. ownerがなければ、先に適切なownerを追加する
4. 新旧の保証が成立することをCIで確認する
5. その後に実装詳細依存の旧テストを削除する

これにより、**テスト摩擦は減らすが安全網は薄くしない**。

### 5. 失敗は3種類に仕分けてから直す

テストが赤くなった時、すぐ製品コードを変更しない。

- **Product regression:** 実際の仕様・ユーザー挙動が壊れた → 製品コードを修正
- **Test brittleness:** 正しい挙動なのに実装方法の変更だけで落ちた → テストをbehavior contractへ修正
- **Generated artifact drift:** ソースと生成済みHTML/asset hash/sitemap等が未同期 → 正規の生成手順で同期

この3つを混同しない。特に「テストを通すためだけの本番コード変更」を避ける。

### 6. テスト件数を品質指標にしない

テストは多くてもよい。重要なのは、

- 本当に壊れた時に落ちる
- 正しいリファクタリングでは落ちない
- 失敗理由が、直すべき責務を指している

こと。

テスト本数を減らすこと自体を目的にしない。

---

## 現在のテスト所有権（SSOT）

この表を**現行ownerの正本**とする。`TEST_BEHAVIOR_MIGRATION_2026-08-19.md` は移行理由・履歴の記録であり、現行ownerの判断ではこの表を優先する。

| 保証する仕様 | 主担当 | 補助安全網 / 備考 |
|---|---|---|
| Consent状態遷移・GoogleFC・TCF・timeout・再同意 | `tests/consent-state.test.cjs` | 公開Consent UI / CSP / architecture guard |
| GA4初期化・初回page_view・二重初期化防止 | `tests/third-party-analytics-integration.test.cjs` | `tests/analytics-core.test.cjs` |
| third-party load順序・Analytics/広告Consent分離・AdSense retry | `tests/third-party-analytics-integration.test.cjs` | ブログ広告の共通境界guard |
| 計算機の数値入力受理・拒否 | `tests/calculator-input-validation.test.cjs` | Browser calculator smoke |
| ゲーム計算の通貨別上限・不正値・任意対象額・購入回数 | `tests/game-input-validation.test.cjs` | Chromiumの入力・訂正・共有リンク復元と連携 |
| 全送信URLのOGP補助タグ・画像実体・生成冪等性 | `tests/seo-head-audit-parser.test.cjs` / `scripts/seo-head-audit.cjs` | 翻訳・ゲーム・機能ページの欠落fixtureを同じ契約で検査 |
| 計算ファネル開始/完了/dedupe/Consent | `tests/calculator-funnel-behavior.test.cjs` | `tests/calculator-funnel-analytics.test.cjs` はraw値遮断・ownership境界 |
| 日記保存の成功/失敗/サイレント保存 | `tests/diary-save-behavior.test.cjs` | Analytics event allowlist |
| 共通テンプレートの左右キー操作、リンク識別、文字コントラストの通常/hover/focus/選択状態、共有画面のopener切断 | `.github/scripts/browser-smoke.cjs`（`accessibility-browser.cjs`） | 16ページ・320/390/1440px。表ラッパーの生成冪等性・既存名保持は `article-quality-polish` |
| 日記の月・年境界、保存ボタン、別月編集、再読み込み | `.github/scripts/browser-smoke.cjs`（`diary-browser.cjs`） | 日時を固定し、遅延読み込み後の実操作を確認 |
| URL優先の地域表示・地域切替 | `tests/region-navigation-behavior.test.cjs` | `runtime-module-guards` の責務集約guard + Browser smoke |
| Service Worker install/activate/fetch/cache fallback | `tests/service-worker-behavior.test.cjs` | asset packaging / deploy smoke |
| CSS/JSの版別HTTP cache・HTML/SW/JSON/revisionの再検証 | `tests/helpers/apache-cache-contract.cjs`（PR Gateの実Apache/TLS） | `tests/http-cache-contract.test.cjs` は応答判定・失敗伝播、`security-health-check.cjs` は本番HTTPと前後SHA |
| ブログ一覧の検索・ページング・カテゴリ・リセット・ARIA | `.github/scripts/browser-smoke.cjs` | Node側のブログUI ownershipメタガードは不要 |
| 記事で不要な一覧JSON・検索JSを取得しない、海外記事の空の前後ナビ除去 | `.github/scripts/browser-reading-ui.cjs` | 日本語ゲーム記事・英語・韓国語・繁体字の実通信とDOMを確認。`intl-locale-chrome` の内部if文への依存を移行 |
| 本番revision取得・IPv4・retry | `tests/deploy-revision-readiness.test.cjs` | 実HTTPとtransport呼出の挙動。helper名・ソース断片の重複固定はしない |
| Browser entrypointで本番SHA不足を拒否 | `tests/blog-runtime-regressions.test.cjs` | 実entrypointを隔離VMで実行し失敗reportを検証 |
| Browser前後・suite完了SHA、Deploy証跡とのdigest結合 | `tests/browser-revision-evidence.test.cjs` | localhost/CLI fixtureと4本番レーンの起動境界。本番は実Chromium |
| 保存JSON退避・将来schema拒否 | `tests/storage-safety-contract.test.cjs` / `tests/article-storage-safety-contract.test.cjs` | 別データ領域を分け、source契約はUI/数式非干渉だけを守る |
| 全公開リンク・未説明地域横断・fragment | `tests/public-navigation-contract.test.cjs` | 台帳の分類仕様はnavigation-source-map、著者固有保証はintl-author-navigation、実遷移はChromium |
| 公開記事の静的到達性・クリック深度観測 | `scripts/site-click-depth.cjs` | 未到達だけhard fail。3クリック超は改善候補として記録し公開を阻止しない |
| 自動復旧の発火条件 | `tests/automatic-rollback.test.cjs` | 外部watchdogの状態入力はdeploy-recovery-watchdog、snapshotの実I/Oはsnapshot-history |
| 証跡アップロード失敗の分類 | `tests/ci-stability.test.cjs` | OBSERVABILITY_FAILとCHECK_FAILを分離。rollback条件は緩めない |
| モバイル性能budget | `.github/workflows/mobile-performance.yml` + `.github/scripts/mobile-performance-budget.cjs` | workflow実装を別Nodeテストでsnapshotしない |
| Browser revenue smokeの実行経路 | `.github/scripts/browser-revenue-smoke.cjs` | workflowから外れないことはCI/収益境界なのでstatic guard可 |
| PR Gate / Deploy mode / path trigger | `tests/ci-guardrails.test.cjs` | 実行されなければ下位checkが成立しないCI境界に限定 |
| 法務ページ更新日整合 | `tests/full-integrity-audit.test.cjs` | `scripts/content-dates.cjs` |

---

## 第1弾で消したものの再点検（重要要素は残っているか）

| 削除ファイル | 再点検結果 |
|--------------|------------|
| pipeline-best-practices | **SWネットワーク優先・改行差のないキャッシュ世代**は `runtime-module-guards` に復元。CI自己検査は不要のまま削除 |
| growth-priority | **外部Google Fonts禁止**は `runtime-module-guards` に復元。docs文言固定は不要のまま |
| growth-migration | 旧パス実体は `deploy-cleanup`。**主要計測イベント名**は `runtime-module-guards` に復元 |
| http-check-utils | 汎用 util。本番ロジックではない → 削除維持で問題なし |
| main-responsibility-split | **分離モジュールが asset-sync / Service Worker先読みに含まれる**は `runtime-module-guards` に復元。JSは圧縮せず内容ハッシュ同期を契約とする |
| jp-guide-batch-20260805 | ランク段階・倍率の足し合わせ禁止・参加条件は **`article-fact-regression` に要点だけ復元** |
| intl-regional-guides-20260805 | hreflang・地域数値は `all-article-quality` / `intl-regional-accuracy` / `manual-intl-articles` が担当 |
| article-quality-audit-wave1 | 全体監査 `all-article-quality-audit` と重複 → 削除維持 |
| human-first-article-architecture | 構造・台帳は content / fact / all-article 側。特定記事全文スナップショットは過剰 |
| mobile-performance-phase1 | Lighthouse WFのメタ検査。性能保証は `mobile-performance.yml` と `mobile-performance-budget.cjs` が直接担当 |

---

## 第2弾でやったこと

### 1. `playpoint-regression` ダイエット

- **162ケース / 約3180行 → 29ケース / 約716行**
- 残す: `loadCalculatorContext` / `CALC_PURE` 系（計算・逆算丸め・共有URL・地域 spendUnit 等）
- 外した: blog/SEO/記事HTML/デプロイ文字列など、**他ファイルに既にある静的検査**

### 2. nine-fixes + audit-fixes 統合

- `playpoint-nine-fixes.test.cjs` + `playpoint-audit-fixes.test.cjs`
  → **`playpoint-product-guards.test.cjs` 1本**（Consent / SW / デプロイ / トップ文言 / AdSense 等）

### 3. intl 共通化

- 共通ヘルパ: `tests/helpers/intl-check.cjs`
- 類似クラスタ統合: `intl-use-eligibility` + `intl-weekly-accounts`
  → **`intl-topic-pages.test.cjs`**
- 固有条件が強いものは分離維持:
  - `intl-coupon-credit` / `intl-rank-maintenance` / `intl-platinum-diamond`
  - `intl-maintenance-calculators` / `intl-content-expansion` / `intl-rewards-quests`
  - `intl-regional-accuracy` / `intl-manual-content-sync`

### 復元ガード

- `runtime-module-guards.test.cjs`（削除しすぎ防止）

---

## 第3弾でやったこと（2026-08-19）

### GA4初期化

- `third-party-analytics-integration.test.cjs` を追加
- 許可後の初回 `page_view` 一回性、未許可時の非送信、二重初期化防止をVM上で検証
- `pendingEvents` / `flushPending` / `sendInitialPageView` / GA4 config完全一致などの重複static guardを削除

### 計算機入力検証

- `calculator-input-validation.test.cjs` を追加
- 有限値・HTML validity・min/max・呼び出し側制約を実際の戻り値で検証
- `Number.isFinite(value)` / `element.min` / `element.max` の存在検査を削除

### Consent

- Google Privacy & Messaging / TCF / Analytics・広告個別許可 / timeout / 再同意は `consent-state.test.cjs` のruntime検証を主担当にする
- `playpoint-product-guards` は公開設定導線・旧独自UI防止・共通広告Consent境界などに限定

---

## 第4弾でやったこと（2026-08-25）

- `blog-runtime-regressions.test.cjs` から、Browser Smokeの関数名・エラーメッセージを固定するownership meta guardを削除
- 本番revision取得のIPv4/retry契約は、直接ownerがまだないため維持
- `performance-hardening.test.cjs` から、`mobile-performance.yml` のschedule / Lighthouse version / CPU slowdown / budget script名をsnapshotするテストを削除
- Browser Smoke本体・Lighthouse workflow本体・性能budgetは変更せず、実行レイヤーの保証を維持
- `minify.cjs` の未実行JS minify対象リスト・仮想削減量計測を削除し、CSS圧縮とJS asset version同期の実契約へ一致
- preflightの圧縮後再実行を8テストファイルから配信境界owner 2ファイルへ縮小。全回帰と圧縮後JavaScript構文検証は維持

---

## 残しているコア

- 計算: `playpoint-calculation-contracts`, `playpoint-result-contracts`, `playpoint-safety-guards`, `main-calculator-ui`, `static-calculator-delivery`, `play-points-rounding-guide`, `calculator-input-validation`
- 計測・Consent: `analytics-core`, `third-party-analytics-integration`, `consent-state`, `calculator-funnel-behavior`, `calculator-funnel-analytics`
- ランタイムbehavior: `diary-save-behavior`, `region-navigation-behavior`, `service-worker-behavior`
- 事実: `common-pages-fact-ux`, `article-fact-regression`, `attention-country-classification`
- SEO/整合: `seo-hygiene`, `all-article-quality-audit`, `repository-integrity-audit`
- デプロイ/CI境界: `deploy-cleanup`, `ogp-mime-deployment`, `ci-guardrails`, product-guards 内デプロイ検査
- ブラウザ/本番: `browser-smoke.cjs`, `browser-revenue-smoke.cjs`, `mobile-performance.yml`
- 多言語: `intl-*` + `intl-topic-pages` + `manual-intl-articles` + `top-page-language-integrity`

---

## 記事追加時（検査は緩めない）

検査条件はそのまま。落ちる主因は「記事HTMLだけ足して生成物と静的導線を揃えていない」こと。

1. `blog/articles.json` へ載せる（非掲載は `listed: false`）
2. 本文に `support.google.com/googleplay` または `play.google.com/store/apps/editorial` の公式リンクを入れる
3. `node scripts/prepare-pr.cjs` を実行する（日付・アセット版はコミット済み値で固定）
4. 生成された sitemap / feed / `blog/index.html` の noscript / `sitemap.html` / 関連リンクを確認してコミットする

`node scripts/build-html.js` を env なしで回すとアセット版が時刻で変わり、再現性検査が落ちます。到達性検査はブログのJS一覧を数えず静的hrefを使います。3クリック超は観測値で、未到達だけをhard failにします。

---

## preflight の実行方針（2026-08-25 更新）

- **圧縮前:** 全 `tests/*.test.cjs` を1回
- **圧縮後:** 全JavaScript構文チェックと配信境界2ファイルだけ
  - `static-calculator-delivery.test.cjs`
  - `runtime-module-guards.test.cjs`
- これは既存preflightの実行内容を文書へ反映した訂正。今回テストを8本から2本へ減らしたのではない。
- 記事SEO・intl 全文監査は圧縮で壊れにくいため、圧縮後の二重実行から外す
- 日記保存は `diary-save-behavior`、地域表示は `region-navigation-behavior`、Service Worker fetch/cacheは `service-worker-behavior` を主担当にする
- `runtime-module-guards` は、分離モジュールがminify / asset revision / Service Worker等の共有配信境界から脱落しないことを担当する
- **PR・deployの全preflightは維持する。** false positive削減は検査を飛ばすのではなく、brittle testをbehavior contractへ置き換えることで行う

---

## 触る場所

| 用途 | 場所 |
|------|------|
| 本番 | `C:\Users\tomok\PlayPoint` / `katakata0522/PlayPoint` |
| 公開 | https://playpoint-sim.com/ |
| 使わない | `cli-auto/PlayPoint`（レガシー） |

## CI安定化の検査所有（2026-09-16）

第0章の実行環境・工程journal・retry記録は `tests/ci-stability.test.cjs`、性能sampleの欠損/重複/集約・追加測定は `tests/ci-performance-sampling.test.cjs` が所有する。runtime配置と共有helperの呼出境界は既存の `tests/browser-runtime-ssot.test.cjs` を更新して維持する。国際記事の測定対象は `lighthouse-suite.cjs` が所有し、workflowから同runnerが呼ばれることと合わせて検証する。個別画面・数式・保存データの回帰検査は削除しない。仕様と証跡の読み方は [CI_STABILITY.md](CI_STABILITY.md)。


## 第3章の整理判断（2026-09-17）

上の仕様別owner表が主担当の正本で、下の全件台帳は同じ文書内のファイル別索引。監査用の台帳をさらにCIで固定する自己目的のメタテストは追加しない。

- 旧「Free widget」の全文固定は、第2章で「翻訳された名称＋日本語の遷移先表示」に置換。static生成/実行時/ブラウザは異なる層のため維持。
- Browser helper名とIPv4ソース断片の存在固定は、実entrypoint失敗reportとHTTP transportの挙動検証へ置換。ネットワークretryの主担当は既存のreadinessテストへ集約。
- 公開398ページの全体監査と、著者・ゲーム・記事Roleの固有検査は対象範囲が違う。件数削減のためには削除しない。
- rollback、watchdog、snapshotはそれぞれ「当該run内の失敗条件」「別runからの状態判断」「復旧元の実I/O」が主責務。似たSHA表現だけを根拠に統合しない。
- exact文字列のうち、公式数値、URL、イベント名、ARIA契約、機密非公開、snapshot SHA、危険な旧機能防止は実契約なので残す。一般的なリファクタリングを妨げるprivate関数名は今後も当該領域を変更する時にbehaviorへ置き換える。
- 横断監査ファイルは単純移動・分割しない。名前が似ていても違う仕様のケースを落とす危険がある。各ファイルの全assertを一律に書き換えたという意味ではない。
- preflight/PR Gate/production/rollbackの実行回数・権限・ハード性能budgetは維持する。検査専用変更だけで不必要な本番再配信を増やすdeploy判定変更も採用しない。


## 個別監査・修正の第5回（2026-09-18）

S08完了後の次順として、基準930ケースに含まれる「計測・同意・広告」責務群69ケースを現行mainの実装と突合して個別精査した。PR #346 / #347はテスト基盤を変更しておらず、対象11ファイルは基準930コミット `cdf5e2999719edf8e96cafeeca3a205cd9364fae` と監査開始時mainで同一内容だったため、後発ケースを誤加算せず69ケースを基準件数へ加算する。

**基準930中149精査・781未精査。** 現行実行集合はPR #345時点961ケースから、重複3ケースをownerへ統合し、性能1ケースを別ownerへ移したため静的計算上958ケース。実件数・合否はPR Gate保存TAPを正本とし、件数固定テストは追加しない。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `consent-state.test.cjs` | 7 | 全件維持。GoogleFC/TCF、解析/広告の独立Consent、再同意、片側UNKNOWN、timeoutはいずれも状態遷移のbehavior保証 |
| `analytics-core.test.cjs` | 10 | 全件維持。許可外params・不正必須params・検索free text除去の汎用ownerをここへ集約 |
| `third-party-analytics-integration.test.cjs` | 7 | 全件維持。AdSense/GA4のロード順、Consent分離、retry、二重初期化防止は統合保証 |
| `calculator-funnel-behavior.test.cjs` | 7 | 全件維持。dedupe・Consent・生入力非送信を実APIで検証 |
| `calculator-funnel-analytics.test.cjs` | 3 | 3件とも保証は維持。#2のprivate変数名/DOM文字列禁止だけ削り、main→専用trackerの最小結線へ縮小。#3のmain結線staticはbehavior ownerができるまで残す |
| `third-party-resilience.test.cjs` | 2 | 全件維持。一時失敗後の実復旧 |
| `analytics-runtime-attribution.test.cjs` | 2 | 全件維持。外部gtag置換後の送信直前attribution |
| `analytics-state-boundaries.test.cjs` | 2 | 全件維持。壊れたstorageの隔離と有限pending queue |
| `article-navigation-observability.test.cjs` | 12 | 8件維持。性能1件を`ci-performance-sampling`へ移管。結果リンク分類1件は`calculator-funnel-analytics`、不正params1件と検索free text1件は`analytics-core`へ統合し重複削除 |
| `monetization-search-quality.test.cjs` | 9 | 保証は全件維持。広告経路はprivate callback名固定をやめ、公開面→共通runtime＋広告Consent用途の境界へ緩和。非広告5件は将来の責務移管候補だが今回削除しない |
| `measurement-baseline-contract.test.cjs` | 8 | 全件維持。通常の製品回帰ではなく2026-09-15監査証跡の改変防止ownerとして扱う |

### 今回の重複整理

- `article-navigation-observability` の「計算結果リンク分類」は既存 `calculator-funnel-analytics` が同じAnalytics sanitize境界を所有するため統合。
- 同ファイルの「必須paramsへ不正型」「search free text除去」は汎用 `analytics-core` ownerへ対照ケースごと吸収。
- 国際記事3地域の性能測定は `lighthouse-suite.cjs` が公開する `PAGES` を `ci-performance-sampling.test.cjs` から直接検査する。target名を別ファイルのソース文字列から探す方式は廃止。
- `calculator-funnel-analytics` は `calculatorFunnelStartedModes` 等のprivate変数名や `document.` / `.value` という実装表記を契約にしない。dedupe・Consent・生入力遮断はbehavior ownerへ委ねる。
- 広告経路は `whenAdsAllowed(loadArticleAdsense)` のようなcallback名完全一致を要求しない。公開HTMLが共通runtimeを読み、広告用途がConsent境界を通ることだけを高速static guardに残し、実広告要求はBrowser revenue smoke / third-party integrationが担当する。

公開HTML/CSS/JS、計算式、保存形式、記事、広告ID、Consent実装、workflow、権限、性能閾値は変更しない。今回の変更はテストと監査文書だけで、本番Deployを必要とする公開差分を作らない。


## 個別監査・修正の第6回（2026-09-18）

第5回に続き、基準930ケースに含まれる「計算機UI・first view・結果導線」8ファイル41ケースを現行mainの実装と突合して個別精査した。対象8ファイルは基準930コミット `cdf5e2999719edf8e96cafeeca3a205cd9364fae` と第5回完了時mainで同一内容だったため、後発ケースを混ぜず41ケースを基準件数へ加算する。

**基準930中190精査・740未精査。** 第5回後の実行集合958ケースから、`result-navigation-config` の「同一object instance」「deep freeze」という実装方式2ケースを「呼び出し側の変更が後続計算を汚染しない」1 behaviorケースへ統合するため、静的計算上957ケース。実件数・合否は当該PR Gate保存TAPを正本とし、件数固定テストは追加しない。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `main-calculator-ui.test.cjs` | 4 | 全件維持。通常獲得率/特別獲得率の可視化、冪等化、6地域copy、主要入力の初期DOMは利用者向けUI契約 |
| `mobile-first-view-contract.test.cjs` | 9 | 全件保証維持。入力DOMの再生成禁止をprivate source regexから既存node再利用behaviorへ変更。bootstrapはinline scriptを実行して判定。first-view配信は実ESM graph・asset revision・SW install precacheで検証 |
| `mobile-first-view-intro.test.cjs` | 4 | 全件維持。日本語冒頭の全文一致を廃止し、短さ・改行非依存・計算意図・static/hydration一致へ変更。title/metaの特定キーワード順はUI契約から外す |
| `calculator-result-guidance-visibility.test.cjs` | 1 | 維持。実render結果でdetails→購入確認→次アクションの表示順を検証 |
| `playpoint-result-contracts.test.cjs` | 8 | 全件維持。結果/共有/details順を4地域から6地域へ拡張。details見出しはconfig source文字列検索でなく実CONFIG値を検証 |
| `result-navigation-config.test.cjs` | 5 | 4保証へ整理。同一instance・deep freezeという内部方式を捨て、呼び出し側の変更が後続取得を汚染しないbehaviorへ統合。全リンク・6地域・coverage fail-closedは維持 |
| `share-behavior.test.cjs` | 4 | 全件維持。共有URLの生成・復元・境界値拒否はいずれも実API behavior |
| `ui-runtime-behavior.test.cjs` | 6 | 全件維持。keyboard、reduced motion、error locale、著者/埋め込み導線のruntime解決は実利用挙動 |

### 今回の過剰固定・重複整理

- first-viewが `insertAdjacentElement` や特定 `createElement` を使わないこと自体は契約にしない。既存の計算入力nodeがruntime後も同一であることを検証し、初期DOMの存在は既精査owner `static-calculator-delivery` が担当する。
- `playpoint-first-view-state` のソース断片 `mode===main` 等をregexで探さず、各公開6地域の実inline scriptを4シナリオで実行する。
- first-viewのimport引用符・SW文字列を固定せず、active ESM graph / `APP_MODULE_FILES` / 実SW installのprecache URLで保証する。
- 日本語first-viewの一文を全文snapshotしない。staticとhydrationの一致、強制改行なし、80文字以内、目標/必要/ポイントの意味を守る。
- UIテストからtitle/meta descriptionの特定キーワード並びを外す。SEO成果物の構造・公開整合は既存SEO ownerに任せ、UI側は可視本文の3つの計算意図を守る。
- result navigationは「同じobjectを返す」「deep freezeする」を要求しない。共有mutable singletonでもcloneでも、呼び出し側の変更が次の利用へ漏れないことだけを契約にする。

公開HTML/CSS/JS、計算式、保存形式、記事、コピー、結果ナビ設定値、workflow、権限、性能閾値は変更しない。今回もテストと監査文書だけを変更し、本番サイト挙動は変えない。


## 個別監査・修正の第7回（2026-09-18）

第6回に続き、基準930ケースに含まれる「記事探索・ブログ一覧・内部回遊」6ファイル30ケースを現行mainの実装と突合して個別精査した。対象6ファイルは基準930コミット `cdf5e2999719edf8e96cafeeca3a205cd9364fae` と第6回完了時mainで同一内容だったため、後発ケースを混ぜず30ケースを基準件数へ加算する。

**基準930中220精査・710未精査。** 今回はケース統合・削除を行わず、現行実行集合は第6回後と同じ957ケースを維持する。実件数・合否は当該PR Gate保存TAPを正本とし、件数固定テストは追加しない。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `article-discovery-retention.test.cjs` | 11 | 全件維持。4言語検索・section anchor・抽出境界・読書リスト安全性・上限・URL正規化はbehavior保証。diary週判定とoutcome reportはファイル内で別責務だが必要保証なので今回削除/移動しない |
| `blog-listing-ux.test.cjs` | 7 | 全件維持。検索/ゲーム名filter/page jump/公開controls/可視性/pagination contractを維持。カテゴリが今後も必ず4種類というtaxonomy固定をUI契約から除外し、scroll animation関数名の不存在も要求しない |
| `info-return-navigation.test.cjs` | 2 | 全件維持。同一origin referrerだけで言語を引き継ぎ、外部・偽origin・http・不正URLを拒否する実inline-script behavior |
| `internal-link-targets.test.cjs` | 4 | 全件維持。内部/外部分類・same-tab化・runtime external例外・公開HTML全走査を維持。正規化後HTMLの属性順・quote形式の完全一致だけを外し、href/target/relの意味を検証 |
| `japanese-navigation-sidebar.test.cjs` | 3 | 全件維持。公開記事のnext action・関連記事、本文/SEO非干渉、article role別の次行動を保証。3関連記事は現行デザイン契約として維持 |
| `top-article-calculator-funnel.test.cjs` | 3 | 全件維持。Retention/トラブル/比較記事の回答順序と計算機destinationを維持。CTA本文の特定文言snapshotを外し、配置・直接遷移・generated prompt重複なしを保証 |

### 今回の過剰固定整理

- ブログ一覧UIから `articles.json` のカテゴリが永久に4種類であることを要求しない。検索・ゲーム名filterはカテゴリtaxonomyとは独立したbehaviorとして検証する。
- 記事カードが可視である保証はCSS初期状態と既存Browser smokeが担当するため、`fade-in-up` / `setupScrollAnimations` / `scrollObserver` といったprivate実装名の不存在は契約にしない。
- 内部リンク正規化は、属性の並び順やquote形式まで完全一致させず、内部リンクがsame-tabになり、`noopener/noreferrer`だけが不要時に除かれ、`nofollow/sponsored`等の無関係なrelを保持する意味で検証する。
- 上位記事CTAは見出し・本文の特定文言を固定しない。Retention回答/問題解決/門檻回答の後にCTAがあり、正しい通常/逆算計算機へ直接遷移し、generic promptが重複しないことを契約にする。

`growth-critical-pages.test.cjs` と `japanese-guide-brand.test.cjs` はUI台帳に置かれているが、主責務がSEO意図・ブランド文言のため今回の30件には含めない。後続の内容/ブランド責務群で精査し、重複加算を避ける。

公開HTML/CSS/JS、記事本文、表示文言、検索ロジック、読書リスト仕様、ナビ設定、workflow、権限、性能閾値は変更しない。今回もテストと監査文書だけを変更し、本番サイト挙動は変えない。


## 個別監査・修正の第8回（2026-09-18）

第7回で保留したブランド/検索意図2ファイルと、基準930ケースに含まれるSEO・公開整合11ファイルを合わせ、13ファイル51ケースを現行mainの実装・生成器・公開成果物と突合して個別精査した。対象13ファイルは基準930コミット `cdf5e2999719edf8e96cafeeca3a205cd9364fae` と第7回完了時mainで同一内容だったため、後発ケースを混ぜず51ケースを基準件数へ加算する。

**基準930中271精査・659未精査。** 今回はケース統合・削除を行わず、第7回後の現行957ケースを維持する。実件数・合否は当該PR Gate保存TAPを正本とする。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `growth-critical-pages.test.cjs` | 4 | 全件維持。CTA順序は第7回ownerへ委譲し、ここはcanonical/analytics/article runtimeと検索意図を担当。TWトラブル記事の具体的fact文言snapshotとlatestの固定年をSEO契約から除外 |
| `japanese-guide-brand.test.cjs` | 3 | 全件維持。「Google Play Points 完全攻略ガイド」は意図的なブランドSSOT。記事ハブ・OGP・記事ヘッダー・RSS/Atomの一致とlegacy brand排除は正当な成果物契約 |
| `all-article-quality-audit.test.cjs` | 4 | 全件維持。全公開記事のcanonical/H1/author/公式source/関連導線/Article JSON-LD/FAQ整合を維持。meta description 35文字以上という任意閾値を廃止し、非空・placeholderなしへ変更 |
| `article-seo-normalize.test.cjs` | 6 | 全件維持。可視FAQとFAQPage同期、Article保持、robots/max-image-preview、check-onlyは実変換behavior |
| `author-hreflang.test.cjs` | 3 | 全件維持。日本語＋生成3言語の相互hreflang clusterと冪等同期、公開・生成プロフィール更新日時のISO形式と日付保持 |
| `human-sitemap-task-hub.test.cjs` | 2 | 全件維持。task destination・技術URL分離・full article list再生成防止を維持。emoji/見出しcopyと「60リンク未満」閾値を除外 |
| `manual-lp-hreflang.test.cjs` | 4 | 全件維持。manual LPの完全alternate cluster、FAQ責務分離、相互clusterを実成果物で検証 |
| `navigation-source-map.test.cjs` | 8 | 全件維持。全公開面・locale・遷移分類・generator ownership・pipeline inventoryを維持。「HTML100ページ超」「40工程超」「先頭/末尾関数完全一致」「dynamic RegExp不使用」という実装/規模固定を除外 |
| `ogp-mime-contract.test.cjs` | 1 | 維持。image/jpeg固定配信する.png互換URLの実体が全てJPEGであることはHTTP整合契約 |
| `public-navigation-contract.test.cjs` | 4 | 全件維持。全公開リンク、説明のないlocale crossing、fragment、偽ID/不正escapeを実監査 |
| `seo-head-audit-parser.test.cjs` | 4 | 全件維持。HTML entityとJSON-LD script終端のparser regressionをfixture behaviorで検証 |
| `seo-hygiene.test.cjs` | 7 | 全件維持。XML sitemap重複、Play Points scope、専用sitemap分離、非対象記事混入、地域top/Q&Aの意味を保証 |
| `sitemap-information-hierarchy.test.cjs` | 2 | 全件維持。H1→目的説明→secondary groupsという構造をcopy非依存で検証し、比較導線はhref一意＋可視labelの意味で確認 |

### 今回の過剰固定整理

- 検索順位「4〜15位」のような一時的観測値をテスト名・契約の根拠にしない。優先検索ページが検索意図を保つことだけを保証する。
- article CTAの配置/destinationは第7回の `top-article-calculator-funnel` がowner。SEO側はcritical articleのcanonical・計測runtime・indexable metadataを担当する。
- meta descriptionにSEO上の必須最小文字数はないため「35文字以上」を品質gateにしない。非空、placeholder/template残存なしを守る。
- human sitemapは目的別hubであることを、主要task destinationとfull-list非生成で保証する。emoji・見出し本文・総リンク数60未満は契約にしない。
- navigation inventoryは「100ページ以上」「40工程以上」のような規模閾値を品質指標にしない。空でない完全走査、6locale、未分類0、generator/pipelineの実捕捉を保証する。
- pipeline scannerはidentifier boundaryの入出力behaviorを守り、内部で `RegExp` を使う/使わないという実装方式は固定しない。
- human sitemap hierarchyは具体的H1/lead copyではなく、primary heading→purpose lead→secondary navigationの順序を守る。比較表リンクも表示文言全文ではなく一意href＋可視labelを契約にする。

公開HTML/CSS/JS、記事本文、ブランド文言、SEO metadata、canonical/hreflang、sitemap、feed、workflow、権限、性能閾値は変更しない。今回もテストと監査文書だけを変更し、本番サイト挙動は変えない。


## 個別監査・修正の第9回（2026-09-18）

基準930ケースに含まれる「Play Points本体の公式事実・ランク条件・獲得率の意味」8ファイル65ケースを、現行Google公式ヘルプ、現行mainの地域SSOT、公開記事・LP・最新情報ハブと突合して個別精査した。対象8ファイルは基準930コミット `cdf5e2999719edf8e96cafeeca3a205cd9364fae` と第8回完了時mainで同一内容だった。なお `campaign-lp-meaning-consistency` と `status-lp-meaning-consistency` はループ内で `test()` を生成するため、単純なsource declaration数ではなく実行時ケース数4件・6件として基準件数へ加算する。

**基準930中336精査・594未精査。** `common-pages-fact-ux` の「アプリモジュール変更でSW用指紋が変わる」1ケースは、既精査owner `runtime-module-guards.test.cjs` が実ESM・内容改訂・precacheまで同等以上に保証済みのため統合する。第8回後957ケースから静的計算上956ケース。実件数・合否は当該PR Gate保存TAPを正本とする。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `about-playpoints-current-official.test.cjs` | 4 | 全件維持。日本の獲得対象・5ステータス・常設/個別特典境界を維持。更新日だけ固定日snapshotから内容日SSOTとの一致へ変更 |
| `article-fact-regression.test.cjs` | 27 | 全件維持。週次3制度、ランク条件、期限、支払/参加条件、誇張防止などの事実回帰owner。公式「獲得対象」ページ間でGoogle Oneの記載差があるため、特定サービス名の必須化ではなく一次情報の範囲を超えて一般化しない契約へ変更 |
| `campaign-lp-meaning-consistency.test.cjs` | 4 | 全件維持。2x/3x/waitの入力は「倍率」ではなくGoogle Play表示の特別獲得率であることを保証 |
| `common-pages-fact-ux.test.cjs` | 6 | 5ケース維持・1件既存ownerへ統合。地域数値をJP/US/KR/TWからHK/INを含む6地域へ強化。巨大な混在テストは公開トップの獲得率意味/入力境界へ縮小 |
| `latest-hub-operations.test.cjs` | 12 | 全件維持。確認日・次回確認日・鮮度・日付妥当性・運用禁止事項を維持。content-datesのprivate変数名固定をSSOT値一致へ、Consent配線のsource regexを実components VM behaviorへ変更 |
| `live-deploy-base.test.cjs` | 公開・CI | verified本番revisionだけをDeploy差分基準として採用し、不一致・未検証状態はfail-closedにする |
| `status-lp-meaning-consistency.test.cjs` | 6 | 全件維持。Silver/Gold/Diamond LPの特別獲得率意味と削除済み週平均の再発防止 |
| `status-platinum-meaning.test.cjs` | 2 | 全件維持。Platinum LPの特別獲得率意味と月/日平均表示を維持 |
| `trust-pages-consistency.test.cjs` | 4 | 全件維持。実配信中のAdSense/Rakuten affiliate、登録不要terms、human sitemap regional hub整合を保証 |

### 現行一次情報との照合で確認した境界

- 日本の通常ウィークリーリワードはシルバー以上、金曜更新。Play Pass加入者向け週次ボーナス/ブースターは日本を含む対象地域で木曜更新。Play Pass加入によるGoldステータス特典は仏・独・米・英のみで、日本は対象外。この3制度を同一視しない。
- 日本の公式「ポイントを貯める」案内には、現在の新しいページでアプリ/ゲーム、アプリ内・ゲーム内購入/定期購入、書籍が列挙される一方、別の現行公式ページにはAndroidからのGoogle One定期購入も残る。テストは片方のサービス例を唯一の正本にせず、公式URLと「未確認サービスを対象と断定しない」境界を守る。
- 地域別ランク・通常獲得率は6地域の現行SSOTと照合。香港は5レベル、インドはPlatinumが最高の4レベルである差もテストへ含める。

### 今回の過剰固定・重複整理

- `about-playpoints` の更新日 `2026-09-14` をテストへ二重記載しない。内容日台帳の値と公開meta/JSON-LD/可視日付が一致することを保証する。
- Google Oneという1サービス名の存在だけを「日本の現在獲得対象」の証明にしない。一次情報ページ間の記載差を許容しつつ、YouTube Premium等の未確認サービスを公式対象と断定しない。
- `common-pages-fact-ux` の計算JS private式・ゲームポータル順序・アフィリエイト文言を1ケースへ詰め込まず、公開トップの意味とinput boundaryに限定する。計算behaviorは計算owner、ゲーム導線は各UI owner、広告/affiliateは収益/法務ownerが担当する。
- app module revisionの内容変更検知は `runtime-module-guards` が実import・revision・Service Worker precacheまで検証済みのため重複1件を削除。
- latest hubのcontent-dateはprivate変数名やsource断片を固定せず、公開ページから抽出した確認日と内容日SSOTの一致を契約にする。
- latest hubのConsent経路は `isLatestPage` 等のprivate変数名を探さず、実 `blog/components.js` を `/latest/` として実行しサイトルートのConsent managerを要求することを確認する。

公開HTML/CSS/JS、記事本文、公式数値、ブランド、保存形式、workflow、権限、性能閾値は変更しない。今回もtests/docsのみの変更で、本番サイト挙動は変えない。


## 個別監査・修正の第10回（2026-09-18）

基準930ケースに含まれる「記事構成・台帳・コンテンツ役割」7ファイル39ケースを、現行記事台帳・記事Role監査・静的記事ハブ・redirect・生成器・公開HTMLと突合して個別精査した。対象7ファイルは基準930コミット `cdf5e2999719edf8e96cafeeca3a205cd9364fae` と第9回完了時mainで同一内容だったため、39ケースを基準件数へ加算する。

**基準930中375精査・555未精査。** 今回はテストケース自体の削除・統合は行わない。第9回直後は956ケースだったが、並行してmainへ入ったPR #353が基準930外の回帰1ケースを追加したため、Wave 10マージ後の現行実行集合は**957ケース見込み**。3クリックという固定深度はhard gateから外すが、**トップから静的導線で到達できない記事は引き続きpreflightを失敗**させる。深度は改善候補として観測・出力する。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `article-content-audit-regression.test.cjs` | 8 | 全件維持。記事主回答順序、年齢/期限/海外過去条件/抽選、全記事ID一意、関連記事正規化は成果物・事実境界 |
| `article-quality-polish.test.cjs` | 6 | 全件維持。多言語ゲーム記事UI・共通説明・日付meta・author heading・table overflowを維持。著者profile「60件以上」という履歴件数snapshotだけ除外 |
| `changelog-hygiene.test.cjs` | 2 | 全件維持。Latestは先頭1件だけという意味を維持し、v2.4.0/v2.3.2の固定version snapshotを除外。韓国語混入防止も文全体一致から語境界へ縮小 |
| `content-structure.test.cjs` | 10 | 全件維持。カテゴリ・redirect・answer-first・Role CTA・比較表・台帳/静的一覧・到達性・deep runtime・legacy intro・knowledge boundaryを保証。4カテゴリ固定/3クリックhard limit/private source/copy/layout固定を整理 |
| `jp-cash-conversion-intent.test.cjs` | 2 | 全件維持。現金化/PayPayの検索意図と更新日/公式確認日分離を維持。title/H1/結論全文snapshotを意味検査へ変更 |
| `play-points-content-evolution.test.cjs` | 7 | 全件維持。記事台帳一意、週次/Quest/無料/買い切り/継続課金の役割分離、第三者決済混入防止は固有コンテンツ契約 |
| `tw-rank-cost-intent-boundaries.test.cjs` | 4 | 全件維持。100點/levels/白金鑽石費用ownerのscope分離を維持し、見出し・CTA全文snapshotを100點・公式閾値・owner link・direct calculator destinationへ置換 |

### 今回の過剰固定・責務整理

- 記事カテゴリを「永久に4種類」と固定しない。公開記事が非空カテゴリを持ち、そのカテゴリが静的記事ハブの `data-topic-cluster` と同期することを保証する。runtime側は未登録カテゴリもfallback表示できる現行設計。
- 統合済み「反映されない」旧記事は301・台帳除外・sitemap除外・canonical正本を契約とし、統合先本文の特定2文や英語関連記事文脈まで固定しない。
- Article Roleの全公開記事監査は専用owner `article-role-next-action-audit.test.cjs` に任せ、`content-structure` は `insertStaticPrompt` のunit behavior（冪等・回答後・詳細前・retention非生成）へ限定する。
- 「トップから3クリック以内」は一般的な改善目安であり絶対的な公開要件ではないため、4クリック以上だけを理由にPR/Deployを落とさない。**到達不能はhard failのまま**。推奨3クリック超はログへ出して改善対象として残す。
- deep URLのConsent境界は `third-party.js` のprivate変数名やquerySelector断片ではなく、公開深層ページが共通runtimeをroot-relativeで配信する成果物契約に変更する。
- `knowledge-boundary__grid` という特定レイアウトclassの禁止をやめ、knowledge boundaryが存在する場合に見出しと説明を持つ意味契約へ変更する。
- 日本語著者profileの「60記事以上」は現状件数snapshotなので廃止し、対象が空でないこと＋各profileが見出し階層を汚さないことを保証する。
- changelogはversion番号を固定せず、timeline先頭だけがLatestであることを保証する。
- JP cash conversion / 台湾rank-costは見出し・CTA全文ではなく検索意図、owner link、公式閾値、direct destinationで責務を守る。

公開HTML/CSS/JS、記事本文、記事台帳、redirect、sitemap、計算式、保存形式は変更しない。変更対象はtests、検査用scripts、preflight表示名、監査文書のみで、本番サイト挙動は変えない。


## 個別監査・修正の第11回（2026-09-18）

基準930ケースに含まれる「ゲーム固有の価格・課金経路・深掘りガイド」9ファイル73ケースを、現行のゲームSSOT、verification state、公式source URL、生成済みゲーム計算機・深掘り記事・記事台帳・検索index・sitemapと突合して個別精査した。対象9ファイルは基準930コミット `cdf5e2999719edf8e96cafeeca3a205cd9364fae` とWave10完了時mainで同一内容だったため、73ケースを基準件数へ加算する。

**基準930中448精査・482未精査。** `game-guide-article-hub` の「blog runtimeがdeep game guide用regexをsource文字列として持つ」1ケースは、同ファイルの `sanitizeArticleFile` 実関数をVM実行して許可/拒否境界を直接確認するbehavior caseが同等以上を保証しているため統合する。Wave10後957ケースから静的計算上956ケース。実件数・合否は当該PR Gate保存TAPを正本とする。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `game-earn-rate-copy.test.cjs` | 1 | 維持。公開ゲームページの旧「倍率/1%」表現復活防止を成果物で確認し、generator source文字列の二重固定を除外 |
| `game-guide-article-hub.test.cjs` | 13 | 12ケース維持・1件統合。17本exact、2026-09-13 exact、装飾class群、private regex source固定を除外し、catalog一意性・manifest/filter・検索index・canonical/sitemap・実sanitize・記事Role・冪等修復を維持 |
| `game-guide-text-safety.test.cjs` | 2 | 全件維持。タイトル/関連ラベルのHTML escapeとscript/style除外は直接security/data behavior |
| `game-seo-depth.test.cjs` | 9 | 全件維持。FGOの確認済み価格/330回、原神price snapshot、モンストWeb商品、ブルアカfail-closedを維持。公開HTML側の数値はGAME_SEO SSOTから導出 |
| `game-seo-expanded.test.cjs` | 15 | 全件維持。スタレ/ZZZ/ウマ娘/プロセカ/NIKKE/学マスのverification stateとfail-closedを維持。生成HTMLの重複数値はSSOT同期へ変更 |
| `game-seo-wave3.test.cjs` | 10 | 全件維持。ポケポケ/PAD/アークナイツ/ドッカン/鳴潮の確認済みmechanicsと未確認price分離。深掘り本文の数値はSSOTから導出し、旧全文card snapshotは危険な旧price claimへ一般化 |
| `game-seo-wave4.test.cjs` | 9 | 全件維持。HBR/崩壊3rd/ファンパレ/Reverse:1999のWeb決済・Google Play境界を維持。guide数値はWave4 SSOTから導出し、旧全文card snapshotを旧固定price claimへ一般化 |
| `game-seo-wave5.test.cjs` | 11 | 全件維持。プロスピA/Pokémon GO/eFootballの購入経路・地域別rate・portal・sitemapを維持。source「4件以上」、HTML 7000文字以上、h2 5個以上という任意量閾値を廃止 |
| `game-thumbnail-assets.test.cjs` | UI・導線 | ゲーム記事一覧の公式アイコン・出典台帳・OGP分離・本文非表示を保証する |
| `rescued-pad-and-articles.test.cjs` | 3 | 全件維持。PAD全locale、救出記事の台帳/著者/公式source/関連記事、専用OGP実体と重複防止を維持。#168時代のCSS class禁止は記事design ownerへ委譲 |

### 今回の事実契約と過剰固定の分離

- FGOの聖晶石価格、330回確定召喚、PADパス980円、モンストWebショップ190個/月1回200個、ウマスク980円など、現在も公式一次情報と整合する確認済み値はSSOT側の事実契約として維持する。
- ただし同じ値をSSOT・親計算機・深掘り記事テストへ何度もリテラルで書かない。SSOTの確認済み値と公開成果物の同期を検証し、値更新時に「正しい変更なのに複数snapshotを手修正する」構造を解消する。
- `verification=official` / `current-published-price-snapshot` / `*-price-recheck-pending` と `publishGooglePlayPrices=false` の区別を維持する。公開一次情報で現行価格を固定できないゲームは自由入力へfail closedし、旧priceや固定天井円額を復活させない。
- deep guide catalogは「17本」という当時の件数ではなく、非空・ID/file一意・正規path・Article Role・manifest/search/filter同期を契約にする。
- game guideのofficial verification dateは `2026-09-13` をテストへ再記載せず、記事catalogのmodified日とverification registryが一致することを保証する。
- blog runtimeのdeep guide許可はprivate変数名/regex sourceではなく、実 `sanitizeArticleFile` を実行して正常pathを通し、path traversal/URL/query/未登録pathを拒否するbehaviorをownerにする。
- Wave5の「sourceが4件以上」「HTML 7000文字以上」「h2が5個以上」は品質そのものではないため廃止し、Google Play公式sourceを含むこと、HTTPS source、購入経路分離、必要sectionの存在へ変更する。
- 救出記事の古い `btn-clean-shimmer|clean-accordion|pro-con-grid` class禁止は履歴design snapshotのため外し、Article Design System/browser smokeへ委譲する。

公開HTML/CSS/JS、ゲームSSOT、価格、記事本文、記事台帳、検索index、sitemap、計算式、保存形式、workflowは変更しない。tests/docsのみの変更で本番サイト挙動は変えない。


## 個別監査・修正の第12回（2026-09-18）

基準930ケースに含まれる「記事生成・日付・Role・ゲーム生成SSOT・FAQ同期」16ファイル64ケースを、現行SSOT・生成器・公開成果物・冪等性・fail-closed境界と突合して個別精査した。対象16ファイルは基準930コミット `cdf5e2999719edf8e96cafeeca3a205cd9364fae` とWave11完了時mainで同一内容だったため、64ケースを基準件数へ加算する。

**基準930中512精査・418未精査。** 今回はケース削除・統合なし。現行実行集合は956ケースを維持する。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `article-content-navigation-normalize.test.cjs` | 7 | 全件維持。関連記事挿入/保持/scope note/check-only/冪等/自己リンク拒否はtransform behavior |
| `article-date-contract.test.cjs` | 6 | 全件維持。更新日と公式確認日の意味分離・legacy meta保持・冪等・全件同期を維持。記事数100超という任意閾値を実inventory件数との一致へ変更 |
| `article-role-context-required.test.cjs` | 2 | 全件維持。relativePath必須と国際contextual CTA例外の実契約 |
| `article-role-next-action-audit.test.cjs` | 1 | 維持。全件Role/CTA監査。各Roleが必ず1件以上存在する状態snapshotを外し、別SSOTのarticle inventory件数と全Role集計一致へ |
| `article-role-registry.test.cjs` | 6 | 全件維持。Role定義・全記事分類・代表job分類・未知記事fail-closedはプロダクト契約 |
| `blog-index-sync.test.cjs` | 5 | 全件維持。台帳→静的新着/カテゴリ、非掲載除外、未知カテゴリfail-closed、PR準備pin、人向けsitemap同期 |
| `build-io-boundaries.test.cjs` | 6 | 全件維持。I/Oなしtransform、asset hash更新、地域補正、price safetyを維持。read回数exactを外し、対象外write禁止・1同期内write churn抑止・再実行冪等へ |
| `build-output-equivalence.test.cjs` | 2 | 全件維持。改行境界のみ許容しsemantic/internal whitespace driftは拒否 |
| `build-pipeline-simplification.test.cjs` | 2 | 全件維持。必要な最終化順序/手動国際記事所有権を維持。hreflang=2回、asset=1回、game hub=1回のexact call countを最低必要回数＋順序へ変更 |
| `content-date-separation.test.cjs` | 4 | 全件維持。build dateとcontent date分離、top/sitemap/build-targetsのSSOT一元化 |
| `editorial-summary-integrity.test.cjs` | 3 | 全件維持。壊れたmarker cleanup・空行正規化・自動対象のcanonical block一意 |
| `game-page-locale-predicate.test.cjs` | 3 | 全件維持。canonical localeのgame path判定と不正path拒否 |
| `game-page-ssot.test.cjs` | 5 | 全件維持。locale game set・sitemap/date・override・同期passをSSOTで保証 |
| `game-seo-common.test.cjs` | 6 | 全件維持。required edit/fail-closed/writer/範囲指定/title ownershipを維持。read/write各1回exactをscope・order・再実行無writeへ変更 |
| `localized-top-targets.test.cjs` | 3 | 全件維持。locale ID leaf SSOT・top/article target整合 |
| `lp-faq-sync.test.cjs` | 3 | 全件維持。可視FAQをJSON-LD正本としbyte-idempotent/manual LP一致 |

### 今回の過剰固定整理

- 公開記事総数を「100件超」と固定しない。日付同期が監査する件数と、同じSSOTから取得した実article inventory件数が一致することを保証する。
- Article Roleは「全Roleが常に1件以上存在」を要求しない。記事の追加・統合で一時的に0件になるRoleを品質低下とみなさず、全監査記事がちょうど1Roleへ数えられ、failuresが0であることを保証する。
- Article Role全件inventoryで `en/ko/tw` をテスト側に二重記載せず、別の日付契約inventoryと全件数を突合する。
- build I/Oはread回数そのものを仕様にしない。対象外writeをしない、1同期で同一targetを無意味に何度もwriteしない、asset変更を次回runで再評価する、2回目は不要なwriteをしない、欠損契約はfail closedすることを保証する。
- build pipelineは同義な安全工程の追加で落ちないよう、exact invocation countではなく「必要工程が存在し、依存する最終化順序が守られる」ことを契約にする。
- game SEO共通replacementもread回数exactを外し、日本語game scope、replacement順序、non-JA非干渉、再実行無writeを保証する。

公開HTML/CSS/JS、記事本文、記事台帳、Role定義、content date、game SSOT、FAQ、生成器、workflowは変更しない。tests/docsのみの変更で本番サイト挙動は変えない。


## 個別監査・修正の第13回（2026-09-18）

基準930ケースに含まれる「Site Shell・公開出力差分・runtime差分比較」7ファイル33ケースを、現行shared renderer、同期器、公開成果物比較、runtime differential comparator、PR Gate配線と突合して個別精査した。対象7ファイルは基準930コミット `cdf5e2999719edf8e96cafeeca3a205cd9364fae` とWave12完了時mainで同一内容だったため、33ケースを基準件数へ加算する。

**基準930中545精査・385未精査。** ケース削除・統合なし。Wave13自体は件数を増減しないが、並行PR #357が基準930外の回帰2ケースを追加したため、現行実行集合は**958ケース**。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `lp-monetization-idempotency.test.cjs` | 2 | 全件維持。managed収益sectionの一意性とcanonical byte-idempotencyを維持。見出し全文をmarkerにせず、canonical section/classで識別 |
| `refactor-output-equivalence.test.cjs` | 6 | 全件維持。public manifestの追加/削除/変更、byte比較、symlink拒否、固定build env、隔離build、repeat差分証跡はrefactor safetyの主owner |
| `refactor-runtime-comparison.test.cjs` | 4 | 全件維持。runtime differential、数値/markup regression、required module欠損、PR Gate配線を維持。6000/2000/1000等のケース数閾値と特定source文字列mutationを一般化 |
| `site-shell-calculator-header.test.cjs` | 5 | 全件維持。registry/香港・インドfallback/byte-canonical/drift repair/build順序を維持。6ページ/4button/4link/ARIA手書きmapの二重固定を除外 |
| `site-shell-footer.test.cjs` | 6 | 全件維持。renderer escape/markup ownership/legacy removal/canonical footer/fallbackを維持。各localeのexact 6-link snapshotと固定copyright年を意味契約へ変更 |
| `site-shell-header.test.cjs` | 5 | 全件維持。Country & Region Guide legal境界/byte-canonical/drift repair/build順序を維持。3 target/4 links/6 linksのexact countをregistry駆動へ |
| `site-shell-legal-nav.test.cjs` | 5 | 全件維持。privacy/termsの共通nav、偽言語切替拒否、migration/idempotency/build順序を維持。checked=2はLEGAL_NAV_TARGETS件数から導出 |

### 今回の過剰固定・実装改善

- Site ShellのStage 12A/B/Cという実装段階名を契約にしない。現在のshared registry/renderersがSSOTであり、target追加時に「件数が変わっただけ」で落ちないようにする。
- footerはexact 6 href配列をテスト側へ二重記載せず、locale home・author/verification・privacy・terms・href一意性・Google disclaimer・copyright形式を保証する。
- fixed-page headerはtarget=3、navLinks=4/6を固定せず、registry全targetがimmutableで有効なnavigationを持つことを保証する。Country & Region GuideのHK/IN導線とlegal分離は厳格に残す。
- calculator headerはtarget=6、regionButtons=4、links=4を固定しない。profile配列が非空・region id一意・activeRegion有効・ARIA非空であることを保証し、HK/INの「他地域ルールである」fallback文言は専用契約として残す。
- renderer本体 `renderCalculatorHeader` も同じ理由で4/4固定を外し、非空＋unique region idへ一般化する。現行profiles/公開HTMLの出力は変えない。
- runtime differentialのcoverageをmain>6000/reverse>2000/pure>1000で固定せず、4種類すべてが正の実行件数を記録しmismatch 0であることを保証する。
- runtime regression fixtureはJP Silver=1.25や `<dl>` 完全一致をmutation pointにせず、対象意味を保ったままcurrent sourceへ適応する。
- PR Gate checkoutは `fetch-depth: 2` 完全一致ではなく、base revisionを取得できる2以上またはfull fetchを許容する。

公開HTML/CSS/JS、Site Shell profiles、リンク文言、記事本文、計算式、保存形式、workflowは変更しない。rendererの固定件数制約だけを一般化するため `scripts/site-shell.cjs` を変更する。現行profile入力の出力不変は、complete preflight内のSite Shell byte-canonical/idempotency契約とChromiumで確認する。条件付きbuild-refactor/runtime比較レーンは今回の変更分類では対象外ならskipを正しく扱う。


## 個別監査・修正の第14回（2026-09-18）

「公開・CI」カテゴリ10ファイルを実査した。基準930に存在するのは8ファイル57ケースで、`preflight-execution-contract.test.cjs` 8ケースと `syntax-verifier-execution.test.cjs` 1ケースは基準930後の追加なので、現行品質として精査するが基準進捗には加算しない。

**基準930中602精査・328未精査。** Wave14自体は現行ケース数を増減せず、PR #357〜#361までを含む現行実行集合は**959ケース**を維持する。

| 対象 | 基準ケース | 現行ケース | 判断 |
|---|---:|---:|---|
| `ci-guardrails.test.cjs` | 10 | 10 | 全件維持。必須PR Gate、Deploy ownership、production Chromium、rollback境界を維持。artifact保持7日・timeout15分・fetch-depth=2のチューニング値をbounded contractへ変更 |
| `ci-stability.test.cjs` | 11 | 11 | 全件維持。phase failure伝播、CI evidence、navigation retry、runtime setup、observability failure区別を維持。navigation最大3回をexported SSOTから導出 |
| `deploy-cleanup.test.cjs` | 11 | 10 | 基準11ケースを全件精査。既に現行では「厳密mirror」と「別管理領域保護」が実rsync引数の1 behavior caseへ統合済み。retry 7/5回の二重固定をshell policy SSOT＋有限上限へ変更 |
| `deploy-impact-classifier.test.cjs` | 7 | 9 | 基準7件全維持＋後発2件も精査。公開/非公開/ビルド入力/未知root/CLI判定は現在のfail-closed設計として妥当 |
| `deploy-revision-readiness.test.cjs` | 4 | 4 | 全件維持。stale read許容・exact SHA必須・bounded retry・IPv4/no-cache transport |
| `ogp-mime-deployment.test.cjs` | 2 | 2 | 全件維持。JPEG実体の互換PNG URLと実Content-Type検査 |
| `public-deployment-tree.test.cjs` | 5 | 5 | 全件維持。root allowlist、unknown fail-closed、明示staging、repository root直deploy拒否 |
| `workflow-step-ids.test.cjs` | 7 | 7 | 全件維持。step key/id重複をworkflow全件で検出し、heredoc等のfalse positiveを避ける |
| `preflight-execution-contract.test.cjs` | 基準外 | 8 | 後発8件を全件精査。必須配信境界欠損、空回帰集合、pre/post-minify順序、実TAP証跡、失敗保存、保存先I/O失敗をbehaviorで検査しており維持 |
| `syntax-verifier-execution.test.cjs` | 基準外 | 1 | 後発1件を精査。実CLIでowned JSの構文破損・必須ファイル欠損を検出し、docs/testsを対象外にする実行契約として維持 |

### 今回の過剰固定整理

- PR Gateのartifact retentionを「必ず7日」、job timeoutを「必ず15分」と固定しない。retentionは1〜30日、PR Gate timeoutは5〜60分の有限範囲を要求し、運用調整だけでテストを壊さない。
- Deploy checkoutの `fetch-depth: 2` 完全一致をやめ、base diffに必要な履歴を持つ `0`（full）または2以上を許容する。
- browser navigation retryの上限値は `.github/scripts/browser-navigation-retry.cjs` の `MAX_NAVIGATION_ATTEMPTS` をSSOT化し、テスト側へ3を二重記載しない。現在値3は維持し、1〜5の有限範囲を安全境界とする。
- deploy transportの `DEPLOY_MAX_ATTEMPTS=7` / `DEFAULT_MAX_ATTEMPTS=5` はshell policyから読み、実transportがその上限で止まることを検証する。値そのものは変更せず、2〜10の有限範囲とmain>=auxiliaryを保証する。

### 維持した厳格な安全網

- public deploymentは明示allowlist stagingのみで、repository rootを直接rsyncしない。
- unknown rootは無視せずfail-closed側へ送る。
- verified snapshotは本番変更前に検証し、rollback revisionをexact 40-char SHAで固定する。
- transient network errorだけを再試行し、非通信エラーは即失敗する。
- production Chromiumはverified publicationより前、失敗時rollback対象となる。
- preflightは必須検査欠損・空集合・TAP保存失敗を成功扱いしない。
- CI evidenceは任意env・step outputs・event secretを保存しない。
- workflow step ID重複、owned CI JS構文破損、OGP MIME不整合をfailさせる。

公開HTML/CSS/JS、deploy先、retry実値、workflow順序、公開allowlist、rollback仕様は変更していない。CI helperでnavigation retry ceilingをSSOT化し、tests側のチューニング値固定だけを整理する。

## 個別監査・修正の第15回（2026-09-18）

基準930ケースに含まれる「計算・入力面」4ファイル31ケースを、現行mainの計算実装・地域設定・6地域公開HTMLと突合して個別精査した。4ファイルはいずれも基準930コミット `cdf5e2999719edf8e96cafeeca3a205cd9364fae` とWave14完了時mainで同一内容だったため、31ケースを基準件数へ加算する。

**基準930中633精査・297未精査。** 今回はテストケース自体の削除・統合を行わず、現行実行集合は**959ケース**を維持する。公開HTML/CSS/JS・計算式・表示文言・地域設定値・保存形式は変更しない。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `calculator-input-validation.test.cjs` | 3 | 全件維持。有限値、HTML validity、呼び出し側/HTML側の厳しい境界を実入力behaviorで検証しており、実装詳細依存はない |
| `decimal-inputmode.test.cjs` | 2 | 全件維持。数値入力の意味に対応するmobile keyboard契約。テスト名の「every calculator locale」に合わせ、既に同じ正しいHTMLを持つHK/INも対象へ追加 |
| `interactive-input-surfaces.test.cjs` | 7 | 全件維持。ゲーム・各地域トップ・points-cost・maintenanceの実入力面を保証。ゲームディレクトリ21件以上という規模snapshotと、JA/EN差分2パスの完全一致配列を意味契約へ変更 |
| `playpoint-calculation-contracts.test.cjs` | 19 | 全件維持。通常/逆算、獲得率、丸め、年末、必要ポイント、1728例、KR単位、結果詳細を維持。「次の1ランクだけ」「JPは5ステータス」「option位置固定」を設定値・有効遷移・重複なしの契約へ変更 |

### 今回の過剰固定・不足整理

- ゲーム計算機の入力保証に「公開ゲームが21件以上」を混ぜない。ゲーム出力inventoryは既精査のgame SSOT ownerへ任せ、このテストは存在する公開ゲーム計算機が必要入力を持つことだけを保証する。
- JA/ENの入力差分を2つのファイル名完全一致で固定しない。差分がある場合はmaintenance LPであり、計算機本体へ `mode=main` で渡す役割を持つことを検証する。
- Bronzeの目標を「optionが必ず1件」と固定しない。現在ランクから進める設定済み昇格先を含み、未知・重複targetを出さないことを保証する。将来、正当な遠い目標選択を追加してもテストだけが妨げない。
- status selectorの5件固定をやめ、JP設定のstatus数と実option数・一意性を照合する。
- ゴールド→プラチナの`1728`例は残すが、`options[1]`という配列位置には依存せず、`statusLabel`で対象遷移を特定する。
- `decimal-inputmode` はHK/INを取りこぼしていたため6地域へ補完し、現行HTMLがすでに正しいことを確認した。

公開サイト挙動は変更していない。今回の変更はtests/docsのみで、現在の「維持＋次ランク」実装もそのまま残る。ただしテストは、その実装方式自体ではなく利用者に提示するtargetが設定上有効で重複しないことを契約とする。


## 個別監査・修正の第16回（2026-09-18）

基準930ケースに含まれる「地域コア」4ファイル10ケースを、現行mainの6地域HTML・地域生成器・runtime設定・実ESM依存グラフ・Service Worker install要求と突合して個別精査した。対象4ファイルは基準930コミット `cdf5e2999719edf8e96cafeeca3a205cd9364fae` からWave15後まで同一で、PR #364後の地域関連コードにも競合する変更はない。

**基準930中643精査・287未精査。** ケース数は増減せず、PR #364のGateで確認された現行実行集合**959ケース**を維持する。公開HTML/CSS/JS・地域数値・表示文言・遷移挙動は変更しない。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `attention-country-classification.test.cjs` | 4 | 全件維持。6地域導線・HK/IN専用条件・ブラウザ言語だけで国を断定しない境界・内容日整合を維持。6地域を列挙した英文1文の完全一致だけを除外 |
| `region-expansion.test.cjs` | 1 | 維持。HK/IN生成結果とruntime configを直接検証し、config/navigationソース文字列の二重固定を除去 |
| `region-navigation-behavior.test.cjs` | 4 | 全件維持・変更なし。URL優先、保存値、segment誤判定防止、6地域切替を実script behaviorで検証 |
| `region-runtime-wiring.test.cjs` | 1 | 維持。import文・private定数・source断片の固定を、実ESM graph・asset revision input・実SW install precacheへ置換 |

### 現行公式条件との照合

- Google公式の香港向け現行表は、250/1,000/4,000/15,000ptの境界と、HK$7あたり1/1.25/1.5/1.75/2ptを示す。
- Google公式のインド向け現行表は、250/1,000/4,000ptの境界、₹5あたり1/1.1/1.2/1.4pt、Platinumが現行最高ランクであることを示す。
- したがって地域数値のテストは弱めず、実装方法の固定だけを外す。

### 今回の過剰固定・重複整理

- 注意ページは「6地域を列挙した英文が一字一句同じ」である必要はない。各地域名・一意な導線・公式確認経路が存在することを契約にする。
- HK/IN設定は `region-expansion-config.js` 内の `rateUnit` 等の文字列を検索せず、`loadConfigs(true)` が返す実runtime設定を検査する。
- HK/IN遷移URLは `region-expansion` 側のsource regexから外す。実際の切替結果は `region-navigation-behavior` が主担当。
- 結果ナビ責務は特定import文や `deepFreeze({...})` の形を固定しない。active ESM graph上で `region-navigation` / `calculator` から結果ナビ設定へ到達し、cache revision対象に入り、HK/INトップが実install precacheへ入ることを保証する。
- 旧 `region-result-navigation.js` の二重owner復活だけは、責務重複防止として不存在を維持する。

公開サイト挙動は変更していない。tests/docsのみの変更である。


## 個別監査・修正の第17回（2026-09-18）

基準930ケースに含まれる「地域セレクタ・静的言語整合」4ファイル20ケースを、6地域公開HTML、first-view owner、active ESM graph、必須Chromiumのmobile-region-layout smokeと突合して個別精査した。

**基準930中663精査・267未精査。** ケース数は増減せず、現行実行集合**959ケース**を維持する。公開HTML/CSS/JS・表示文言・デザイン・地域挙動は変更しない。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `region-selector-semantics.test.cjs` | 13 | 全件維持。6地域の初期HTML、HK/IN発見性、first-paint保護、44px touch target、desktop flag asset、localized accessible nameを維持。Chromiumが所有する5列/1行/選択色/右端geometryの具体CSS値と、browser-language recommendationの重複source snapshotを整理 |
| `top-page-language-integrity.test.cjs` | 5 | 全件維持。生成EN/KO/TWに加え、別生成経路のHK/IN tracked topもwidget/feed/chart/static language leak監査へ追加 |
| `en-locale-hygiene.test.cjs` | 1 | 維持。英語HTML監査を`en/`だけでなく英語Indiaトップの`in/`にも拡張 |
| `global-error-localization.test.cjs` | 1 | 維持。「each calculator entry」の実態に合わせ、HK `zh-HK` とIN `en-IN`を追加 |

### 今回の過剰固定・不足整理

- browser-languageの国別推薦マッピングは既精査 `mobile-first-view-contract` が実関数behaviorで所有するため、region-selector側で`startsWith(...)`やprivate DOM関数名を再固定しない。ここではcompatibility moduleがactive ESM graph上でfirst-viewへ依存することだけを確認する。
- mobile selectorの5列・同一行・ラベル表示・選択色・desktop右端geometryは必須 `mobile-region-layout-smoke` が6地域×320/360/390/412px＋1024pxのcomputed layoutで検証済み。Node側は具体的grid値・色hex・radius pxを二重固定しない。
- first-paint用critical styleがboot前に注入される順序、44px touch target、desktop/mobile labelの役割分離、OS flag emoji非依存、localized accessible namesは静的境界として維持する。
- HK/INはEN/KO/TWと生成経路が異なるため、従来の3言語generator loopへ無理に混ぜず、tracked outputを同じ意味契約で追加検査する。
- 英語IndiaとHK/INの静的`lang`を取りこぼしていたため、言語混入・pre-init error localeの対象を6地域へ補完する。

公開サイト挙動は変更していない。tests/docsのみの変更である。


## 個別監査・修正の第18回（2026-09-18）

基準930ケースに含まれる「国際locale基盤・翻訳意味・著者導線」6ファイル34ケースを、canonical locale ID、公開HTML、用語contract、hreflang、共通footer同期、navigation source mapと突合して個別精査した。

**基準930中697精査・233未精査。** 今回はケース数を削除・統合せず、現行959ケースを維持する。公開HTML/CSS/JS・記事本文・翻訳copy・hreflang・著者導線は変更しない。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `intl-locale-registry.test.cjs` | 2 | 全件維持・変更なし。canonical `INTERNATIONAL_LOCALES` と各registry/x-defaultを同期するSSOT契約 |
| `intl-localization-semantics.test.cjs` | 6 | 全件維持・変更なし。地域別preset、最終特別獲得率、韓/TW補助ラベル、自然な地域表現、TW問題排解、現金化語感の回帰 |
| `intl-localization-quality.test.cjs` | 7 | 全件維持。TW/HK用語・相互hreflang・sitemapを維持。用語監査の非破壊性をsource内の関数名不存在ではなく、違反fixtureで実際に失敗しファイルを変更しないbehaviorへ置換 |
| `localization-quality-audit.test.cjs` | 5 | 全件維持・変更なし。トップ地域aria、日本語destination marker、自然copy、TW source wording、changelog、legacy banner不在 |
| `intl-locale-chrome.test.cjs` | 10 | 全件維持・変更なし。記事/LP/gameのchrome、法務marker、calculator destination analytics境界、前後ナビ・CTA localeを保証 |
| `intl-author-navigation.test.cjs` | 4 | 全件維持。国際locale一覧をcanonical SSOTから導出し、manual LP 9件・HK/IN author 3本という固定件数を実対象数/意味契約へ変更 |

### 今回の過剰固定・重複整理

- 台湾用語contractは「監査コード内に `writeFileSync` 等の文字列がない」ことを安全性の根拠にしない。全source fixtureを用意し、widgetに禁止語を注入すると `assertTaiwanTerminology` が失敗し、対象ファイル内容が前後一致することを直接検証する。
- 台湾widgetの黃金級/1000ptと、foreign terminology markerの例外behaviorは引き続き維持する。
- HK用語変換は `region-page-sync.cjs` が特定helper名をrequireしていることや `html.replace` 不在を固定せず、`mapOutsideForeignTerminology` の入出力behaviorを主契約にする。実HK公開生成は第16回ownerが別途保証済み。
- 国際著者導線のEN/KO/TW一覧は `INTERNATIONAL_LOCALES` から導出し、locale追加時にテスト側の手書き一覧が正本化しないようにする。
- 手書きLP footer同期の checked/changed は固定値9ではなく、fixtureで実際に準備した対象 `paths.length` と一致させる。
- HK/INトップのauthor linkは「必ず3本」という現在のmarkup件数を契約にせず、少なくとも可視author参照が存在し、存在する全リンクが既存言語版へ向き明示fallback markerを持つことを保証する。

公開サイト挙動は変更していない。tests/docsのみの変更である。


## 個別監査・修正の第19回（2026-09-18）

基準930ケースに含まれる「国際ガイド発見性・関連記事・人気記事・sidebar」4ファイル18ケースを、taxonomy SSOT、公開hub、related ranking helper、popular editorial SSOT、BreadcrumbList、6地域switcherと突合して個別精査した。

**基準930中715精査・215未精査。** ケース数は増減せず、現行959ケースを維持する。公開HTML/CSS/JS・記事本文・sidebar表示件数・人気記事順・関連記事生成は変更しない。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `intl-guide-discovery.test.cjs` | 5 | 全件維持。taxonomy・XSS安全性・locale別curation・search/filter・active navigationを維持。Start 5件・catalog 20件以上という規模snapshotをSSOT一致/category coverageへ変更 |
| `intl-related-guides.test.cjs` | 3 | 全件維持。ranking fixtureと高signal導線を維持。公開sidebar 3件固定・文脈signature 6種以上を非空/一意/同locale/自己リンクなし/複数文脈へ変更 |
| `intl-popular-guides.test.cjs` | 3 | 全件維持。editorial SSOT・rank・current self-link防止を維持。snapshot日 `2026-09-02` と5件固定を有効日付・SSOT件数/helper出力一致へ変更 |
| `intl-navigation-sidebar-v1.test.cjs` | 7 | 全件維持。Role別next action、breadcrumb、author trust、region switcher、BreadcrumbListを維持。EN/KO/TW一覧をcanonical `INTERNATIONAL_LOCALES` から導出 |

### 今回の過剰固定・重複整理

- `START_HERE_SLUGS` はlocale別curationのSSOTなので、テスト側で5件を再定義しない。非空・一意・同locale・実在を確認し、公開featured cardがSSOTと完全一致することを保証する。
- hub全catalogの「20件以上」は記事数増減に依存する任意閾値なので削除。curated startより広いcatalogであり、全taxonomy categoryに実記事があり、filterが存在することを契約にする。
- related sidebarの件数3は現在のrenderer判断であり、テスト品質指標にしない。非空・一意・自己リンクなし・同locale・実在を守り、記事ごとに少なくとも複数の異なる関連集合が生じることを保証する。
- popular snapshotは更新時に正しく日付を進められるよう、特定日完全一致ではなくISO日付として妥当であることを検証する。popular list件数もSSOT配列長・helper/render結果から導出する。
- navigation sidebarのcontent locale一覧は `INTERNATIONAL_LOCALES` に一本化する。

公開サイト挙動は変更していない。tests/docsのみの変更である。


## 個別監査・修正の第20回（2026-09-18）

基準930ケースに含まれる「国際記事レイアウト・reading flow・UX」3ファイル25ケースを、公開記事shell、shared article CSS、Role prompt、COPY SSOT、必須Browser検証と突合して個別精査した。

**基準930中740精査・190未精査。** ケース数は増減せず、現行959ケースを維持する。公開HTML/CSS/JS・記事本文・Role・CTA・デザイン値は変更しない。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `intl-article-layout.test.cjs` | 8 | 全件維持。同期冪等・h1安全・全記事shell・typography・trust/discovery・author shell・CSS ownershipを維持。border-radius 6px / padding 36px 40px等の具体値固定を、Japanese shared CSSを先に読み国際overrideを後置する継承契約へ変更 |
| `intl-article-reading-flow.test.cjs` | 10 | 全件維持。calculator_bridge、knowledge boundary、contextual CTA、非calculator Role、全国際記事prompt policyを維持。locale配列のみcanonical SSOT化 |
| `intl-article-ux-audit.test.cjs` | 7 | 全件維持。hub shell、旧gift-card CSS排除、日本語非干渉、intent分類、font fallback、compact headingを維持。nav sublabelの手書きcopy配列と6件固定を `COPY[locale].navSub` 正本との一致へ変更 |

### 今回の過剰固定・重複整理

- 国際CSSが日本語デザインを継承する保証を `border-radius: 6px` / `padding: 36px 40px` / transparent/0 といった現在値のsnapshotで表現しない。全locale記事が `/articles/article-shared.css` を先に読み、`intl-article.css` を後から重ね、国際CSSがbrand/theme tokenを再定義しないことを保証する。
- global navigationの6個の補助文言をテストへコピーしない。公開HTMLの `nav-sub` 集合が `intl-shell-copy.cjs` のlocale別SSOTと一意に一致することを検証する。
- layout側の「nav-itemが6回並ぶ」regexはUX ownerと重複するため、task navigation自体の存在へ縮小。localized sublabel完全性はUX ownerが担当する。
- EN/KO/TWのcontent locale一覧は3ファイルとも `INTERNATIONAL_LOCALES` へ寄せる。

公開サイト挙動は変更していない。tests/docsのみの変更である。

## 第21回: 国際獲得率意味・互換導線13ケース（2026-09-18）

### 集計

基準930コミットに存在した4ファイル13ケースを、国際SEOコンテンツSSOT・公開EN/KO/TW成果物・status/campaign生成LP・ゲーム比較表と照合して個別精査した。既精査740へ13を加え、**753精査・177未精査**とする。ケース数は増減せず、現行実行集合**959ケース**を維持する。

### ファイル別判断

| ファイル | 基準件数 | 判定 |
|---|---:|---|
| intl-amount-earn-rate | 3 | 全維持。未公開fallbackのsource全文snapshotをexport済みPAGE_TYPESの意味契約へ変更 |
| intl-article-earn-rate-meaning | 4 | 全維持。raw source全文ではなくexport済みcanonical content dataを監査し、公開全記事の旧multiplier説明禁止も維持 |
| intl-status-campaign-earn-rate | 4 | 全維持。日付対象15件手書きとlegacy multiplier値1/2/3固定をPAGE_TYPES・canonical localeから導出 |
| meaning-consistency | 2 | 全維持・変更なし。公開トップとゲーム比較表の利用者向け獲得率意味を直接保証 |

### 変更したテスト設計

1. dormant Amount fallbackは `scripts/intl-seo-content.cjs` のファイル全文に特定文があることを固定せず、exportされた `PAGE_TYPES.amount10000` のsummary/sectionsが特別獲得率の意味を持ち、旧multiplier用語を教えないことを検証する。
2. 国際記事source guardはコメント・コード配置を含むraw file検索から、`INTL_ARTICLES` / `LOCALES` / `PAGE_TYPES` の実export値を再帰的に検査する方式へ変更する。公開HTML側の全記事guardは別層として残す。
3. status/campaignの日付同期対象は15パスの手書きsnapshotを廃止し、`PAGE_TYPES` のstatus/campaign全件 × `INTERNATIONAL_LOCALES` から導出する。
4. backward-compatible `multiplier` はテスト側で1/2/3を再定義せず、各PAGE_TYPES queryの値と実公開calculator linkを照合する。
5. `meaning-consistency` の地域別獲得率表現は、コピーそのものが利用者への意味契約なので緩めない。

公開HTML/CSS/JS・記事本文・翻訳copy・計算式・1728例・生成物・保存形式は変更していない。tests/docsのみの変更である。


## 個別監査・修正の第22回（2026-09-18）

基準930ケースのうち「多言語コンテンツ生成・手動正本同期」の**構造・生成責務11ケース**を個別精査した。対象4ファイルには事実依存の基準2ケースが含まれるため、それらは今回の完了数へ入れず、次の公式情報再検証群へ明示的に繰り越す。`intl-game-guide-expansion` の基準後追加2ケース（meta description切断防止）も現行品質として確認するが、基準930進捗には加算しない。

**基準930中764精査・166未精査。** 第21回の国際獲得率意味13ケースが先にmainへ入ったため、753から今回11を加算する。公開HTML/CSS/JS・記事本文・地域別価格・公式用語・生成結果は変更しない。

| 対象 | 今回精査する基準ケース | 判断 |
|---|---:|---|
| `intl-content-expansion.test.cjs` | 3 / 基準4 | sitemap/index発見性、内部リンク実在、日本語重複記事防止を精査。localeは生成側 `LOCALES` SSOTを使用し、sitemap総URL数の冗長な下限assertを除去。本文の公式事実・地域別数値1件は次回へ保留 |
| `intl-manual-content-sync.test.cjs` | 1 | 全維持・変更なし。manual hub linkの冪等同期とarticle body非生成を実fixtureで保証 |
| `manual-intl-articles.test.cjs` | 4 | 全件維持。manual正本一覧・日付・registry所有権を維持。generator sourceの `if (article.manual) continue` 文字列固定を、本物の `writeIntlSeoPages` を一時出力先で実行しmanual fileが生成されないbehaviorへ変更 |
| `intl-game-guide-expansion.test.cjs` | 3 / 基準4 | SSOT inventory、game_decision/hreflang/source境界、temp再生成/idempotencyを精査。locale literal配列をcanonical `INTERNATIONAL_LOCALES` と照合。地域固有価格・公式用語1件は次回へ保留 |

### 基準外の後発2ケース

- EN game meta descriptionがauthored market summaryを切断せず、記事固有・完結文で保持する保証を維持。
- EN/KO/TWとも180文字を超えるauthored summaryを固定上限で切らない回帰を維持。
- これらはPR #360/#361由来の基準930後追加なので、11ケースの進捗へは加算しない。

### 今回の過剰固定・重複整理

- content expansionのlocale/hreflangをテスト側で `{ en, ko, tw }` と再定義せず、生成器の `LOCALES` を使用する。editorial fact matrixの対象slugがproduction `TOPICS` に実在することも照合する。
- 専用sitemap内の `<url>` 総数下限は、その後の各対象URL・hreflang個別検査と重複するため削除する。
- manual article generator除外はprivate source statementではなく、通常生成が実行された同じfixture内でmanual canonical fileが出力されないことを保証する。
- manual article pathのlocale判定はregexへEN/KO/TWを埋め込まず `INTERNATIONAL_LOCALES` を使用する。
- game guide locale registryもハードコード配列ではなくcanonical international locale SSOTと一致させる。

### 次回へ残す事実依存2ケース

1. `intl-content-expansion`: 9記事×各地域の本文phrase・Google公式source ID・地域別数値の現行妥当性。
2. `intl-game-guide-expansion`: PAD/モンスト/HBR/原神/ウマ娘等の地域固有価格・固有用語・購入経路。

これらは公式一次情報を再確認してから精査し、構造監査の完了へ混ぜない。

## 第23回: アクセシビリティ・記事CSS/Design System 11ケース（2026-09-18）

### 集計

基準930コミットに存在した5ファイル11ケースを、6地域トップ、CSS全体、Article Design System監査、必須Chromiumのarticle-css/article-design smokeと突合して個別精査した。既精査764へ11を加え、**775精査・155未精査**とする。ケース数は増減せず、現行実行集合**959ケース**を維持する。

### ファイル別判断

| ファイル | 基準件数 | 判定 |
|---|---:|---|
| pwa-orientation-accessibility | 1 | 維持・変更なし。manifestのorientation lock禁止は成果物契約 |
| reduced-motion | 1 | 維持・補強。media query存在だけでなく、実animationを持つCSSがduration/iteration/transitionを実際に抑制することを検査 |
| tab-keyboard-navigation | 1 | 維持・補完。JP/EN/KO/TWだけでなくHK/INを含む公開6地域へ拡張 |
| article-design-system | 4 | 全維持。nested selector/marker色hexの具体snapshotをprimitive存在・gradient意味・全記事auditへ整理 |
| japanese-article-css-contract | 4 | 全維持。heroのtransparent/padding/max-width等のsource二重固定を必須Chromium ownerへ委譲し、load order・shared token所有権を維持 |

### 変更したテスト設計

1. `reduced-motion` は「同じCSS内にmedia queryがある」だけでは合格させず、reduced-motion blockをbrace-awareに抽出し、animation duration/iterationとtransition durationが実際に抑制されることを保証する。media内の `animation:none` 自体を通常animationと誤認しない。
2. calculator tabのARIA/roving tabindexをHK/INにも拡張し、6地域トップすべてを同じアクセシビリティ契約にする。
3. Article Design Systemのanswer/intro/relatedは特定のDOM子セレクタ文字列を正本化せず、shared CSSにprimitiveがあり、全記事auditが失敗0であることを静的層の契約にする。
4. fluorescent markerはyellow/blue/redの特定hex色をテスト要件にせず、3primitiveがgradient強調とclone decorationを提供することを保証する。
5. legacy/modern heroの透明背景・0px padding・text-shadow・max-width等の実見た目は必須 `article-css-smoke.cjs` がdesktop/mobileのcomputed styleで直接検証済み。Node側ではcompatibility CSSがshared tokenを再定義しないこととload orderへ責務を絞る。
6. `article-shared.css` のmain column `36px 40px`という具体padding snapshotは外し、heading/muted/main backgroundのsemantic token所有権を維持する。実レイアウト・overflow・focus・reduced-motionは `article-design-smoke.cjs` が代表記事×3 viewportで保証する。

公開HTML/CSS/JS・デザイン値・記事本文・計算式・1728例・生成物は変更していない。tests/docsのみの変更である。

## 第24回: 保存・復元・0値安全境界25ケース（2026-09-18）

### 集計

基準930コミットに存在した5ファイル25ケースを、保存schema validator、localStorage recovery、日記save/import behavior、0pt計算、ゲーム購入単位丸め、公開記事の信頼境界と突合して個別精査した。既精査775へ25を加え、**800精査・130未精査**とする。ケース数は増減せず、現行実行集合**959ケース**を維持する。

### ファイル別判断

| ファイル | 基準件数 | 判定 |
|---|---:|---|
| article-storage-safety-contract | 7 | 全維持・変更なし。記事保存/ブログ設定のschema、malformed/future recovery、競合recovery拒否、冪等導入、無関係storage非干渉 |
| diary-save-behavior | 3 | 全維持・変更なし。失敗時非成功扱い、通常保存の一度性、silent saveの通知境界 |
| site-integrity-audit-regressions | 5 | 全維持。0pt、import merge、0pt計算完了、購入単位丸めを維持。維持判断/トラブル記事の安全な全文copy固定だけ意味・anchor契約へ整理 |
| storage-safety-contract | 9 | 全維持・変更なし。日記/最終計算schema、raw recovery、future version、fail-closed、owned store inventory |
| storage-safety-source-contract | 1 | 維持。first-view互換exportの引用符形式だけ緩め、recovery keyとUI/計算非干渉境界は維持 |

### 変更したテスト設計

1. 保存キー、schema version、recovery key/reasonは移行互換性そのものなのでexact contractとして残す。件数削減のために緩めない。
2. Platinum維持判断は危険な旧断定（固定3万円、絶対にお得、固定年間差）を引き続き拒否する。一方、正しい説明文の全文を固定せず、「万人共通/一律/固定額の損益分岐点を置かない」という意味を保証する。
3. 反映タイミング記事は主回答が目次より前という情報設計を維持し、CTAの日本語全文ではなく `#first-check` 導線と実target IDの存在を保証する。
4. `language-suggestion.js` のfirst-view再exportはsingle quoteという実装書式を契約にせず、single/double quoteを許容する。recoveryキーとUI/計算への非干渉はarchitecture boundaryとして残す。
5. 日記0pt、空/無関係import拒否、正常save/failed save/silent save、ゲーム購入単位丸めは実behaviorであり全件維持する。

公開HTML/CSS/JS・計算式・1728例・保存形式・保存キー・記事本文・デザインは変更していない。tests/docsのみの変更である。


## 個別監査・修正の第25回（2026-09-18）

基準930ケースに含まれる「rollback・復旧」4ファイル29ケースを、Deploy/rollback/watchdog workflow、snapshot helper、復元後検証経路と突合して個別精査した。

**基準930中829精査・101未精査。** 29ケースはすべて保証を維持し、ケース数は増減しない。現行959ケースを維持する。公開サイト・Deploy先・rollback SHA・復元手順は変更しない。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `automatic-rollback.test.cjs` | 9 | 全件維持・変更なし。production mutation/critical failureだけで発火、verified snapshot exact SHA、失敗release非成功化、復元版自身でのHTTP→Chromium再検証、SSH cleanupを保証 |
| `deploy-recovery-watchdog.test.cjs` | 7 | 全件維持・変更なし。mirror未試行では復元しない、別Deploy保護、trusted main制御面、verified snapshotのみ復元、外部restore後の再検証を保証 |
| `rollback-workflow.test.cjs` | 6 | 全件維持・変更なし。手動main限定、明示SHA一致、symlink/別所有領域fail-closed、復元後の検証を保証 |
| `snapshot-history.test.cjs` | 7 | 全件維持。履歴世代数5のexact snapshotだけを2〜10世代の有限policyへ変更。SHA単位履歴、symlink/metadata/別所有領域、Deploy SSH再利用、atomic activate、Bash構文は維持 |

### 今回の過剰固定・安全境界

- snapshot履歴の保持数は「必ず5」であること自体が安全契約ではない。rollback候補を複数保持しつつ無制限増加を防ぐため、2〜10世代の有限範囲を要求する。
- exact 40文字SHA、snapshot metadata一致、symlink拒否、別所有領域保護、production mutation前のsnapshot検証はセキュリティ/復旧境界なので緩和しない。
- rollback成功で元release失敗を成功扱いにしない契約、復元revision自身の検証コードでHTTP/SEO/security/Chromiumを再実行する契約も維持する。
- watchdogはmirror未試行・別Deploy進行中・既にverifiedの場合にrestoreしない。過剰復旧を避けるfail-safeとして維持する。

公開HTML/CSS/JS・Deploy/rollback実装・現行HISTORY_LIMIT値は変更していない。tests/docsのみの変更である。


## 個別監査・修正の第26回（2026-09-18）

基準930ケースに含まれる「browser runtime・revision evidence」3ファイル15ケースを、本番browser entrypoint・SHA evidence binder・CI runtime helper/lockfileと突合して個別精査した。

**基準930中844精査・86未精査。** 15ケースはすべて保証を維持し、ケース数は増減しない。現行959ケースを維持する。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `blog-runtime-regressions.test.cjs` | 1 | 維持・変更なし。本番browser entrypointが期待SHA不足を起動前に拒否し、失敗reportを残す実行契約 |
| `browser-revision-evidence.test.cjs` | 8 | 全維持・変更なし。前後SHA、途中revision変化、HTTP失敗、manifest digest、別checkout/別本番拒否、旧snapshot互換、4復旧レーン、CLI照合はいずれも証跡の信頼境界 |
| `browser-runtime-ssot.test.cjs` | 6 | 全維持。Playwright/Lighthouseの特定version番号snapshotだけをexact semver pin＋lock一致へ変更。共通helper ownership、重複install禁止、Deploy入力、Bash構文は維持 |

### 今回の過剰固定・安全境界

- CI browser依存は再現性のためexact pinが必要だが、`1.63.0`や`13.4.1`という現在値そのものをテストへ二重記載する必要はない。manifestが`x.y.z`でexact pinされ、lockfileの実versionと一致することを契約にする。
- 本番SHAの40文字lowercase厳格性、before/after/suite終了時の同一revision、evidence digest改変検出はrelease証跡の信頼境界なので緩和しない。
- browser runtimeの共通helper一本化と、同一runner auto-rollbackでの再install禁止はActions時間・失敗面積を抑える運用境界として維持する。

公開HTML/CSS/JS・browser依存version・lockfile・workflow・本番検証経路は変更していない。tests/docsのみの変更である。


## 個別監査・修正の第27回（2026-09-18）

基準930ケースに含まれる「日付・週次UI・トップ導線・性能/成長基盤」6ファイル22ケースを、計算core、週次UI module、公開トップ、asset versioning、.htaccess、公開HTMLのruntime順序と突合して個別精査した。

**基準930中866精査・64未精査。** 22ケースはすべて保証を維持し、ケース数は増減しない。現行959ケースを維持する。公開HTML/CSS/JS・cache実値・UI・計算式は変更しない。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `remaining-calendar-days.test.cjs` | 4 | 全件維持・変更なし。date-only境界、うるう年、DST差分、runtimeが共有helperを通るintegration guardはいずれも有効 |
| `weekly-reward-ui.test.cjs` | 4 | 全件維持・変更なし。保存責務非侵入、日記タブ限定load、asset revision、今週/過去週/狭幅UI契約を維持 |
| `home-status-intent-routing.test.cjs` | 1 | 維持・変更なし。日本語トップからSilver/Gold/Platinum/Diamond必要額LPへの静的導線は検索/回遊意図として必要 |
| `performance-hardening.test.cjs` | 7 | 全件維持。content-visibilityの開始section=3、intrinsic 480px、immutable=31536000秒というチューニング値snapshotを意味/有限境界へ整理 |
| `growth-foundation-regression.test.cjs` | 6 | 全件維持。articles.json=300秒、analytics挿入時の改行形状、共通CSS500文字以上を意味契約へ整理。calculator preload対象をHK/INまで6地域へ補完 |

### 今回の過剰固定・不足整理

- `remaining-calendar-days` はAmerica/New_York TZで旧elapsed-day式との1日差まで再現しており、単なるsource snapshotではない。日付ロジック回帰として維持する。
- `weekly-reward-ui` はlocalStorage/日記save責務へ侵入しない境界を守るため維持する。表示改善moduleがデータownerへ肥大化するのを防ぐ。
- 長文記事の`content-visibility`は「必ず3節目」「intrinsic 480px」を品質契約にしない。first sectionを遅延対象にせず、lower sectionへ限定し、印刷時解除する意味を守る。
- versioned assetのimmutable期間は現行1年を変更しないが、テストはunversioned CSSより長く有限であることを保証する。実HTTP behaviorは後発`http-cache-contract`/Apache ownerが担当する。
- `articles.json`の300秒は運用値であり、versioned immutable assetより短くmust-revalidateであることを契約にする。
- analytics core挿入は順序・一意性・冪等性を守り、改行/indent完全一致を要求しない。
- calculator topのmodulepreload契約は従来JP/US/KR/TWだけだったためHK/INを追加し6地域へ補完する。
- blog common CSSは「500文字以上」という任意量ではなく、非空・外部CSS参照・JS inline CSS非所有を保証する。

公開サイト挙動・cache実値・CSS値・記事本文は変更していない。tests/docsのみの変更である。


## 個別監査・修正の第28回（2026-09-18）

基準930ケースに含まれる「横断integrity・security」5ファイル24ケースを、公開地域config、Speculation Rules、repository全参照監査、CSP/Deploy/security healthの現行ownerと突合して個別精査した。

**基準930中890精査・40未精査。** 24ケースはすべて保証を維持し、ケース数は増減しない。現行959ケースを維持する。公開サイト・security policy・monitoring実値は変更しない。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `high-priority-audit.test.cjs` | 3 | 全維持。PWA地域復元、6地域Country Guide、HK/INゲーム導線を維持。Country Guide全文sentence snapshotを除外し、HK/IN導線はsource文字列からruntime configへ変更 |
| `playpoint-safety-guards.test.cjs` | 3 | 全維持・変更なし。削除済み週次自動差引の再発防止と過去固定calendar日時禁止 |
| `post-147-integrity.test.cjs` | 5 | 全維持。Speculation Rules・6地域比較・preflight必須公開物・本番監視を維持。HK/IN smokeの特定title copy snapshotのみ除外 |
| `repository-integrity-audit.test.cjs` | 7 | 全維持・変更なし。OS衝突、一時ファイル、内部参照/anchor、canonical、旧URL、画像実形式、orphan/duplicateを全repo実データで監査 |
| `security-seo-hardening.test.cjs` | 6 | 全維持。CSP/秘密除外/required gate/live verification/weekly healthを維持。security/sitemap CLIの12000ms・2回exactを有限bounded policyへ変更 |
| `security-health-execution.test.cjs` | 公開・CI | 本番security CLIが/status/ marker、revision不一致、HTTP失敗を実実行で拒否する |

### 今回の過剰固定・安全境界

- Country Guideは6地域名とdestinationが揃うことが契約であり、6地域を1文で列挙する英文全文はcopy編集を不要に阻害するため固定しない。
- HK/INのゲーム導線は`region-expansion-config.js`のsource文字列ではなく、実runtime configのlink text/hrefを確認する。
- production smokeがHK/IN URLを監視することは維持するが、ページtitleの一字一句をmonitor ownerの存在証明として二重固定しない。
- security/sitemap healthのtimeout/retryは無限待機や過剰retryを防ぐ有限境界が重要であり、現行12000ms/2回そのものは運用値。3〜30秒、1〜5回のbounded contractへ変更する。実値は変更しない。
- repository integrityの全参照・canonical・実画像format・orphan/duplicate検出は静的文字列代理ではなく実repository集合を走査するため、そのまま維持する。

公開HTML/CSS/JS・CSP・Deploy除外・security CLI実値・監視URLは変更していない。tests/docsのみの変更である。

## 第29回: Play Points丸めガイド13ケース（2026-09-18）

### 集計

基準930コミットに存在した `play-points-rounding-guide.test.cjs` 13ケースを、丸め実装・記事本文・記事固有UI・FAQPage・記事台帳と突合して個別精査した。既精査890へ13を加え、**903精査・27未精査**とする。ケース数・テスト内容は変更せず、現行実行集合959ケースを維持する。

### 判断

- 計算4ケースは全維持。商品ごとの四捨五入、合算との差、0未満/不正回数・不正率拒否は実behavior。
- 記事の税抜・四捨五入・獲得率/交換価値分離は利用者向け意味契約として維持。
- 40円×2回・Gold 1.5の初期例は、分割購入と合算の差を初期表示だけで再現できる意図的fixtureなので維持。
- 記事固有CTA/関連記事の各1件は、過去に発生した自動導線との重複回帰を直接防ぐため維持。
- mobile table/card・主要操作幅の検査は当該記事固有CSSの責務で、他の一般Article Design System検査だけでは同等保証にならないため維持。
- `aria-live=off` → 計算後 `role=status` の境界は初期読み上げ過多を防ぎ、操作後だけ結果を通知するアクセシビリティ契約として維持。
- knowledge boundary、visible FAQ↔FAQPage、記事台帳modified/description同期も別責務であり統合しない。

今回はテスト削除・統合・本番コード変更ともに不要と判断した。細かく見える値やDOM契約も、この専用記事で再現した過去の不具合・ユーザー向け挙動を直接守っており、単なる実装snapshotではない。

公開HTML/CSS/JS・記事本文・計算式・1728例・デザイン・生成物は変更していない。docsのみの変更である。


## 個別監査・修正の第30回（2026-09-18）

基準930ケースに含まれる `full-integrity-audit.test.cjs` 14ケースを、既精査の専用ownerと公開成果物へ突合して個別精査した。

**当時集計では基準930中917精査・13未精査としていたが、後続の全baseline file再照合で未記録51ケースが判明したため、この集計は第31回で訂正する。** 14ケース自体の精査判断は有効で、現行959ケースも維持する。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `full-integrity-audit.test.cjs` | 14 | 全件維持。ゲームsource/aria、affiliate誇張防止、法務日付、CSP、収益browser、Q&A、2pt金額、表示破損、LP冪等、記事共通導線を維持。国際2x/3xのgenerator source重複2件だけ公開成果物の意味契約へ変更 |

### 今回の過剰固定・重複整理

- 国際2x/3xの獲得率意味は第21回の専用ownerで既に精査済みのため、full-integrity側で`intl-seo-content.cjs`の内部copyや`secondaryHref`記述を二重固定しない。
- EN/KO/TWの公開2x/3x LPが、最終特別獲得率を明示し、ランク通常率へ2/3を掛けないことを実成果物で検証する。
- 2xから3xへの比較導線もgenerator sourceではなく公開hrefで確認する。
- 法務日付、CSP、収益browser経路、2pt/100円の旧誤金額、affiliate誇張、既知表示破損は独立した事故防止契約として維持する。

公開HTML/CSS/JS・generator・記事本文・CSPは変更していない。tests/docsのみの変更である。


## 台帳再照合と第31回（2026-09-18）

第30回終了時の「917精査・13未精査」は、Wave18以降の国際系で**ファイル単位の未記録ケースを精査済みへ含めていた集計誤り**があることを、基準コミット `cdf5e2999719edf8e96cafeeca3a205cd9364fae` の `tests/*.test.cjs` 全168ファイルと、初期80件＋第5〜30回の明示精査記録を再照合して確認した。

基準runnerは当時から `tests/*.test.cjs` を全件自動列挙していたため、「ファイルは存在したが基準930には含まれない」という扱いにはできない。未記録9ファイルの実行時56ケースと、第22回で明示保留した2ケースを合わせ、**第30回終了時の正しい集計を872精査・58未精査へ訂正する。**

### 基準SHAの再訂正

`d46527f...` はDeploy run 35238064252で全回帰934/934の時点であり、930基準ではなかった。930件の実行正本は `cdf5e2999719edf8e96cafeeca3a205cd9364fae`（Deploy run 35217972469: 930/930）。基準後追加の `markup-contract-fixtures` 2件を現行未精査から除外し、基準930に実在する `ci-performance-sampling` 9件を未精査へ戻すため、差分は +9 -2 = 7件。第30回終了時を872/58へ訂正する。

### 再照合で未精査と確定した58ケース

| 対象 | 基準ケース | 状態 |
|---|---:|---|
| `intl-coupon-credit.test.cjs` | 4 | 第31回で精査 |
| `intl-demand-content-quality.test.cjs` | 9 | 未精査 |
| `intl-maintenance-calculators.test.cjs` | 7 | 未精査 |
| `intl-platinum-diamond.test.cjs` | 5 | 未精査 |
| `intl-rank-maintenance.test.cjs` | 5 | 未精査 |
| `intl-regional-accuracy.test.cjs` | 5 | 未精査 |
| `intl-rewards-quests.test.cjs` | 5 | 未精査 |
| `intl-topic-pages.test.cjs` | 7 | 第31回で精査 |
| `ci-performance-sampling.test.cjs` | 9 | 未精査 |
| `intl-content-expansion.test.cjs` | 1 | 第22回からの事実依存保留 |
| `intl-game-guide-expansion.test.cjs` | 1 | 第22回からの事実依存保留 |

合計は **58ケース**。これにより基準930との算術が一致する。

### 第31回: 国際topic・coupon 11ケース

`intl-topic-pages.test.cjs` の7ケースと `intl-coupon-credit.test.cjs` の4ケースを、現行公開HTML・sitemap/hreflang・内部リンクとGoogle Play公式一次情報へ突合して個別精査した。

**訂正後872精査から11件を加え、基準930中883精査・47未精査。** 現行テストケース数は変更せず959ケースを維持する。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `intl-topic-pages.test.cjs` | 7 | 全件維持。ポイント利用/参加条件、通常週次/Play Pass週次、複数アカウントの意味・公式source・同locale相互導線・sitemapを維持 |
| `intl-coupon-credit.test.cjs` | 4 | 全件維持。coupon適用条件、Play credit期限/通貨/国変更、4言語SEO/hreflang、専用sitemap、発見性、内部リンクを維持 |

### 公式情報の再確認境界

- Play Pointsから交換したcoupon/Play creditの有効期限、coupon適用条件、同一アカウント条件はGoogle Play公式ヘルプと一致。
- Play Points参加条件のsupported country、学校/保護者管理アカウント、支払方法・請求先の地域条件は現行公式案内と一致。
- 通常Weekly RewardはSilver以上・金曜更新、Play Pass週次は別制度で木曜更新。両者を混同しない現在のテスト契約を維持。
- Play country変更時の残高/Play Points境界、同一通貨条件も現行公式ヘルプと一致。

### テスト設計判断

- `intl-topic-pages` のsitemap件数は固定の任意閾値ではなく、configured topics × canonical locale数から導出されるため維持。
- 本文phraseは装飾copyではなく、公式条件を誤訳・欠落させないための多言語fact regressionとして維持。
- `intl-coupon-credit` の4言語cluster/hreflang/peer linkは公開成果物契約であり、別SEO ownerとの単純重複ではない。
- 今回はテストコード変更不要。公式事実と現在の公開成果物が一致していることを確認し、精査済みidentityとして台帳へ加える。

公開HTML/CSS/JS・記事本文・翻訳・sitemap・テストコードは変更していない。docsのみの変更である。


## 個別監査・修正の第32回（2026-09-18）

基準930ケースに含まれる `intl-demand-content-quality.test.cjs` の**実行時9ケース**を、公開記事の検索意図・回答順序・Google Play公式一次情報と突合して個別精査した。source上はloop内の1つの `test()` 宣言だが、`demandContracts` 9項目が実行時に9ケースを生成するため、基準進捗も9件として扱う。

**基準930中892精査・38未精査。** 9ケースはすべて保証を維持し、テストコード変更は不要。現行959ケースを維持する。

### 9ケースの判断

- ENのPoints利用判断記事: 「万人共通の最良交換先はない」「実際に使う価値÷必要ポイント」で比較する検索意図を維持。
- TW Weekly Reward: 通常Weekly Rewardの金曜更新と、Play Pass週次の木曜更新を区別し、missing rewardの確認導線を維持。
- TW Points利用記事: coupon/Play creditの選択と最低消費条件を直接回答する。
- EN/KO Quests: quest表示・購入step・Play Games profile・cancel/refundによる取消を問題解決フローとして維持。
- KO Super Ticket: Super Weekly Reward/Super Ticketの取得・利用、現在カード/元報酬の扱い、premium賞品を保証しない境界を維持。
- EN gift-card: Play Points/Play balanceでgift cardを買えないこと、Play creditとgift cardを区別し、digital gift-card購入は通常のPoints獲得対象ではない境界を維持。
- KO/TW expiration: 最後の獲得または使用から1年という現行Points期限を直接回答する。

### テスト設計判断

- 9件とも記事の文字数や見出し数ではなく、**検索者が知りたい主回答が存在するか**を検査するため維持。
- non-calculator Roleへ汎用計算CTAを自動挿入しない契約もArticle Roleの意味に直結するため維持。
- 各記事のmarker IDは回答位置を識別する公開anchor/構造として利用されており、現時点ではprivate実装固定と判断しない。
- 公式source IDやfact phraseは、誤訳・古い制度混同を防ぐfact regressionとして維持する。

公開HTML/CSS/JS・記事本文・翻訳・テストコードは変更していない。docsのみの変更である。


## 個別監査・修正の第33回（2026-09-18）

基準930ケースに含まれる「海外ランク維持・Platinum/Diamond比較・維持計算」3ファイル17ケースを、Google Play公式の現行US/KR/TW/JPランク条件・通常獲得率・年次level progress仕様、公開記事/計算ページ、既精査manual ownerへ突合して個別精査した。

**基準930中909精査・21未精査。** 基準17 identityはすべて精査完了。うち1件は既存behavior ownerへ統合するため、現行実行集合は959→**958ケース**へ1件減る。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `intl-maintenance-calculators.test.cjs` | 7 | 全件維持。US/KR/TWのPlatinum/Diamond閾値・通常率・通貨単位・実計算・hreflang・発見性・manual維持ページ境界を保証 |
| `intl-platinum-diamond.test.cjs` | 5 | 4件を固有ownerとして維持。manual記事上書き防止のsource文字列1件は `manual-intl-articles.test.cjs` の実generator behaviorへ統合し削除 |
| `intl-rank-maintenance.test.cjs` | 5 | 全件維持。翌暦年末までのlevel保持、前年獲得ポイントによる再判定、refund/cancel境界、4言語SEO/hreflangを保証 |

### 現行公式との照合

- US: Platinum 3,000〜9,999 / $1あたり1.4pt、Diamond 10,000以上 / $1あたり1.6pt。
- KR: Platinum 2,400〜14,999 / ₩1,000あたり1.60pt、Diamond 15,000以上 / 2pt。
- TW: Platinum 4,000〜14,999 / NT$30あたり1.75pt、Diamond 15,000以上 / 2pt。
- JP: Platinum 4,000〜14,999 / ¥100あたり1.75pt、Diamond 15,000以上 / 2pt。
- 新しいlevelへ到達すると翌暦年末まで保持され、年初のlevelは前年の獲得ポイントで再判定される。返品・キャンセル対象の獲得ポイントはlevel progressからも差し引かれる。

### 重複整理

`intl-platinum-diamond` の旧1ケースは、`MANUAL_COMPARISON_ARTICLES` というprivate定数名と `if (article.manual) continue` というprivate source文を検査していた。一方、第22回で精査済みの `manual-intl-articles.test.cjs` はmanual正本一覧にPlatinum/Diamond比較記事を含み、実 `writeIntlSeoPages` を一時出力先で実行してmanual fileが生成されないことを直接保証している。後者が同等以上のownerなのでidentityを統合し、弱い重複1ケースを削除する。

維持計算の公式数値・通貨・購入単位、記事の地域別条件、rank maintenanceの意味は緩和しない。

公開HTML/CSS/JS・記事本文・地域数値・計算式・generatorは変更していない。tests/docsのみの変更である。


## 個別監査・修正の第34回（2026-09-18）

基準930ケースに含まれる `ci-performance-sampling.test.cjs` の9ケースを、現行 `mobile-performance-budget.cjs` / `lighthouse-suite.cjs` / `CI_STABILITY.md` と突合して個別精査した。現行ファイルには基準後追加の「性能suiteの6ページと国際記事3地域は測定ownerから直接解決する」1ケースがあるため、現行10ケースを確認するが基準進捗へは9件だけ加算する。

**基準930中918精査・12未精査。** 現行実行集合は958ケースを維持する。

### 判断

基準9ケースは全件維持。性能hard budget・6ページsample・トップ3sample・時間超過時のみ追加2sample・byte最大値・invalid/欠損fail-closed・環境混在拒否・中断manifest診断はいずれも現行CIの信頼境界。

基準後追加1ケースも維持。現行6ページ、国際EN/KO/TW代表記事、hard budget/target ownership、workflow結線を確認する現行品質ケースとして妥当。

### 過剰固定の整理

- byte超過fixtureの `358400/358401` は現在の350KiB budgetをテスト側へ二重記載していた。実 `HARD_BUDGETS.calculatorHome.totalByteWeight` を読み、limit+1で境界を検証する形へ変更。budget実値は変更しない。
- 追加測定fixtureの `4000ms / 400000bytes` も、実 `articleHub` hard limitから+1を導出する。
- suite call総数 `10/8`、測定URL数 `6`、blocked pattern数 `6` は、`suite.PAGES.length` / `suite.BLOCKED.length` とsampling policyから導出する。
- 一方、**測定対象6ページ・hard budget・target値・top3sample・timing breach時2sample追加**は `CI_STABILITY.md` で意図的なpolicyとして定義されているため、緩和・削除しない。

公開コード・性能budget・測定対象・Lighthouse設定・workflowは変更していない。tests/docsのみの変更である。


## 個別監査・修正の第35回（最終基準12ケース、2026-09-18）

基準930ケースの最後の12 identityを、Google Play公式ヘルプ・Google Play editorial・各ゲームの一次情報・現行公開成果物と突合して個別精査した。

**基準930ケースは930/930精査完了・未精査0。** 現行実行集合は、第33回で弱い重複1ケースをbehavior ownerへ統合したため**958ケース**。基準930へケース数を戻すことは目的にせず、基準identityをすべて判断済みにしつつ、後発の有効な回帰テストを含む現行958ケースを品質正本とする。

| 対象 | 基準ケース | 判断 |
|---|---:|---|
| `intl-regional-accuracy.test.cjs` | 5 | 全件維持。任意の代表金額・全文copy固定を意味契約へ変更し、現地通貨、正の逆算初期値、gift card/対象購入分離、Google Play subscription、US公式地域sourceを維持 |
| `intl-rewards-quests.test.cjs` | 5 | 全件維持。4言語cluster/SEO/source/Quest条件/発見性を維持。Super Weekly Prizeは現行公式のGold以上・金曜・在庫制・非保証を守り、Super Ticketは古い個別ルールを全員共通の現行仕様として固定せず現在のaccount/card条件へ委譲 |
| `intl-content-expansion.test.cjs` | 1 | 第22回事実依存保留を完了。9topic×EN/KO/TWの本文phrase、Google公式source ID、地域別数値/意味を現行一次情報へ再照合して維持 |
| `intl-game-guide-expansion.test.cjs` | 1 | 第22回事実依存保留を完了。PAD/モンスト/HBR/原神/ウマ娘の地域別価格・用語・購入経路を一次情報へ再照合。HBRの一時的5% OFFだけを恒久契約から外し、台湾・香港・澳門限定とWEB SHOP独自ポイントを維持 |

### 現行公式情報との照合結果

- Google Playで購入した対象アプリ/ゲーム、アプリ内購入、Google Play経由のsubscriptionはPlay Points獲得対象。税金はポイント計算対象外で、国ごとに条件が異なる。
- Digital gift card購入は原則Play Points獲得対象外（対象ユーザー向けの特定promotionを除く）で、Play balance / Play Pointsでgift cardを購入できない。
- Questはaccount設定・activityで表示/stepが異なり、personalizationやPlay Games profileが必要な場合がある。Points獲得対象transactionがpurchase stepとなり、cancel/refundで進捗やrewardが戻る場合がある。
- 通常Weekly PrizeはSilver以上で金曜更新。Play Pass subscriber向けweekly bonus/boosterは別制度で木曜更新。
- Super Weekly PrizeはGold以上が対象になり得て、金曜0時に更新。賞品はavailability/stock制でpremium prizeを保証しない。
- 現在取得できるSuper Weekly Prize公式ページに対し、過去のSuper Ticket専用editorialは現時点で安定した現行sourceとして扱えないため、Ticket固有の過去schedule/trade-offを全利用者共通の恒久テスト契約にはしない。記事自身の「現在のaccount/cardを優先する」境界をテストする。
- Google Play country変更時はPoints/levelを新しい国へ引き継げず、旧国のPlay balanceも新しい国では利用できない。
- 国際実用記事で使うPlay balance併用、coupon/credit、rounding/tax、weekly reward/Play Pass、promotionのsource IDは現行Google公式ヘルプで再確認した。

### ゲーム一次情報の照合結果

- Puzzle & Dragons North AmericaのP&D PassはUS$8.99/月、Android Google Play対応、1週間free trialの一次情報を確認。
- 怪物彈珠台湾Web Shopは2026-08-31改定で宝珠35個がNT$620等の現行価格を公式告知で確認。
- Heaven Burns Red台湾WEBSHOPは台湾・香港・澳門限定を明示し、WEB SHOPポイントを独立提供。一方5% OFFは商品/時期依存のpromotionなので恒久回帰条件から外す。
- ウマ娘「ウマスク」は月額980円でGoogle Play版等から購入可能、2026年からCygames WebStoreでも購入可能であることを公式portal/supportで確認。
- Genshin ImpactのBlessing of the Welkin Moonは30日型で毎日Primogemsを受け取り、購入時Genesis Crystalsが付与されるfirst-party helpを確認。外部checkoutをGoogle Play billingと同一視しない契約を維持。
- 地域価格・商品名を日本円から機械換算して他地域の公式価格として表示しない、というテストの主目的は全件維持する。

### 最終テスト設計整理

1. `intl-regional-accuracy` の $50 / ₩50,000 / NT$1,500 は記事の代表入力値であり公式制度値ではないため、現地通貨表示＋正のreverse calculator amount＋正しいlocale destinationへ一般化。
2. gift card / subscriptionは全文sentenceを固定せず、意味と現行公式sourceを要求する。
3. Super Weekly Prizeのlimited stock・非保証・現行公式sourceは維持し、Super Ticketはcurrent account/card scopeと「過去配布ルールを現行保証しない」注意を要求する。
4. `intl-game-guide-expansion` のHBR 5% OFFは時限promotionなので除外。地域制限・独自WEB SHOP pointsという安定した購入経路契約へ変更。
5. `intl-content-expansion` の9topic fact matrixは任意文字数ノルマではなく、誤訳・地域数値混同を検出するfact regressionのため維持。

公開HTML/CSS/JS・記事本文・翻訳・計算式・地域設定・性能budget・workflowは変更していない。変更はtests/docsのみ。

### 基準監査完了

- 基準: `cdf5e2999719edf8e96cafeeca3a205cd9364fae` の全回帰930/930。
- 精査済みbaseline identity: **930 / 930**。
- 未精査baseline identity: **0**。
- 現行回帰集合: **973ケース**（基準後追加の有効ケースと監査後追加したdrift/SSOT/CI影響回帰10ケースを含む）。
- 今後は「未精査テストを消化するフェーズ」ではなく、変更時に各ownerのbehavior/public-output contractを維持する通常運用へ移行する。

## 現行の全テストファイル台帳（2026-09-30）

`tests/*.test.cjs` の187ファイルを全件分類（第2回の追加3ファイル、第4回のHTTP応答検査1ファイルを含む）。ファイル数と内部のtestケース数は別物。代表保証は実ファイルのテスト名から採録し、その他のケースを省略・無効化したものではない。

| 主責務 | ファイル数 |
|---|---:|
| 内容・事実・対象範囲 | 24 |
| SEO・公開整合 | 13 |
| 計測・同意・広告 | 12 |
| 生成・再現性 | 23 |
| UI・導線 | 23 |
| 保存 | 5 |
| 地域・翻訳 | 39 |
| 復旧 | 4 |
| ブラウザ検証 | 3 |
| 計算 | 5 |
| 公開・CI | 14 |
| 性能・配信 | 5 |
| アクセシビリティ | 5 |
| 横断監査 | 9 |

| ファイル（tests/） | 主責務 | 代表保証 |
|---|---|---|
| `about-playpoints-current-official.test.cjs` | 内容・事実・対象範囲 | Play Points基礎ページは現在の日本向け公式獲得対象を案内する |
| `all-article-quality-audit.test.cjs` | SEO・公開整合 | the complete published article corpus keeps structural quality signals |
| `analytics-core.test.cjs` | 計測・同意・広告 | GA4初期化前のイベントは保持し、準備完了後に一度だけ送信する |
| `analytics-runtime-attribution.test.cjs` | 計測・同意・広告 | 外部タグがgtag関数を置き換えても記事起点を送信直前に付与する |
| `analytics-state-boundaries.test.cjs` | 計測・同意・広告 | 未来日時・壊れたJSONの流入情報は破棄し、イベント送信を止めない |
| `article-content-audit-regression.test.cjs` | 内容・事実・対象範囲 | クレジット記事の主回答は記事タイトルの後に配置する |
| `article-content-navigation-normalize.test.cjs` | 生成・再現性 | missing mapped related section is inserted before article end |
| `article-date-contract.test.cjs` | 生成・再現性 | 更新日と公式情報確認日を別の意味として表示する |
| `article-design-system.test.cjs` | UI・導線 | Article Design System 2.0 is owned by article-shared.css |
| `article-discovery-retention.test.cjs` | UI・導線 | four-language synonym search finds body-only information and links to its section |
| `article-fact-regression.test.cjs` | 内容・事実・対象範囲 | 通常のウィークリーリワードとPlay Pass週次特典を区別して案内する |
| `article-navigation-observability.test.cjs` | 計測・同意・広告 | international article navigation emits only finite classification values |
| `article-quality-polish.test.cjs` | 内容・事実・対象範囲 | 韓国語・繁体字ゲーム記事の共通UIを各言語で表示する |
| `article-role-context-required.test.cjs` | 生成・再現性 | Role-aware prompt生成はrelativePathなしで旧一律CTAへフォールバックしない |
| `article-role-next-action-audit.test.cjs` | 生成・再現性 | 全記事のArticle Roleとgenerated主CTAが一致する |
| `article-role-registry.test.cjs` | 生成・再現性 | 記事Roleは仕事・成功KPI・誤最適化防止まで定義する |
| `article-seo-normalize.test.cjs` | SEO・公開整合 | 可視本文と一致するFAQPageは保持する |
| `article-storage-safety-contract.test.cjs` | 保存 | 記事保存とブログ設定は現行schemaだけを正常値として受け入れる |
| `attention-country-classification.test.cjs` | 地域・翻訳 | 注意ページは現在の6地域専用モードを正確に案内する |
| `author-hreflang.test.cjs` | SEO・公開整合 | 運営者ページの相互hreflangとプロフィール更新日時の形式・日付保持 |
| `automatic-rollback.test.cjs` | 復旧 | rollback snapshotのSHAを本番変更前に検証してstep outputへ固定する |
| `blog-index-sync.test.cjs` | 生成・再現性 | static blog article links follow article registry titles and remain idempotent |
| `blog-listing-ux.test.cjs` | UI・導線 | listed blog search indexes title, description, tags, and category in memory |
| `blog-runtime-regressions.test.cjs` | ブラウザ検証 | 本番browser entrypointは期待SHA不足を起動前に拒否し失敗reportを保存する |
| `browser-revision-evidence.test.cjs` | ブラウザ検証 | 本番SHA未指定・短縮・不正値を拒否し、ローカル未検査とは区別する |
| `blog-image-retry.test.cjs` | ブラウザ検証 | ブログ画像の一時失敗だけを再検査し、他の異常と継続的な失敗は拒否する |
| `browser-runtime-ssot.test.cjs` | ブラウザ検証 | Playwright対応Chromium・固定依存・日本語fontは単一helperが所有する |
| `build-io-boundaries.test.cjs` | 生成・再現性 | 記事変換はI/Oなしで本文・既存アンカー・入力レコードを保つ |
| `build-output-equivalence.test.cjs` | 生成・再現性 | generated text comparison ignores only line-ending and final-newline differences |
| `build-pipeline-simplification.test.cjs` | 生成・再現性 | hreflangは二段階を維持し、公開アセット全走査だけ一度にする |
| `calculator-funnel-analytics.test.cjs` | 計測・同意・広告 | 計算ファネルイベントは分類値だけを許可し入力値を捨てる |
| `calculator-funnel-behavior.test.cjs` | 計測・同意・広告 | 開始イベントは計算モードごとに最初の操作だけを記録する |
| `calculator-input-validation.test.cjs` | 計算 | 有限な範囲内入力だけを計算値として受け入れる |
| `calculator-result-guidance-visibility.test.cjs` | UI・導線 | 計算後の次アクションは詳細折りたたみの外で、購入確認より後に表示する |
| `campaign-compare-preset.test.cjs` | UI・導線 | 3倍ガイドの計算リンクは直前のランク・目標・不足ポイント・通常獲得率を引き継ぎ、直接訪問では各地域の計算例を使う |
| `campaign-lp-meaning-consistency.test.cjs` | 内容・事実・対象範囲 | ${label} campaign LP does not describe the input as a multiplier |
| `changelog-hygiene.test.cjs` | 内容・事実・対象範囲 | 更新履歴はLatest表示を最新エントリ1件だけに持つ |
| `ci-guardrails.test.cjs` | 公開・CI | 必須PR GateがローカルChromium検証を所有し、Standalone Browser SmokeをActions登録しない |
| `pr-gate-impact.test.cjs` | 公開・CI | 変更pathからApache/Chromium必要性をfail-safeに分類し、docs/tests-onlyの無駄な重検証を避ける |
| `ci-performance-sampling.test.cjs` | 性能・配信 | 時間の中央値が合格しても1sampleのbyte超過を隠さない |
| `ci-stability.test.cjs` | 公開・CI | 上流失敗は依存工程だけを止め、独立工程を続行し全体を失敗にする |
| `common-pages-fact-ux.test.cjs` | 内容・事実・対象範囲 | 地域別の公式レート・年間しきい値・通貨単位を固定する |
| `consent-state.test.cjs` | 計測・同意・広告 | Google Privacy & MessagingのConsent Mode値を一次情報として使用する |
| `content-date-separation.test.cjs` | 生成・再現性 | ビルド日を変えてもトップと多言語ページの内容更新日は変わらない |
| `content-structure.test.cjs` | 内容・事実・対象範囲 | 記事一覧は4つの検索意図カテゴリだけを使う |
| `decimal-inputmode.test.cjs` | アクセシビリティ | fractional spending inputs request a decimal mobile keyboard in every calculator locale |
| `deploy-cleanup.test.cjs` | 公開・CI | デプロイは公開物だけを厳密にミラーし、除外物も本番から削除する |
| `deploy-impact-classifier.test.cjs` | 公開・CI | 公開ミラーへ実際に入る変更は本番Deploy対象にする |
| `deploy-recovery-watchdog.test.cjs` | 復旧 | 元Deployのproduction mirrorが実際に試行された時だけattemptedと判定する |
| `deploy-revision-readiness.test.cjs` | 公開・CI | post-deploy revision readiness tolerates bounded stale reads but still requires the exact SHA |
| `deploy-ssh-readiness.test.cjs` | 公開・CI | 読取専用の接続確認は期限付き再試行、認証・ホスト鍵エラーは即時失敗、本番変更は開始しない |
| `diary-save-behavior.test.cjs` | 保存 | 保存失敗時は成功扱いの計測・通知・UI更新を一切行わない |
| `editorial-summary-integrity.test.cjs` | 生成・再現性 | 壊れた平文マーカーと複数の正規ブロックをまとめて除去できる |
| `en-locale-hygiene.test.cjs` | 地域・翻訳 | English HTML does not contain accidental Japanese-script UI or punctuation |
| `full-integrity-audit.test.cjs` | 横断監査 | ゲーム生成物は確認範囲と出典を明示し保留記事を推薦しない |
| `game-earn-rate-copy.test.cjs` | 内容・事実・対象範囲 | ゲームページは旧倍率表現ではなく特別獲得率として案内する |
| `game-guide-article-hub.test.cjs` | 内容・事実・対象範囲 | game guide catalog contains exactly 17 unique deep guides |
| `game-guide-text-safety.test.cjs` | 内容・事実・対象範囲 | ゲーム記事のタイトルとバッジはHTMLではなく文字列として出力する |
| `game-input-validation.test.cjs` | 計算・入力 | 4地域の通貨別上限・非有限値・負数・任意対象額・購入回数を実演算で検証 |
| `game-page-locale-predicate.test.cjs` | 生成・再現性 | generated game page predicate follows every canonical game locale directory |
| `game-page-ssot.test.cjs` | 生成・再現性 | generated top-level game outputs cover the canonical game locales with the same game set |
| `game-seo-common.test.cjs` | 生成・再現性 | required edits keep repeat execution safe but reject missing source contracts |
| `game-seo-depth.test.cjs` | 内容・事実・対象範囲 | FGOの価格・確定召喚・福袋の正本は確認済み値に固定する |
| `game-seo-expanded.test.cjs` | 内容・事実・対象範囲 | 第2波SSOTは価格スナップショット・公式情報・価格再確認待ちを区別する |
| `game-seo-wave3.test.cjs` | 内容・事実・対象範囲 | wave 3 verification states separate verified mechanics from unverified prices |
| `game-seo-wave4.test.cjs` | 内容・事実・対象範囲 | Wave 4 verification data separates Web payment facts from unverified Google Play prices |
| `game-seo-wave5.test.cjs` | 内容・事実・対象範囲 | Wave 5 SSOT separates verified purchase routes from unverified current prices |
| `game-sim-rounding.test.cjs` | 計算精度 | 各通貨の0.5pt境界と購入ごとの丸め、対象額0を維持 |
| `global-error-localization.test.cjs` | 地域・翻訳 | each calculator entry page has a stable static lang for pre-init errors |
| `growth-critical-pages.test.cjs` | UI・導線 | top organic landing articles keep role-appropriate next-action paths |
| `growth-foundation-regression.test.cjs` | 横断監査 | 記事一覧JSONは版付き静的資産より短い再検証ルールを優先する |
| `high-priority-audit.test.cjs` | 横断監査 | PWA起動は保存済み地域を復元する専用ランチャーを経由する |
| `home-status-intent-routing.test.cjs` | UI・導線 | 日本語トップはランク別必要額LPへ静的導線を持つ |
| `http-cache-contract.test.cjs` | 性能・配信 | HTTP応答の版別cache・重複ヘッダー・本文/状態・通信失敗・前後revisionを検証する |
| `human-sitemap-task-hub.test.cjs` | SEO・公開整合 | human sitemap is a task hub instead of a full URL warehouse |
| `info-cta-contrast-contract.test.cjs` | UI・導線 | あとがきの戻るボタンは白背景でも文字色が残る |
| `info-return-navigation.test.cjs` | UI・導線 | 案内ページの戻り先は同一オリジンのパスだけから言語を引き継ぐ |
| `interactive-input-surfaces.test.cjs` | アクセシビリティ | 日本語ゲーム計算機は課金予定額を自分で打てる |
| `internal-link-targets.test.cjs` | UI・導線 | internal URL detection separates PlayPoint navigation from external destinations |
| `indexnow-notify.test.cjs` | 公開・CI | verified後だけ変更HTMLをIndexNowへ通知し、公開キー・host境界・安全skip・非rollbackを守る |
| `intl-amount-earn-rate.test.cjs` | 地域・翻訳 | dormant international Amount fallback copy uses special earn-rate terminology |
| `intl-article-earn-rate-meaning.test.cjs` | 地域・翻訳 | international article source does not teach multiplier-as-input semantics |
| `intl-article-layout.test.cjs` | 地域・翻訳 | international article shell synchronization is idempotent and preserves article content |
| `intl-article-reading-flow.test.cjs` | 地域・翻訳 | calculator_bridgeの国際記事だけ汎用promptを言語別・冪等に生成する |
| `intl-article-ux-audit.test.cjs` | 地域・翻訳 | international article hubs keep the shared article shell |
| `intl-author-navigation.test.cjs` | 地域・翻訳 | 全公開海外ページの通常の著者導線は同言語版を使い、言語切替を残す |
| `intl-content-expansion.test.cjs` | 地域・翻訳 | 国・地域別の実用記事を3言語で意味のある本文として公開する |
| `intl-coupon-credit.test.cjs` | 地域・翻訳 | クーポン・Playクレジット問題解決記事は4言語でSEO公開要件を満たす |
| `intl-demand-content-quality.test.cjs` | 地域・翻訳 | 9件の需要別記事が質問への回答を持ち、不要な汎用計算CTAを出さない |
| `intl-game-guide-expansion.test.cjs` | 地域・翻訳 | 多言語ゲーム特集は17本×3言語を一意に持つ |
| `intl-guide-discovery.test.cjs` | 地域・翻訳 | international guide taxonomy keeps known ambiguous guides in one SSOT category |
| `intl-locale-chrome.test.cjs` | 地域・翻訳 | 海外記事JSは日本語CTA・公式注記・日本語パンくずを差し込まない |
| `intl-locale-registry.test.cjs` | 地域・翻訳 | international content registries stay aligned with canonical locale identifiers |
| `intl-localization-quality.test.cjs` | 地域・翻訳 | Korean article hub keeps the missing/not-completing negation |
| `intl-localization-semantics.test.cjs` | 地域・翻訳 | 国際ランク・キャンペーンLPは地域別の現在等級と不足ポイントを引き継ぐ |
| `intl-maintenance-calculators.test.cjs` | 地域・翻訳 | 海外向け維持計算は地域別の公式門檻・積点率・通貨を分ける |
| `intl-manual-content-sync.test.cjs` | 地域・翻訳 | manual multilingual guide links survive regeneration exactly once without generating article bodies |
| `intl-navigation-sidebar-v1.test.cjs` | 地域・翻訳 | reference, troubleshooting, and calculator-bridge articles receive different next-step contracts |
| `intl-platinum-diamond.test.cjs` | 地域・翻訳 | プラチナ・ダイヤモンド比較は地域別公式数値と計算条件を明示する |
| `intl-popular-guides.test.cjs` | 地域・翻訳 | popular guide SSOT uses the stable recent-readership snapshot |
| `intl-rank-maintenance.test.cjs` | 地域・翻訳 | ランク維持記事は4言語で相互接続され公式条件とSEO要件を満たす |
| `intl-regional-accuracy.test.cjs` | 地域・翻訳 | 海外の金額LPは各地域の現地通貨と初期金額を使う |
| `intl-related-guides.test.cjs` | 地域・翻訳 | related guide ranking prefers concrete slug overlap, then the same topic |
| `intl-rewards-quests.test.cjs` | 地域・翻訳 | reward and quest topics have complete Japanese, English, Korean and Taiwan clusters |
| `intl-status-campaign-earn-rate.test.cjs` | 地域・翻訳 | international status pages describe final special earn rates instead of multiplying tier rates |
| `intl-topic-pages.test.cjs` | 地域・翻訳 | ${cluster.name}記事は3言語でSEO公開要件を満たす |
| `japanese-article-css-contract.test.cjs` | UI・導線 | legacy and modern compatibility CSS yield the published hero shell to shared CSS |
| `japanese-article-voice-sync.test.cjs` | 生成・再現性 | 日本語全記事の関連記事見出しと温かい著者欄の共通生成・冪等性を保証する |
| `japanese-guide-brand.test.cjs` | UI・導線 | 日本語記事ハブは「Google Play Points 完全攻略ガイド」を正本にする |
| `japanese-navigation-sidebar.test.cjs` | UI・導線 | 日本語の全公開記事は次行動1件・関連記事3件を持ち、自己リンクと非公開記事を除外する |
| `jp-cash-conversion-intent.test.cjs` | 内容・事実・対象範囲 | JP cash-conversion owns cash/PayPay intent instead of generic recommendation intent |
| `latest-hub-operations.test.cjs` | 内容・事実・対象範囲 | 最新情報ハブは確認範囲・公式参照・確認日・次回確認目安を明示する |
| `localization-quality-audit.test.cjs` | 地域・翻訳 | calculator top pages keep localized region aria and Japanese-only destination markers |
| `localized-top-targets.test.cjs` | 生成・再現性 | 公開locale識別子は副作用のないleaf moduleを正本として各設定と一致する |
| `locale-ssot-usage.test.cjs` | 地域・翻訳 | production/CI scriptがcanonical EN/KO/TW locale tupleを再定義しない |
| `lp-faq-sync.test.cjs` | 生成・再現性 | visible details are the source of truth for FAQPage JSON-LD |
| `lp-monetization-idempotency.test.cjs` | 生成・再現性 | LP収益セクションの正規化は全対象でbyte-idempotent |
| `main-calculator-ui.test.cjs` | UI・導線 | 通常計算は必要な獲得率入力を主画面へ残し、旧パック設定を除去する |
| `manual-intl-articles.test.cjs` | 地域・翻訳 | 地域別に手動確認した記事の正本一覧は重複せず実在する |
| `manual-lp-hreflang.test.cjs` | SEO・公開整合 | manual LP synchronizer inserts the complete alternate cluster once |
| `meaning-consistency.test.cjs` | 地域・翻訳 | generated international top pages carry the corrected earn-rate meaning |
| `measurement-baseline-contract.test.cjs` | 計測・同意・広告 | Phase 2 baseline fixes one comparable pre-change window and user-count semantics |
| `mobile-first-view-contract.test.cjs` | UI・導線 | スマホ詳細設定は初回HTMLに存在し、first-view runtimeは入力DOMを作り直さない |
| `mobile-first-view-intro.test.cjs` | UI・導線 | 日本語トップの初期HTMLから固定改行なしの短い説明を返す |
| `monetization-search-quality.test.cjs` | 計測・同意・広告 | 記事・LP・ゲームの管理広告は有効な広告ユニットIDを持つ |
| `navigation-source-map.test.cjs` | SEO・公開整合 | navigation source-map scans the complete checked-in public HTML surface |
| `ogp-mime-contract.test.cjs` | SEO・公開整合 | JPEG固定配信する記事OGPはJPEG実体だけを置く |
| `ogp-standardization.test.cjs` | SEO・公開整合 | 全64記事は重複のない専用OGP画像URLを持ち、共通ogp.pngを使用しない |
| `ogp-mime-deployment.test.cjs` | 公開・CI | JPEG実体の既存OGP URLをimage/jpegとして配信する |
| `performance-hardening.test.cjs` | 性能・配信 | 記事CSSは外部化され、AdSense以外のinline styleを残さない |
| `play-points-content-evolution.test.cjs` | 内容・事実・対象範囲 | 新規記事は記事台帳へ一意に登録される |
| `play-points-rounding-guide.test.cjs` | 計算 | 公式例のシルバー500円は6ポイントへ丸める |
| `playpoint-calculation-contracts.test.cjs` | 計算 | ステータス選択の初期値はブロンズになる |
| `playpoint-product-guards.test.cjs` | 横断監査 | 著者ページのOGP画像は実在する |
| `playpoint-result-contracts.test.cjs` | UI・導線 | 通常計算の補足導線は1グループに統合し最大3件だけ表示する |
| `playpoint-revenue-diagnostics.test.cjs` | 計測・同意・広告 | 日次収益の外れ値をアクセス・クリック・広告単価へ分離し、AdSense drilldownとfail-closed契約を守る |
| `playpoint-safety-guards.test.cjs` | 計算 | 削除済みのウィークリーリワード自動差し引きは設定にも計算処理にも残さない |
| `points-cost-behavior.test.cjs` | 計算・UI | 4地域の最小通貨単位の切り上げ、古い結果・共有条件の失効、不正なURLの復元拒否 |
| `post-147-integrity.test.cjs` | 横断監査 | Speculation Rules normalizer groups multiple href matches under OR |
| `public-deployment-tree.test.cjs` | 公開・CI | repository root has no unreviewed deployment entries |
| `public-navigation-contract.test.cjs` | SEO・公開整合 | 公開ページのリンク先・言語横断・fragmentを全件検証し、案内自体を削らない |
| `pwa-diary-install-copy.test.cjs` | 地域・翻訳 | 6地域の週次日記インストール案内と表示条件・計測の境界 |
| `pwa-orientation-accessibility.test.cjs` | アクセシビリティ | PWA manifest does not lock users to a single screen orientation |
| `reduced-motion.test.cjs` | アクセシビリティ | custom CSS with keyframe animation respects reduced-motion preference |
| `refactor-output-equivalence.test.cjs` | 生成・再現性 | 公開ファイルの追加・削除・変更を区別し、同一出力は通す |
| `refactor-runtime-comparison.test.cjs` | 生成・再現性 | runtime differential comparator executes full controller paths without modifying either source |
| `region-expansion.test.cjs` | 地域・翻訳 | HK/IN生成・地域別数値・UI辞書の境界 |
| `region-navigation-behavior.test.cjs` | 地域・翻訳 | ルートは保存済み地域が違っても日本表示を選び、保存設定そのものは上書きしない |
| `region-runtime-wiring.test.cjs` | 地域・翻訳 | 地域結果導線の責務集約・配信参照の静的境界 |
| `region-rule-copy-consistency.test.cjs` | 地域・翻訳 | game/embedの独立runtimeに複製した地域rule数値をcanonical region-rulesと自動照合する |
| `region-selector-semantics.test.cjs` | 地域・翻訳 | ${file} presents Play country/region rather than language-only labels |
| `release-browser-timeout.test.cjs` | ブラウザ検証・復旧 | 期限超過の実子・孫プロセスを止め、失敗証跡を保存し成功扱いしない |
| `remaining-calendar-days.test.cjs` | 計算 | remaining calendar days uses date-only boundaries |
| `repository-integrity-audit.test.cjs` | 横断監査 | ファイル名はOS差で衝突せず、一時ファイルを追跡しない |
| `test-audit-ledger-consistency.test.cjs` | 横断監査 | 現行tests全ファイルが分類台帳に含まれることを確認する。過去の監査記録は公開の合否条件にしない |
| `wordpress-article-batch.test.cjs` | WordPress移行・stg | 代表3記事の原文再構成、検索・保存・計算機のURL保持、サイドバーから既存検索ダイアログへの接続とGET fallback、生成後JSの実行と広告・計測初期化の隔離を確認する。DB取り込み・下書き・復旧と実画面は隔離WPおよびstgで別途検証する |
| `rescued-pad-and-articles.test.cjs` | 内容・事実・対象範囲 | PAD is published for every generated game locale and linked from each portal |
| `result-navigation-config.test.cjs` | UI・導線 | 結果ナビ設定は公開6地域を明示的に解決し未知地域はJPへ戻す |
| `result-presentation-contract.test.cjs` | UI・導線 | 計算結果の金額主役、空カード非表示、日本語折り返し、早見表の円を検証 |
| `rollback-workflow.test.cjs` | 復旧 | 通常Deployは本番を書き換える前に保存snapshotを再検証する |
| `runtime-module-guards.test.cjs` | 性能・配信 | 分離した実行時モジュールはキャッシュ改訂・Service Worker先読みに含まれる |
| `search-intent-owner-contract.test.cjs` | SEO・公開整合 | 実測で確認した検索意図をtitle/H1と説明的内部リンクで守り、ownerの再混線を防ぐ |
| `security-seo-hardening.test.cjs` | 横断監査 | security headers and CSP stay fail-closed without unused third-party allowlists |
| `seo-head-audit-parser.test.cjs` | SEO・公開整合 | Head監査はHTMLエンティティを一度だけデコードし二重アンエスケープしない |
| `seo-hygiene.test.cjs` | SEO・公開整合 | 送信するXMLサイトマップ間でURLを重複させない |
| `service-worker-behavior.test.cjs` | 性能・配信 | precache成功時だけ最新版をreload取得してskipWaitingする |
| `share-behavior.test.cjs` | UI・導線 | main share URL serializes the current calculator state and removes unrelated query/hash state |
| `site-integrity-audit-regressions.test.cjs` | 保存 | 日記ポイントは0以上の整数だけを正規化し、0を記録として保持する |
| `site-shell-calculator-header.test.cjs` | 生成・再現性 | Stage 12C owns the six calculator headers from one immutable Site Shell registry |
| `site-shell-footer.test.cjs` | 生成・再現性 | Stage 12A footer profiles are immutable and keep the current six-link structure |
| `site-shell-header.test.cjs` | 生成・再現性 | Stage 12B owns the three fixed-page headers from one immutable Site Shell registry |
| `site-shell-legal-nav.test.cjs` | 生成・再現性 | 法務ページは日本語文書として、誤解のないPlayPoint内ナビだけを共有する |
| `image-sitemap-sync.test.cjs` | SEO | Canonical page, descriptive editorial image, exact assets, stable sitemap generation and stale-entry removal |
| `sitemap-information-hierarchy.test.cjs` | SEO・公開整合 | human sitemap introduces the page purpose before secondary navigation groups |
| `snapshot-history.test.cjs` | 復旧 | verified履歴は公開領域外へSHA単位で最大5世代だけ保持する |
| `static-calculator-delivery.test.cjs` | UI・導線 | 旧HTMLを初回描画から安定する静的レイアウトへ安全に変換できる |
| `status-lp-meaning-consistency.test.cjs` | 内容・事実・対象範囲 | ${label} LP uses the current special earn-rate meaning |
| `status-platinum-meaning.test.cjs` | 内容・事実・対象範囲 | Platinum LP describes the current special earn-rate input |
| `storage-safety-contract.test.cjs` | 保存 | valid diary and last-calculation schemas are accepted |
| `storage-safety-source-contract.test.cjs` | 保存 | 保存ガードはUI・計算式へ触れず、既存first-view互換exportを維持する |
| `storage-write-lock.test.cjs` | 保存 | 排他取得拒否・期限切れ時に別方式への書き込みや遅延書き込みを行わない |
| `tab-keyboard-navigation.test.cjs` | アクセシビリティ | calculator tabs expose roving tabindex and tab semantics in every locale |
| `third-party-analytics-integration.test.cjs` | 計測・同意・広告 | DOMContentLoaded後はAdSenseを先に取得しAnalyticsはload・delay・idle後まで待つ |
| `third-party-resilience.test.cjs` | 計測・同意・広告 | analytics coreの一時失敗後もpromiseを捨てて後続ロードで復旧する |
| `top-article-calculator-funnel.test.cjs` | UI・導線 | 日本語クエスト記事はRetention回答と条件境界の後に文脈CTAだけを置く |
| `top-page-language-integrity.test.cjs` | 地域・翻訳 | 地域セレクタだけを属性追加に依存せず多言語混入監査から除外する |
| `trust-pages-consistency.test.cjs` | 内容・事実・対象範囲 | privacy page describes the affiliate programs that are actually shipped |
| `tw-rank-cost-intent-boundaries.test.cjs` | 内容・事実・対象範囲 | 台湾100點・levels記事は白金/鑽石総費用ownerへscopeを譲る |
| `ui-runtime-behavior.test.cjs` | UI・導線 | calculator tab keyboard navigation moves focus/click by WAI-ARIA order and skips disabled tabs |
| `web-vitals-lifecycle.test.cjs` | 計測・同意・広告 | 非表示時に未配送の観測値を回収して既存の分類値を送信し、未観測値の生成や再送を防ぐ |
| `weekly-reward-ui.test.cjs` | UI・導線 | ウィークリーリワードUIは既存の日記保存契約を変更せず表示層だけを担当する |
| `workflow-step-ids.test.cjs` | 公開・CI | duplicate id mapping keys fail even when an if key separates them |

## 個別監査・修正の第2回（2026-09-17）

ファイル分類とケース個別承認を分ける。基準930ケースの個別精査は74、未精査856。全件の必要性を承認した状態ではない。対応リストは `TEST_AUDIT_PROGRESS_2026-09-17.md` と同名JSONへ集約する。

| 保証 | 現行の主担当 | 移行元／境界 |
|---|---|---|
| preflightの実対象・実行順序・欠損/エラー伝播 | `tests/preflight-execution-contract.test.cjs` | P06/P13。CI05はcheck-only起動、全件数は固定しない |
| 運用JSを含む構文検査の実CLI | `tests/syntax-verifier-execution.test.cjs` | P08。欠損・壊れたJSで失敗 |
| 実転送引数の除外・保護と有限retry | `tests/deploy-cleanup.test.cjs` | P04/D02をD01へ統合。remote snapshotの実行保証とは別 |
| 結果値の読みやすさ・主要CTAの実表示 | `.github/scripts/browser-smoke.cjs` | P21を実画面へ。静的DOM順序はS04/S05にも残す |
| 独立ウィジェットの通常/逆算・境界4言語 | `.github/scripts/embed-widget-smoke.cjs` | R05。コード長の疑似保証は廃止 |
| 静的順序と有効Cache-Control宣言の故障fixture | `tests/markup-contract-fixtures.test.cjs` | S04/S05/S08の補助。Apache HTTP全体の模倣ではない |

追加された台帳行：

| ファイル（tests/） | 主責務 | 代表保証 |
|---|---|---|
| `preflight-execution-contract.test.cjs` | 公開・CI | 必須検査の欠損・空集合を拒否し、実行順序と失敗伝播を確認する |
| `syntax-verifier-execution.test.cjs` | 公開・CI | 実CLIで運用JSの構文エラー・必須ファイル欠損を検出する |
| `markup-contract-fixtures.test.cjs` | 横断監査 | 説明欠損・偽タグ・コメントだけの設定・条件反転を拒否する |

ローカル全体検証は934ケース、圧縮後は2ファイル15ケース（同じ934の一部）。前段の168/930/16は第3章時点の履歴であり恒久閾値ではない。

## 個別監査・修正の第3回（2026-09-18）

最新差分台帳は `TEST_AUDIT_PROGRESS_2026-09-18.md` / 同名JSON。第2回台帳を履歴として保持し、R01/R02/S07を重複加算せず、今回精査した既存SW6ケースを加算する。基準930中80精査・850未精査。現行943ケース、圧縮後18ケースは別の集計である。

| 保証 | 主担当 | 変更と境界 |
|---|---|---|
| 能動的なESM依存・内容版・実先読み・CSS挿入 | `runtime-module-guards.test.cjs` | R01/R02を実行検証へ。S07の資産版重複を集約 |
| 6地域の登録URL・update・遅延・拒否 | `static-calculator-delivery.test.cjs` | S07を4動作ケースへ。実地域判定を使い、私的変数名は固定しない |
| 閲覧時Cache API障害・背景処理の寿命・異なる版の分離 | `service-worker-behavior.test.cjs` | 既存6を精査、新規6で見逃しを補完。installの必須先読みは緩和しない |

helpersは公開ソースを実行する検査用部品であり、新しい製品ランタイムではない。実ブラウザの登録・制御・オフライン確認は既存browser-smokeへ残す。多タブ更新と実quota不足、S08のApache実HTTPは未完了として保持する。


## 個別監査・修正の第4回（2026-09-18）

S08で残っていたApache実HTTPを検証した。S08は既に個別精査80に含まれるため重複加算せず、基準930中80精査・850未精査を維持する。第3回末尾のS08未完了は当時の状態であり、本節で実HTTPへの移行を記録する。

### 再現した実不具合と最小修正

- 従来の設定では、版付きJavaScriptがFilesMatchの短期指定に上書きされていた。一方、版クエリ付きHTML/一般JSONは一年間immutableになり、deploy-status/revisionには短期禁止と長期保存の矛盾したCache-Controlが二重に付いていた。従来の宣言文字列検査はこれを見逃していた。
- immutableをCSS/JS/MJSのFilesMatchだけに限定し、同じ設定階層の順序で適用する。sw.jsは版クエリがあっても短期再検証へ戻す。UI・HTML・CSS・計算式・保存形式・広告・Consent・公開範囲には変更しない。
- 既にブラウザが長期保存した個別URLを即時消去できることは保証しない。ユーザーデータの消去や強制キャッシュ初期化は行わない。

### 検査所有と実行経路

| 層 | 主担当 | 保証 |
|---|---|---|
| 純粋な応答判定と失敗伝播 | `tests/http-cache-contract.test.cjs` | 12ケース。指示順等の同義変更を許容し、誤った長期保存・重複/矛盾・不正max-age・誤HTTP status・別本文・前後SHA切替・通信失敗を拒否 |
| 候補設定の実行 | `tests/helpers/apache-cache-contract.cjs` | 候補.htaccessを無変更で隔離Apache/TLSへ適用。99応答（実パス・階層・版/非版/空/不正版・404・転送）を検証。fixture専用CAでTLS検証し、終了時にプロセス/一時領域を片付ける |
| 公開環境 | `.github/scripts/security-health-check.cjs` → `http-cache-contract.cjs` | 66応答と検査前後のexact revision。既存production-security工程の失敗としてverified化を止める。旧snapshot復旧は従来どおりsnapshot自身の検証コードを使う |

Apache統合検査は既存PR Gate内で一回実行する。Windowsの通常Node単体検査にApacheを必須化しない。新しいworkflow/job・権限・外部サービス・依存パッケージ・性能閾値を増やさない。既存のCI証跡保管先へJSONを保存する。

旧S08の宣言検査とmarkup fixture内のcache宣言ケース（2ケース）は上記へ置換。markupの存在・順序・偽タグ拒否は残す。第2回表のmarkup cache担当は本節へ移管した。現行ケース数の計算上は943−2＋12＝953、圧縮後は18−1＝17となるが、実際の全件合否・件数は当該PR Gate成果物を正本とし、件数を固定するテストは追加しない。

ローカルの実Apache検証では、旧設定を含む故障7種類を拒否し、同義表記変更2種類を受理した。通常Node・Apacheの両方でOS依存を区別する。これはHTTPキャッシュの検証であり、Service Workerの多タブ更新・実quota不足のブラウザ検証は引き続き未完了。残る850ケースの必要性を承認したという意味ではない。


## 2026-09-21 日本語ランキングの週次入力境界

| ファイル | 主担当 | 保証 |
| --- | --- | --- |
| `update-japanese-popular-guides.test.cjs` | ランキング更新 | 不完全・重複・古い集計の拒否、公開記事選定、PV非公開、同順位無変更、dry-runと書込み |

固定された9/19順位は運用データのため、japanese-navigation-sidebarの固定順位検査を公開記事5件・一意・生成整合へ移した。順位計算と失敗時の保存維持は上記の実行検査が担当する。

## 2026-09-22 トップのおすすめ4記事

ユーザー指定の既存4記事への導線は `mobile-first-view-contract.test.cjs` で順序・URL・実在を確認する。改行位置は既存の `result-presentation-contract.test.cjs` で確認し、旧ランク4種の文言固定を今回の表示に更新した。テストファイルの追加・削除はない。

`home-status-intent-routing.test.cjs` の旧ランク別LP固定も、4テーマのリンク文言と記事URLの対応を確認する検査に更新した。

## 2026-09-22 更新情報の要約と詳細

`changelog-hygiene.test.cjs` で、あとがきの直近5件が詳細履歴の先頭5件へ順番どおりにつながることを確認する。Latest一件の既存検査は項目への直接リンク用id属性を許容する。

## 2026-09-26 記事追加・発見導線

OGP検査の固定記事数64を廃止し、実在する全記事について一意性・画像・メタタグを検査する。検索は既存のblog-listing-uxで略称・未掲載ゲームの計算機案内を確認する。表示は既存のarticle-design-smokeに変更記事を加え、1280/390/320pxと人気記事本文の幅を確認する。

ゲーム計算機の検索候補JSONは実行時に読み込む入口として内部参照監査へ登録する。生成元・再実行時の書き込みは既存のbuild-io-boundaries、リンク先の実在性と検索結果はblog-listing-uxで検査する。

本番検証で計算機索引の非同期到着による記事カードの差し替えを検出したため、browser-reading-uiで索引の応答を保留し、ゲーム選択後の到着でもカードが保持されることを確認する。遅延を固定時間で再現せず、案内リンクの表示を待って検査する。

## 2026-09-26 スマホの読書メニュー

browser-reading-uiを操作の主担当とし、メニュー開閉・フォーカス・幅変更時の復元・目次移動・保存リストへの往復と、JavaScript有効の全画面スクロールを確認する。目的リンクの常時表示だけを前提にした検査を、スマホでメニューから同じ行き先を開ける検査に置き換える。mobile-region-layout-smokeは日本語トップのメニューを開いて既存の地域切替を確認する。静的フォールバックの設計検査は維持する。


## 2026-09-28 本番監視の独立性と小画像

- `ci-guardrails.test.cjs`: SEO期限切れでも独立したsitemap/security/internal-link監視を実行し、準備失敗・キャンセルでは実行しない。実workflowの条件を失敗・成功の組合せで検証し、失敗の無視や鮮度検査の解除はしない。
- `japanese-navigation-sidebar.test.cjs`: 原本内容に一致する小表示用画像だけを選び、派生欠損・原本更新時は原本へ戻す。OGP原本・記事本文・人気順位・CSSは変更しない。
- 本番performanceの外部広告・CMP由来の処理負荷/レイアウト変化は別途実測が必要。小画像化だけで解消済みとは扱わない。

## 2026-09-30 総合監査の優先修正（広告位置を除外）

ゲーム入力のエラーは数式修正ではなく入力境界の契約として追加。既存の購入ごとの端数処理を維持する。`browser-smoke.cjs` が呼ぶ `game-calculator-browser.cjs` は全ゲームの表示幅・入力訂正・進捗の名前を実DOMで確認し、同じ経路で公開前後のrevision照合も維持する。

Head監査はファイル名の例外を廃止し、全サイトマップURLへ同じ契約を適用する。英語の `attention.html` に日本語localeを要求していた既存OGPテストは、実際の本文言語に一致する `en_US` を要求する形へ訂正。他の共通ページ、日本語記事、国別トップの保証は維持する。

## 2026-10-02 段階監査5：画面・操作・アクセシビリティ

31ファイルの元173項目と先行段階からの13移管、計186項目を対象にする。個別ID・旧判断・退役理由は外部の監査台帳に保存し、件数削減を目標にしない。

実ブラウザで、補足・FAQ見出しが記事目次へ混入する不具合と、印刷時にも下段の記事がcontent-visibility:autoに留まる不具合を再現した。目次の対象除外と印刷時の優先順位だけを修正し、本文・広告位置・画面デザインは変更しない。版付き生成物も同じPRで同期する。

| 主担当 | 保証 |
| --- | --- |
| `browser-smoke.cjs` → `ui-contract-browser.cjs` | 6地域の実キーボードタブ・URL優先、2日時のGoogle Calendar URLと実ICSダウンロード、端数計算の初期/再計算/エラー、補足見出し除外、印刷のcomputed style、遅延読込み・4記事・戻る操作、thumbnail優先度/安全URL/実observer、clipboard成功と失敗、12記事の実DOM内関連導線 |
| `browser-smoke.cjs` → `diary-browser.cjs` | 保存前/保存/編集/Enter/再読込み、年月境界、6地域の共有名・単位・大値ヒント、重複見出し非表示、5週分の実グラフ値/色/年表示、reduced motion |
| `browser-smoke.cjs` → `accessibility-browser.cjs` | 実背景を合成した文字のコントラスト、hover/focus/dark、名前・キーボード。背景のない単独文字のopacityだけを合成し、子要素のあるgroup opacityはunknownのまま拒否 |
| `browser-revenue-smoke.cjs` | 記事・LP・gameの未許可広告遮断、実計算操作のfunnel重複防止と拒否後の再開始。Google連携はstubであり実サービスへの送信成功を証明しない |
| 既存Node検査 | 公開HTMLの入力type/inputmode・ARIA参照は実タグを読む。コメント中の偽タグを拒否し同じ属性の引用符変更を許容。公開人気記事の日付は実在するUTC日付も確認 |

上記へ移したprivate関数名・CSS宣言列・古いヘッダー/固定過去日時の検査は退役履歴として保持する。ブラウザhelperだけの変更でも既存PR GateのChromium検証が動くよう影響判定に登録する。新しいworkflow・必須ゲート・フレームワークは追加しない。実外部広告/CMP負荷、内容の意味・最新公式資料、CI/公開経路の残る精査は後続段階へ保持する。

## 記事一覧の静的ページ契約（2026-10-04）
番号付き一覧の導入後は、browser-reading-ui.cjs の旧pageクエリ正規化とページ送り・戻る操作を /blog/page/N/ の表示ページに照合する。検索条件とキーボードフォーカス、540px未満で最初の記事が見える保証は維持する。

## 読者の次の疑問への案内（2026-10-05）

| テスト | 保護する挙動 |
| --- | --- |
| `reader-related-choices.test.cjs` | 選定した3記事の実在性、自己リンク・重複防止、言語切替の保持、再生成での増殖防止 |
| `reader-generator-idempotence.test.cjs` | Generated TOC and related-guide return links: repeated generation, line endings, heading updates, ordering, and required section contract. |

自然文検索・桁の区別・目的別ガイドは既存 article-search-language、固定IDと同意・自由入力非送信は analytics-core、ゲーム記事の人気対象と正規URL重複は update-japanese-popular-guides に追加する。

## 2026-10-13 記事構成再生成後の更新日

`article-date-contract.test.cjs` に、構成生成を2回実行しても後日の実改稿日を台帳・HTML・構造化データ・フィード・サイトマップへ保持する回帰ケースを追加した。旧固定日への巻き戻りを再現した修正であり、既存の日付契約の担当内とする。本文の特定文言や恒久的な記事件数は固定しない。

## Draft中のCI抑制（2026-10-05）

| テスト | 主担当の保証 |
| --- | --- |
| `ci-draft-lifecycle.test.cjs` | Draftのrunner抑制、Ready時の実検証、必須チェック名と進行中検証の保護 |

実workflowの条件を評価し、Draftではrunnerを起動せず、ready_for_review・通常PR・手動実行・定期計測では従来の検証を実行することを保護する。Draft専用チェック名と独立したconcurrency groupにより、必須のPR Gateと進行中の実検証を上書きしない。

## 2026-10-05 記事トップ・内容の整合・人気記事更新

2026-10-16のモンスト購入先比較は 既存 `game-seo-depth.test.cjs` で月イチ購入枠・将来価値・Web還元・同単価と入力境界を保護する。共有同意と値の非送信は既存 `analytics-core.test.cjs`、実操作・条件変更時の古い結果の非表示・スクリプト失敗時の本文保持は既存の必須 `browser-reading-ui.cjs` が担当する。ワークフローや必須ゲートは増やさない。

| テスト | 主担当の保証 |
| --- | --- |
| `reader-outcomes.test.cjs` | 未登録定義・取得0件・部分取得の区別、台帳の役割結合、成熟したコホート、順序付き計算ファネル、数式注入防止 |

記事トップを読む入口とし、記事の戻り先と構造化パンくずを一致させる。台帳に合わせた本文見出し・検索・共有・Articleデータの同期、Play Passの基本説明への直接リンク、履歴を停止した場合を含む再訪入口は既存の記事検査と必須ブラウザsuiteで確認する。最初の画面は疑問の入口と記事一覧へのスキップを保証し、一覧へ進んだ後の先頭記事・画像・操作の確認を保持する。人気記事の既存テストは、正常な新期間なら同じ順位でも更新すること、同期間の再実行と不完全データでは変更しないことを保証する。

## 2026-10-29 ゼンゼロ会員記事の改稿

`game-seo-expanded.test.cjs` はCOGNOSPHEREの日本語商品ページを確認し、30日間の受取・1:1換算・即時受取との違い・Google Play価格未確認を引き続き検証する。旧英語URLと改稿前の固定文言を前提にしない。

## 2026-10-29 パズドラパス記事の改稿

`game-seo-wave3.test.cjs` は記事内の編成枠とランク経験値の特典を改稿後の文で確認し、無料体験の自動更新と停止期限も保護する。

## 2026-10-29 ウマスクの購入経路

`game-seo-expanded.test.cjs` はWebStore購入・更新時の無償50個を同経路に限定し、Google Play側の毎日分の計算に混ぜないことを確認する。公式サポートとWebStoreの個別案内を併記。


## 2027-01-01 旧WordPress先行記事の静的配信復帰

既存の実Apache検査で旧有効化目印の有無・PHP故障の全条件において同一URLから静的HTMLを配信し、その他の記事・ホスト、CMSログインのnoindex/Varyおよび非公開ステージングの既存検査を維持する。過去の目印ONの期待動作だけを静的運用へ更新。既存のSEO検査から先行1記事のインライン例外を削除し、従来許容されたインライン一式も失敗とする。既存実ブラウザの読書UIに対象記事で320/390/768/1280pxの旧版8項目の静的目次・出典・保存・JSエラー・横はみ出し・人気記事スナップショット検査を統合し、対象記事の変更時もcore suiteを省略しない。既存の必須ワークフロー、CMSディレクトリとDBの保存を維持。
