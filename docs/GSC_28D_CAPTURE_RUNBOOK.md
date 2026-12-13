# Search Console 非重複28日履歴 — 導入手順

最終更新 2026-12-13

## 目的

`PlayPoint Analytics` の最新ビューは Search Console の query × page を取得できているが、
ローリング更新だけでは Issue #181 が必要とする「過去28日 vs その直前28日」を後から再現できない。

P0では、単に query × page を保存するだけでなく、計測Baselineで定義済みの3層を同じ `pair_id` で保存する。

1. **Raw** — query × exact URL。fragmentを保持。
2. **Normalized** — query × base URL。Rawからfragmentだけを除去して集約。
3. **Property Total** — dimensionなし、Search Console APIの `byProperty` で直接取得。

## 保存するシート

### `🗃GSC 28日履歴`

current / previousの2窓 × 3層を同じ `pair_id` へ保存する。分割前の履歴は本体で参照し、新規分は本体の `🗄GSC保存台帳` から対象の履歴ブックを開く。

- `current_28d`: 最新FINAL日を末尾とする28日
- `previous_28d`: その直前28日
- 期間は1日も重複させない
- Search typeは `web`
- Search Console APIの日付基準は `America/Los_Angeles`
- FINALのみ比較へ使用
- Property Totalをquery行の合計で代用しない
- APIが返した `responseAggregationType` も保存する

列:

`pair_id / window_role / layer / period_start / period_end / record_type / search_query / exact_url / base_url / clicks / impressions / ctr / avg_position / data_state / search_type / dimensions / request_aggregation_type / response_aggregation_type / site_property / api_timezone / fetched_at / source / derivation`

### `🔍GSC 28日比較`

Rawの query × exact URL を現28日・前28日で比較する。
Issue #181の根拠として使う。

上部にはProperty Totalのcurrent / previousも表示し、
「見えているquery行」とプロパティ全体を混同しない。

### `🧹GSC 28日正規化`

Normalizedの query × base URL を現28日・前28日で比較する。

同一ページの `#fragment` が複数行へ分散しても、
ページ単位のSEO判断では1つのbase URLとして確認できる。

## Apps Script

GitHub:

`scripts/gsc-nonoverlap-28d.gs`

既存の PlayPoint Analytics に紐づく Apps Script プロジェクトへこのファイルを追加する。

### 必要な設定

Script Properties:

- `SEARCH_CONSOLE_SITE_URL`
  - 既存のSearch Console取得処理で使っている**同じプロパティ文字列**を設定する。
  - URL-prefix / domain propertyを推測で変更しない。
- `PLAYPOINT_ANALYTICS_SPREADSHEET_ID`
  - bound scriptなら不要。
  - standalone scriptの場合のみ設定する。

必要権限:

- Search Console readonly
- Spreadsheet
- external request
- 既存のDrive権限と共通の保存先設定（`SCRIPT_KEYS.DATA_ROOT_FOLDER_ID`）

## 初回実行

Apps Scriptエディタから:

`captureGscNonOverlapping28d()`

を1回実行する。

成功条件:

- `🗃GSC 28日履歴` に current / previous × Raw / Normalized / Property Total の6組が入る
- `🔍GSC 28日比較` が `READY` になる
- `🧹GSC 28日正規化` が `READY` になる
- Property Totalの `response_aggregation_type` が `byProperty`
- Rawの `response_aggregation_type` が `byPage`
- site property / search type / API timezoneが履歴に残る
- 同じpair_idを再実行しても重複追記しない

partial writeが発生した場合は、次回のAPI応答と既存レコードが同じ場合だけ不足行を補完する。
異なるスナップショットを混ぜず、既存履歴を保護する。6層に加えて完了証跡を照合するまで取得済みとしない。

## 自動実行

初回確認後に1回だけ:

`installPlayPointGsc28dWeeklyTrigger()`

を実行する。

同名triggerがある場合は新規作成しない。
毎週金曜8時台に最新FINAL日を基準として current / previous の3層を保存する。

## Fail-closed

以下ではIssue #181を完了扱いにしない。

- current / previous の片方がない
- Raw / Normalized / Property Total のいずれかがない
- 28日ではない
- 期間が重複している
- PROVISIONALを比較に使っている
- Rawのaggregationが `byPage` ではない
- Property Totalのaggregationが `byProperty` ではない
- site property / search type / API日付基準を追跡できない
- ローリング30日同士を28日比較の代わりにしている

## 既存表との役割分担

- `🔎検索語×ページ`: 最新状況を見る運用ビュー
- `🎯SEO改善候補`: 最新状況からの機械的な候補抽出
- `🗃GSC 28日履歴`: 3層の比較証拠SSOT
- `🔍GSC 28日比較`: exact URLの前後比較
- `🧹GSC 28日正規化`: base URLの前後比較

最新ビューと比較証拠は別責務として維持する。


## 2026-11-25 履歴索引・完了証跡

`🗂GSC履歴索引` は履歴正本のpair_idの連続行範囲と走査カーソルを保存する派生表。初回・28日ごとの全走査は2万行のブロック単位、通常は新規追記分だけを走査する。非連続の補完ブロックを個別に参照し、境界や対象pairに不一致があれば再索引する。履歴の任意編集・途中への行挿入はappend-only契約外。管理者が必要に応じて `rebuildPlayPointGscHistoryIndex()` を実行する。索引・履歴の直接編集を避ける。

取得成功時、保存行数とSHA-256を検証して最後に同じpair_idの `PAIR_RECEIPT` 行（layer=capture_receipt、derivation=GSC_CAPTURE_V1:行数:ハッシュ）を追加する。従来の6層とは別のメタデータ行であり検索クリック等の集計対象ではない。完了証跡のない旧履歴はAPIで再取得して同じ内容と確認できた場合のみ証跡を付ける。既存データと一致しない時や証跡と保存結果が異なる時は保留し、変更・削除しない。API上位行の取得の完全性であり、匿名検索を含む全検索語の網羅性ではない。

索引にはブックごとに全タブの割当セルと運用目安までの差を表示する。分割後の容量確認と復旧手順は末尾を参照。

比較ビューは完了証跡の照合後に新しい表を組み立て、READYと明細を一括保存する。手動で古いpairを再取得しても、より新しい比較ビューを上書きしない。新旧の比較シートは独立した書込なので、障害時は実行ログ・各pair_idを確認する。

## 日別検索需要と速報（2026-12-13）

週次の30日詳細、金曜の28日履歴、P1/P2の保存契約は維持する。日付と検索種別は PT（America/Los_Angeles）の web。日次の取得日時と監視の実行時刻は JST。

- `⚡検索速報` は6時間ごとに当日を含む3日を1日ずつ取得。時間×検索語×完全URLの上位5,000行/日で、上限超過日は健康状態の補足に記す。最新は保存行の最終観測時刻。未確定開始は別項目で、APIから返らなければ空欄。最新の検索が必ず返る保証はない。
- `📅検索語日次` は連続する確定14日と、その後のPT前日までの暫定行。検索語単位の byProperty。毎日再取得し、確定した日を FINAL として置き換える。
- `🔗検索語×ページ日次` は確定7日と同じ暫定期間。byPage の完全URL。複数ページの表示を合算して検索語の総数に使わない。
- `📈検索需要7日比較` は最新確定日までの7日とその直前7日、同様の3日比較、最終日と前日の表示回数。プロパティ単位の検索語明細からCTRを再計算し、平均順位を表示回数で加重する。代表ページは確定7日の単日クリック最多、同数なら表示回数、さらに同数なら新しい日を優先する。

注目点をフィルタで絞る。前7日未観測を新規候補、前13日未観測で最終日に現れた語を最終日初出とする。表示が前期の1.5倍以上かつ3日で10回以上増、7日で20回以上増を急伸とする。7日で20回以上減かつ前期が今期の1.5倍以上を減少、表示20回以上でクリック0をクリックなしとする。前期だけの語は直近未観測。これらは編集判断用の目安。APIの匿名化や上位行制限があり、未観測は検索需要ゼロやサイト初出を意味しない。記事の有無はページ明細と記事一覧で確認する。

### 反映と復旧

1. 非公開本体を退避し、既存の `gsc-nonoverlap-28d.gs` と同じプロジェクトへ `scripts/gsc-daily-demand.gs` を追加。稼働本体 v11.6.3 に `docs/patches/playpoint-analytics-gsc-demand.patch` の対象箇所が一致することを確認して反映する。秘密情報や稼働本体全文をGitに含めない。トリガーの再登録、権限や公開設定の変更は不要。
2. `runSearchConsoleProvisional()` で両経路を確認する。既存の有効な6時間トリガーでも同じ処理が起動する。PT日が変わったとき、確定日が進んだとき、未完了・失敗時に再集計する。日次だけ手動で取り直す場合は `capturePlayPointSearchDemand()` を使う。
3. `🩺データ鮮度・システム状態` の「GSC 検索需要（日次）」で確定日と連続失敗数を確認する。36時間更新なし、または確定日がPT当日から5日以上前なら STALE。暫定明細の未着時は PARTIAL。取得不整合・欠落・上限到達時は ERROR。全取得と検証の後、明細2表、比較表の順に書く。3表間は非トランザクションなので、障害時は取得日時が一致するまで混ぜず再実行する。
4. 新設3表は固定期間の再生成用。手入力を避け、日別・速報の過去の明細はDrive、28日比較は履歴ブックを参照する。各明細35,000行、比較15,000行が安全上限。容量監視と合わせて見直す。復旧時は先に本体差分のみを逆適用。新設表、既存の履歴、トリガーは消さない。

[Google 推奨の日別取得](https://developers.google.com/webmaster-tools/v1/how-tos/all-your-data)・[検索集計APIの仕様](https://developers.google.com/webmaster-tools/v1/searchanalytics/query)

## 分割保存と復元（2026-12-13）

### 保存先と読み方

共通のデータ保存先にある `Archives/GSC_History` を使う。移行前に本体の全タブを含むコピーを定期バックアップの世代整理対象外に保全し、権限、タブ数、履歴の先頭・末尾、索引を照合する。既存の共有範囲とトリガーを維持する。

| 対象 | 参照先 | 保存単位 |
| --- | --- | --- |
| 分割前の28日比較 | 本体の `🗂GSC履歴索引` と `🗃GSC 28日履歴` | 元の期間と行を保持 |
| 新しい28日比較 | 本体の `🗄GSC保存台帳` → `28D` | 期間ごとに1ブック。保存行数は完了記録を含む |
| 28日比較の保全用コピー | 台帳のF列 → `28D_backup/YYYY-MM` | 対象期間の終了日ごとにヘッダーと23列の全行 |
| 日別明細 | `Daily/YYYY-MM` | 取得日ごとに検索語、ページ別明細、確定日、未着日 |
| 速報 | `Hourly/YYYY-MM` | 期間末日ごとに時間・検索語・URL、観測範囲、上限到達日 |

28日比較は従来の履歴を先に調べ、既存の期間を二重に分割しない。新規分は `WRITING` で保存先を登録し、6層と完了記録の再読、圧縮コピーの展開・照合を経て `VERIFIED` とする。ここまで成功してから本体の比較ビューを更新する。確認日時は保存確定時のJST。再試行時も同じ保存先を参照し、登録済みのブックがない場合は処理を止める。

日次と速報は、取得・検証したデータを圧縮保存してから本体の直近期間を更新する。日付はPT。保存形式は `PLAYPOINT_GSC_ARCHIVE_V1` のUTF-8 JSONをgzipで圧縮したもの。同日・同内容は同じファイルを再利用し、値が変われば別ファイルに残す。自動削除はしない。開始前の過去の速報やAPI非公開の検索語は遡って復元できない。

### 容量監視

毎日の `📋運営ダッシュボード` の「GSC履歴容量」で、本体全タブの割当セル数（各タブの最大行数×最大列数の合計）、取得可能なDrive使用率、台帳へのリンクを確認する。800万セルは本体の運用目安。分割によって旧来の週ごとの増分は変わるため、残り週数は表示しない。

- `PLAN_SOON` は目安まで100万セル未満、または取得できたDrive使用率が90%以上。増加の大きい表とDrive空き容量を確認する。
- `PLAN_ARCHIVE` は本体が800万セル以上。次の分割対象を選び、データの退避・検証後に新規書き込み先を切り替える。既存の行は削除しない。
- `CHECK` は分割保存が未実施または未完了。`ERROR` は台帳、索引、直近の保存先、Drive接続などに問題がある。毎日の確認は最新ファイルの存在確認を含む。過去の全ファイルの内容照合は実行しない。

### 照合・障害復旧

1. 同一のApps Scriptプロジェクトで `gsc-nonoverlap-28d.gs`、`gsc-daily-demand.gs`、`playpoint-analytics-growth-review.gs` を一緒に管理する。取得失敗時はデータ鮮度、台帳と実行ログを確認する。同一期間の再実行は保存済みの値と一致する範囲のみ補完する。
2. `verifyPlayPointGscStorage()` で台帳の最新期間の圧縮データを展開し、ハッシュ、6層、完了記録、全行全列の値を履歴ブックと照合する。比較表や履歴に書き戻さない。台帳G列は比較証跡、H列は展開後のJSONのSHA-256。
3. 個別に復元する場合はコピーを別の場所で展開し、改行や文字コードを変えずにSHA-256をファイル名末尾と照合する。`site`、`date`、`kind`、`schema` を確認する。28日は `payload.headers` と `payload.rows`、日次は `payload.data.queries` と `payload.data.pages`、速報は `payload.dimensions` と `payload.rows` を使う。
4. 復旧先は別の空ブックにする。検索語、URL、日付などは文字列として扱い、数式として評価しない。行数、対象日、指標、証跡を照合し、不一致の際は元データ・台帳を保持して原因を調べる。既存ファイルの上書きや参照先の切り替えは自動で行わない。
