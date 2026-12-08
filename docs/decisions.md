# 決定記録

- Backlog levelsの所属タイプとrankを読み取り、Portfolio / Requirement / Taskの役割を共通化する。祖先は実際の親リンクを辿って取得し、タイプ名や表示フィルターで打ち切らない。取得対象には循環・64段階の上限・権限不足の保護を適用する。選択したタイプだけで表示ツリーを投影し、非選択の中間階層を飛ばす。表示選択・折りたたみ・フィルターは元の期間集約を変えない。取得漏れと階層の注意を別表示にし、表示範囲外のSprint設定は情報として扱う。
- 同じ種類・同じ実際の親・完全一致タイトルの項目だけを表示行として統合する。親なし同士も対象。表示上の親が同じになっても元の親が異なる項目は統合しない。元ID・担当者・状態・Sprint・期間は保持し、統合行やセルから各IDへ遷移できるようにする。
- 種類・状態・担当者はチェックを外した候補だけを除外する。各除外条件をANDで適用し、新しく見つかった候補は自動表示する。全選択は空の除外リスト、全解除は現在の候補を除外する。未割当担当者も選択でき、担当者の識別はIDを優先する。画像が取れなければ頭文字を表示する。
- 斜線は取得したTaskがないSprintを示す。Taskが一つもないUSも、自身のSprintに斜線で表示する。親・統合行も同じ基準とし、表示階層の省略で判定を変えない。
- 完了率はユーザー指定の `(Original − Remaining) / Original × 100`。標準フィールド`Microsoft.VSTS.Scheduling.OriginalEstimate`と`Microsoft.VSTS.Scheduling.RemainingWork`を使用する。親と統合行は工数を加算し、割合の単純平均や親の二重計上はしない。負値・100%超は数値を維持し、描画だけをバー内に収める。見積未設定・0なら割合を表示せず、不足項目を除いた参考値には*を付す。％はバーの端に小さな文字で添える。

- 0.1.1: ブラウザーの標準fetchはクライアントオブジェクトをthisとして呼び出すと`Illegal invocation`になるため、`globalThis.fetch`を呼ぶラッパーで保持する。Node/モックのみでは検出できなかったため、実SDKのiframe起動から標準fetch・Team選択まで通すE2Eを追加。チーム一覧0件はWork Itemの空結果と区別し、更新で一覧取得から再試行する。

- 公開用構成は`3mf-gcode-preview`を参考に、画像付きREADME・CHANGELOG・SUPPORT・TESTING・PUBLISHING・MITライセンス・第三者表記へ分離。npm名/Angularプロジェクト名/配布パスは`azdo-sprint-team-timeline`、表示名はSprint Team Timeline。既存拡張の更新用に拡張ID・contribution IDと言語設定キーは`azdo-sprint-timeline`を維持し、フィルター設定はversion 2の除外リストへ更新する。
- publisherは`mm-lab`、リポジトリは`mm-lab-dev/azdo-sprint-team-timeline`をユーザー確認済みの設定として反映。指定されたGitHubリポジトリをoriginに設定。初版企画書は名称・拡張IDのみ更新し、機能仕様は維持する。
- 配布方式は一般公開。manifestの`public:true`は公開用パッケージの設定であり、アップロード・公開操作は未実施。配布先組織の指定・固有の組織名・ローカル絶対パスをソースや配布物に含めない。

- 既存アプリ構成なし。Angular 21.2 / PrimeNG 21.1の同一メジャーを選択。npm lockfileで固定する。
- Sprint列は日付間隔に依存せず等幅。日付はISO日付の先頭10文字で比較し、タイムゾーン変換をしない。
- US自身の有効なIterationは補助的に和集合へ含める。子Taskが別Sprintにある場合も必ず期間へ反映する。Feature自身のIterationは無視する。
- SDK 4.2.0 / extension-api 5.281.0に固定。最新SDK 5はextension-apiのpeerDependencies（^2 / ^3 / ^4）外なので採用しない。
- SDKクライアントを先に調査したが、この版の生成済みクライアントは7.2-previewを使い、Fetch.jsの例外がRetry-Afterヘッダーを保持しない。そのため取得層はSDK認証を使うREST 7.1アダプターとし、APIパッケージの型で契約を確認。SDKはプロジェクト・Location取得、テーマ通知、認証、フォーム遷移に使用する。
- チーム一覧は読み取り用 `vso.project`、Work/WITは `vso.work`。PAT・外部バックエンド・テレメトリなし。
- Work ItemのRelations展開ではfields指定と併用しない（API互換性のため）。本文等を永続化・ログ出力しない。
- WIQLはSprintごとに実行し、上限に達したSprintは部分取得警告と範囲縮小案内。文字列リテラルは引用符をエスケープし、Area includeChildrenを反映。
- APIは同時実行を抑える逐次バッチ。429/一時的5xxを最大3回再試行。Retry-Afterの秒数/HTTP日付に対応。60秒超の指定は即座にエラー表示し、指定時刻より早く再試行しない。

## 公式資料（2026-11-27確認）

- [SDK RESTクライアント](https://learn.microsoft.com/en-us/azure/devops/extend/develop/call-rest-api?view=azure-devops)
- [Hub追加](https://learn.microsoft.com/en-us/azure/devops/extend/develop/add-hub?view=azure-devops)
- [認証](https://learn.microsoft.com/en-us/azure/devops/extend/develop/auth?view=azure-devops)
- [Teams: ページングとvso.project](https://learn.microsoft.com/en-us/rest/api/azure/devops/core/teams/get-teams?view=azure-devops-rest-7.1)
- [Iterations: timeframe省略で全チームSprint](https://learn.microsoft.com/en-us/rest/api/azure/devops/work/iterations/list?view=azure-devops-rest-7.1)
- [Area設定](https://learn.microsoft.com/en-us/rest/api/azure/devops/work/teamfieldvalues/get?view=azure-devops-rest-7.1)
- [最大200件・Omit・Relations](https://learn.microsoft.com/en-us/rest/api/azure/devops/wit/work-items/get-work-items-batch?view=azure-devops-rest-7.1)
- [WIQL](https://learn.microsoft.com/en-us/azure/devops/boards/queries/wiql-syntax?view=azure-devops)

## 追加の表示調整

- バーの担当者画像は割当済みの項目だけに表示する。未割当はフィルター・ツールチップでは引き続き選択・確認できる。統合行でも未割当を人数に数えない。
- 完了率はタスク相当と要件相当のタイプに表示する。USはそのSprintに所属する取得済み子孫Taskの見積・残作業を加算し、US自身の工数や他Sprintの工数は含めない。子Taskや計算可能な工数がなければ非表示。有効な0%は表示する。統合USもSprint単位で加算し、表示種類・フィルター・折りたたみで計算対象を変えない。ポートフォリオには表示しない。Bugはチーム設定の役割に応じて扱う。
- BugCategoryの所属タイプを取得し、バックログ設定のbugsBehaviorに従って要件・タスクへ分類する。offでは起点・表示候補から除外する。祖先として取得されたoffのBugは内部に保持し、表示行を省略する。
- [公式のBug表示設定](https://learn.microsoft.com/en-us/azure/devops/organizations/settings/show-bugs-on-backlog)には要件・Taskとして扱う選択肢があるが、この拡張もチーム設定に追従する。実際の親子リンクは保持し、標準外の関係も取得できるものを表示する。

## 言語設定

日本語・英語と自動判定を用意する。保存された明示選択を優先し、自動時はSDKの[GlobalizationContext.culture](https://learn.microsoft.com/en-us/javascript/api/azure-devops-extension-sdk/globalizationcontext)を参照、取得できなければブラウザー言語、未対応なら英語にする。言語変更は取得・集約・フィルター条件を変えない。警告やエラーは表示時に翻訳し、元データのタイトル・状態名は保持する。言語コードだけをlocalStorageへ保存し、保存を拒否されても動作する。

## フィルター設定の永続化

種類・状態・担当者は除外リスト方式で保存し、新しい候補は自動表示する。組織・プロジェクト・利用者・TeamのIDで分離し、検索・期間・展開状態は永続化しない。除外した担当者のIDと表示名を保存し、範囲外でも除外を解除できるようにする。全選択は除外なし、全解除は現在の候補を除外する。version 2へ一本化し、旧形式の互換分岐は作らない。旧Hubフィルターは既定値へ戻し、旧ダッシュボード設定は保存し直す。

## ダッシュボード表示

ウィジェット本体と設定を別contributionにし、[公式のDashboard widget契約](https://learn.microsoft.com/en-us/azure/devops/extend/develop/add-dashboard-widget)とSDK公開APIを利用する。現在を含む先のN Sprintを表示し、残りの登録Sprint数が不足する場合は存在する分までとする。設定はウィジェット単位のcustomSettingsで共有し、Hubの個人設定と分離する。日付による日・週・月の軸は追加しない。

## バックログ設定対応（0.5.0）

- REST 7.1のチームbacklogconfiguration、プロジェクトworkitemtypecategoriesとworkitemtypesを読む。追加権限は不要。設定取得失敗はエラーとし、標準Agileへ黙ってフォールバックしない。
- タイプ名・色と所属レベルをフィルター・凡例・集計に共用する。実際の親子リンクを保持し、rankの逆転や同一階層の親子は警告して表示を続ける。
- 要件自身の工数を子孫タスクと二重計上しない。標準工数が欠けるProcessでも期間は表示し、計算不能な進捗は非表示にする。
- version 2保存形式は維持し、タイプの除外値は任意の空でない文字列を許す。追加タイプは既定で含め、削除されたタイプの保存値は再追加に備えて保持する。
- 対象外タイプは祖先として内部に保持するが行は省略する。独自工数フィールドのマッピングは扱わない。

- 進捗はバー下端の高さ4pxのゲージで表す。全タイプ・ライト／ダークで完了部分は濃紺、残りは薄い青灰色に統一する。バー本体の設定色と％の文字サイズ・太さ・背景・位置は維持する。計算不能な進捗にはゲージを出さない。0〜100%を超える値の表示と描画のクリップ規則も維持する。
