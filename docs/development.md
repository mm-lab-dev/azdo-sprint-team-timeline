# Development

`npm run assets:navigation`で、左メニュー用の透過32px PNG（16px表示用2倍解像度）と`artifacts/hub-icon-preview.png`を生成します。明るいテーマは黒系、暗いテーマは白系のタイムラインアイコンを使用します。実ホストでのメニュー表示確認は別途必要です。

Azure BoardsにSprint単位の閲覧専用タイムラインを追加するAzure DevOps Services拡張です。選択チームのBacklog levelsから、標準Processとカスタムタイプの対象・集計上の役割を取得します。

USのIteration Pathだけに依存せず、取得対象の子Taskの所属Sprintを集約します。要件・タスク相当の項目自身の有効なSprintも和集合に含め、ポートフォリオ自身のIterationは使いません。横軸は日・週・月ではなく、すべて等幅のSprint列です。

## ローカル開発

Node.js 22.12以降（検証: 22.23.4）、npm 10以降。

```powershell
npm ci
npm run start:mock
```

http://127.0.0.1:4200 を開きます。スタンドアロンではモック、Azure DevOps Hubのiframeでは実データモードです。モックの基準日は2026-11-16に固定し、実データはブラウザーの現在の暦日を使います。Sprint自体の日付はタイムゾーン変換しません。`?scenario=403`、`429`、`network`、`empty`、`partial`、`slow`、`large`で異常状態・性能用データを確認できます。

```powershell
npm test -- --coverage
npm run lint
npm run format:check
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $PWD '.cache/ms-playwright'
$env:TEMP = Join-Path $PWD '.cache/tmp'
$env:TMP = $env:TEMP
New-Item -ItemType Directory -Force $env:TEMP | Out-Null
npx playwright install chromium
npm run test:e2e
npm run package:vsix
```

依存・ブラウザー・ビルドのキャッシュとテスト出力はリポジトリ内です。`dist/`にビルド、`artifacts/`にVSIX・画面キャプチャ・性能測定、`playwright-report/`にE2Eレポートを生成します。

Angularはラッパースクリプトを通して起動し、一時出力先も`.cache/tmp`へ固定します。E2Eは開発サーバーとの競合を避けて4211番ポートを使います（`E2E_PORT`で変更可能）。

## 集約と表示

- 選択チームのArea（includeChildren対応）と選択Sprintの正確なパスに一致する要件・タスク相当のタイプを起点に、必要な同一プロジェクトの祖先だけ取得します。Closedを除外しません。
- 要件・タスク相当の項目は自身の有効Sprintと取得した子孫のSprintの和集合の最小〜最大。ポートフォリオは子孫から集約します。
- 範囲外の子Taskは取得しません。祖先US自身の既知の範囲外Sprintはクリップ前の期間に含め、矢印で示します。この表示は「全期間」ではありません。
- TaskのないSprintは斜線。Taskがない計画済みUSは自身のSprintを斜線で表示します。親・統合行でも取得した子孫Taskの有無で判定します。
- 表示モード、検索、担当者・状態フィルター、折りたたみは集約期間を変更しません。フィルターは一致項目と祖先を残し、必要な階層を自動展開します。
- 取得漏れ、欠損親、別プロジェクトの親、循環、対象外階層、上限は警告します。空の成功結果として隠しません。

## API・セキュリティ

SDK 4.2で認証、プロジェクト/Location取得、テーマ同期、ロード完了通知、Work Itemフォーム遷移。読み取りRESTは7.1固定。Teamsページング、WIQLをSprintごとに分割、Work Itemを200件バッチ、祖先探索は最大64階層。429/500/502/503/504は最大3回再試行し、Retry-Afterの秒/HTTP日付を尊重します。60秒超なら待ち続けずエラー表示します。チーム・範囲変更で古い応答を破棄します。

スコープは`vso.work`と`vso.project`のみ。Work Itemの更新APIはありません。POSTは読み取り用WIQL/batchだけです。PAT、外部バックエンド、テレメトリ、データ永続化はありません。取得データ・トークンをログ出力しません。

生成SDKクライアントを使わない理由と公式資料は[決定記録](decisions.md)に記載しています。

## VSIXと一般公開の準備

表示名は`Sprint Team Timeline`、publisherは`mm-lab`、拡張IDは既存の`azdo-sprint-timeline`を維持します。既存のcontribution IDと言語設定キーを継続利用し、フィルター設定はversion 2へ更新して、リポジトリ/npm/Angularプロジェクト名とビルド出力先は`azdo-sprint-team-timeline`です。配布方式は一般公開（`public:true`）で、配布先組織は指定しません。Marketplaceへのアップロード・公開は未実施です。別のpublisherを使う場合は指定して再生成してください。

```powershell
$env:AZDO_PUBLISHER = 'your-publisher-id'
npm run package:vsix
```

1. 利用者がMarketplaceのpublisher管理画面で公開権限を確認し、レビュー済みのVSIXをAzure DevOps拡張としてアップロードします。公開手順は[Publishing](../PUBLISHING.md)を参照してください。
2. 組織管理者が`vso.work` / `vso.project`の読み取り権限を確認してインストールします。
3. AgileプロジェクトのBoards → Sprint Team Timelineを開きます。
4. [手動スモーク手順](manual-smoke.md)でA14を確認します。

この作業では公開・アップロード・組織へのインストールを実行しません。実組織テストなしでA14を合格にしません。

## 構成と検証

`src/app/domain`は純粋な抽出・集約・表示関数、`data`はrepository、`core/azure-devops`はSDK/HTTP、`features/execution-plan`はSignalsベースのUIです。PrimeNGは検索入力とテーマに使用します。

[実装計画](implementation-plan.md) / [受け入れ結果](acceptance.md) / [決定記録](decisions.md)

モック用アバターは`npm run assets:avatars`で再生成します。SVG原本は配布対象外の`resources/avatar-sources/`、配布用PNGは`src/assets/avatars/`に置きます。MarketplaceはSVGファイルの同梱を受け付けないため、パッケージ生成前に混入を検出します。

## 言語切替

日本語・英語の辞書とメッセージ型は`src/app/i18n/messages.ts`、画面の言語状態は`localization.ts`に置きます。初期言語はSDKの`getPageContext().globalization.culture`、取得できなければブラウザー言語を使います。自動モードの未対応言語は英語です。手動設定はブラウザーのlocalStorageに言語コードだけを保存し、ストレージが使えなくても切替を継続します。

診断は翻訳キーとパラメーターで保持し、取得後に言語を切り替えても再取得せず表示を更新します。Work Itemのタイトル・状態・Sprint名などの元データは翻訳しません。テストは辞書のキー・埋込値、日本語/英語、SDK言語、選択状態の維持、保存不可環境、初期化エラーと既取得の警告の切替を確認します。既存UIテストと掲載画像生成は日本語ロケールを明示し、表示を再現可能にします。

## フィルターの保存

`src/app/preferences/filter-preferences.ts`で種類・状態・担当者の除外リストを保存します。SDKのhost/project/userのIDとTeam IDでキーを分離し、初回の取得前に復元します。Epicも初回から取得対象へ反映します。検索・Sprint範囲・展開状態は保存しません。全選択は空の除外リスト、全解除は現在の候補を除外リストへ登録します。担当者は除外したIDと表示名だけを記録し、画像URLやWork Item本文は保存しません。

後から見つかった状態・担当者・未除外の対応種類は自動表示します。範囲内にいない除外候補も設定とチェック欄に保持し、除外を解除できます。保存形式はversion 2、Hubのキーは`azdo-sprint-timeline.filters.v2:`です。旧形式は移行せず、Hubは既定値、ダッシュボードは再設定とします。ストレージが利用できない場合も同じタブ内では設定を維持します。

## ダッシュボードウィジェット

同じエントリーポイントの`?view=widget`が本体、`?view=widget-config`が設定パネルです。Hubは従来どおりクエリ指定なしで開きます。`src/app/dashboard/settings.ts`でバージョン付き設定を検証し、現在のSprintから先へ指定件数（1〜12）を選択します。`bridge.ts`はSDKにload/preload/reload・設定load/onSaveを登録し、ConfigurationChange通知を通してプレビューを更新します。

ウィジェットの設定はダッシュボードのcustomSettingsへ保存し、HubのlocalStorage設定を読み書きしません。本体は既存のチャート・取得・階層・USのSprint別進捗を共用します。スタンドアロンでも同じviewクエリでモックを確認できます。実SDKのiframeとホストRPCを使うE2Eで保存・再読み込み・未設定・エラー・フォーム遷移を検証します。
