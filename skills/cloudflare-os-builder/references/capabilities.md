# Cloudflare OS機能マップ

## 読み方

この資料はCloudflare OS v2（リポジトリが示すAugust 2026 early-access世代）の調査起点であり、永続的な保証ではない。実行時は対象チェックアウトのソースを確認し、追加・削除・API変更を反映する。

提案では必ず次のラベルを付ける。

- **標準**: 対象版の標準機能で確認済み
- **組合せ**: 複数の標準機能で実現
- **拡張**: 独自実装または外部サービスが必要
- **未確認**: ソース／公式資料で根拠を確認できていない

## プラットフォーム中核

### AgentとWorkspace

- 汎用Code Mode Agentで、接続済みbindingを使った一回限りの読み取り・加工・操作を行える。
- AgentへWebページを取得させ、公開ドキュメントを調査できる。これはAgent用であり、Gadget実行時のネットワーク機能ではない。
- 1つのWorkspaceに複数Gadgetと外部接続を持てる。
- AgentはGadgetの作成、ファイル編集、binding接続、既存Gadget APIの呼び出しを行える。
- チャットへテキスト、画像、PDFなどを渡せる範囲は選択AI providerに依存する。
- 組織固有のContext LibraryをAgentに読ませられる。

### Gadget

- 小規模な個人／チーム向けアプリをAIまたは手作業で作れる。
- `server.js`の`Gadget` Durable Objectでサーバーロジックを実行する。
- `client.js`がsandboxed iframe内でDOM UIを構築する。`index.html`は使わない。
- Cap'n Web RPCでclientからserverメソッドを呼び、callback／subscriptionでリアルタイム更新できる。
- Durable Object KVとSQLiteへ状態を永続化できる。
- 複数クライアントの共同操作、presence、再接続を設計できる。
- スマホ／PC対応の任意UI、フォーム、一覧、カンバン、ダッシュボード、エディタ、ゲームなどを作れる。
- HTML、PDF、PNG、JPEGのbrowser exportと、CSVなど任意MIMEのserver exportを定義できる。
- Gadget server/clientはインターネットへ直接`fetch()`できない。外部アクセスは明示的なbindingだけを使う。
- client側のlocalStorageを正本にせず、server storageを使う。

### Blueprint

- Gadgetのコード、binding要件、メタデータを再利用テンプレートとして公開できる。
- 利用者ごとに独立したGadget、storage、chat history、credential／bindingを作る。
- 元GadgetのSQLite、チャット履歴、認証情報は含めない。
- リンク共有、featured一覧、library、version更新、削除、screenshot、binding説明を扱える。
- `.gadget`ファイルで別Workshopへexport／importできる。
- 既存インスタンスへBlueprint更新を自動配信する機構は現時点でない。

### 共同利用と共有

- Gadgetは非公開が既定。
- `build` collaboratorはコード、AI chat、binding、UIを扱える。
- `use` collaboratorは完成UIの利用に限定される。
- share linkを作れる。
- collaboratorは自分のAI modelと自分の接続アカウントを使う。
- Gadgetのcode、storage、chat historyは共同利用されるため、顧客別分離が必要なら別Gadget／別bindingを検討する。
- 一部Gatekeeperは共有を拒否、または共同利用者自身の同一リソース権限を検証する。

### Gatekeeperセキュリティ

- 外部サービスAPIをcapabilityとして細い範囲で公開する。
- OAuth／tokenを利用者単位で管理する。
- 読み取りをobservationとして監査し、書き込みをapproval queueへ送る。
- 対応するGatekeeperは未承認操作をシミュレートし、Agentを同期承認待ちにしない。
- resource URL、アカウント、workspace、Gadgetごとに権限を分ける。
- 外部サービス追加時は、既存Gatekeeper → MCP → 独自Gatekeeperの順で検討する。

### AI

- OpenAI、Anthropic、Google、Cloudflare Workers AI、Ollamaのprovider設定を持つ。
- 直接APIキー、Cloudflare AI Gateway、Cloudflare credits／BYOKなどの経路を構成できる。
- AI model bindingをGadgetへ渡し、要約、分類、抽出、下書き、判断補助を組み込める。
- Agent spawner bindingで、Gadgetから限定bindingだけを持つ新しいAgent threadを起動できる。
- モデル名、文脈長、添付対応、料金は変動するため対象版とprovider公式情報を確認する。
- メール、Web、文書などの入力を信頼せず、プロンプトインジェクション対策を入れる。

### 定期・イベント実行

- Scheduler Gatekeeperで60秒以上の間隔実行、timezone付きの時刻実行、one-shot実行を登録できる。
- 登録したscheduleは利用者がConnectionsで有効化して初めて動く。
- 永続callbackには`ctx.restore()`と`[restore]`を使う。
- Cloudflare Email Routing Gatekeeperで専用メールアドレスへの受信hookをGadgetへ届けられる。
- 任意サービスのWebhook受信、Gmail Push、公開HTTP endpointは標準Gadgetの外側にWorker／対応Gatekeeperが必要になる場合がある。

### Context Library

- private collectionと組織内public collectionへ文書を保存できる。
- Web UI管理または有効化されたGit-backed collectionを使える。
- Agentはcollectionのlist、search、readを行える。
- Markdown、テキスト、JSON、YAML、CSV、コード、画像などの文脈資産を扱える。
- SKILL.mdを有効なskill documentとして認識できる。
- 公開collectionの管理はadmin、private collectionの管理はownerに限定される。

### 導入・運用

- ローカルではwrangler/workerd上で全体を試せる。
- Cloudflareアカウントへデプロイできる。
- Google、GitHub、Cloudflare verified emailを認証に使える構成がある。
- username/passwordを残す構成、認証Gatekeeperだけにする構成を選べる。
- 公開multi-user modeでは無料AI枠、Cloudflare接続、credits top-upを構成できる。
- Cloudflare外のworkerd本番運用は対象版で案内が未成熟な可能性がある。
- 早期版なので、本番化前にバックアップ、監視、更新方法、担当者を決める。

## 標準Gatekeeper一覧

### Cloudflare

- アカウントまたは特定Workerに絞ったWorkers Observabilityを読み取る。
- logs/events、invocations、aggregate metrics、traces、field keys／valuesを扱う。
- read-only。telemetry retentionは最大7日という前提を確認する。
- Cloudflare sign-inとAI Gateway billing接続にも使われる。

### Confluence Cloud

- site、space、page／blog post単位で接続する。
- space／page検索、page・blog作成、Markdown本文の読取／更新／追記を行う。
- child page、label、comment、attachment download/upload、trash／restoreを扱う。
- Atlassian Cloudのみ。Server／Data Centerは標準対象外。

### Email Routing

- Cloudflare Email Routing上の専用mailboxで新着メールを受ける。
- from/to/cc、subject、text、HTML、attachmentsを構造化してhookへ渡す。
- 既存Gmail mailboxの監視ではない。
- ローカルはSMTP受信ではなくテストendpointで模擬する。

### GitHub

- repository単位でissuesとpull requestsを扱う。
- list／search／details、issue／PR作成、title／body／labels／state更新、commentを扱う。
- PR diff、discussion、inline thread、review、reply、mergeを扱う。
- 対象版の標準型ではrepository code file APIが未提供の場合がある。

### Google

#### Gmail

- mailbox、label、search scopeでthreadをlist／searchできる。
- message metadata、text／HTML本文、thread historyを読める。
- send、reply、reply-all、forward、archive、trash、read／unreadを扱う。
- 対象版の標準`GmailMessage`型にattachment取得APIはない。添付転送は拡張判定にする。
- Gmail新着push hookは標準型にない。秒単位通知はGmail Push Notifications／Pub/Sub等の拡張を検討する。

#### Google Docs

- 選択した文書のmetadataとMarkdown本文を読む。
- 一意なMarkdown範囲のreplaceと末尾appendを行う。
- table、image、code blockなど一部Markdownはplain text化される。

#### Google Sheets

- spreadsheet／worksheet metadataを読む。
- bounded A1 rangeを単一または複数読み取る。
- 対象版ではread-only。セル書き込みを標準対応と主張しない。

#### Google Calendar

- 選択calendarのevent listとfree/busyを読む。
- event create／updateとattendee通知設定を扱う。
- connection設定に応じ、availability対象をbinding calendarだけに限定できる。

#### BigQuery

- project、dataset、table単位に絞る。
- dataset／table一覧、schema、dry run、parameterized read-only Standard SQL queryを扱う。
- DDL／DMLを拒否し、query cost上限を設ける。

### Home Assistant

- whole instance、area、label、device、entity単位で接続する。
- state、history、logbook、registry、services、templates、dashboardsを読む。
- light、cover、climate、lock、media、vacuum、scene、script、button、notification等を操作する。
- dashboard configを更新できる。
- 書き込みはapprovalとsimulationを使う。push event hookは対象版で未実装。
- Cloudflare-hosted時はHome Assistantが外部到達可能である必要がある。

### Linear

- workspace／teamのmetadata、team、project、cycle、member、workflow state、labelを読む。
- issue list／search／details／commentsを扱う。
- issue／sub-issue作成、title、description、state、assignee、priority、label、project、due date、parentを更新する。
- archive／unarchive、comment投稿、label作成を扱う。

### MCP

- 任意のStreamable HTTP MCP serverを接続し、toolをtyped session methodとして使う。
- server全体または選択toolだけへscopeを絞る。
- OAuth discovery／PKCEを扱う。
- readOnly annotation付きtoolはreadとして扱い、それ以外はapprovalを要求する。
- toolsだけを扱い、MCP prompts/resources/sampling/elicitationは対象外。
- simulation、revert、durable hookはない。
- MCP bindingを持つGadgetはowner-onlyなど共有制約を確認する。

### MCP Server Portal

- 管理者が設定した1つのMCP portalから、upstream serverを1つずつgrantする。
- server全体または選択toolへscopeを絞る。
- deploymentが信頼を明示しない限り、writeのauto-approvalを許可しない。
- 組織で承認済みMCP群を配る場合に使う。

### Notion

- workspace、page、database単位で接続する。
- search、metadata、properties、Markdown本文、child pages、commentsを読む。
- page／database row作成、append、title／properties／icon更新、archive／restore、commentを扱う。
- database schema、typed filter／sort queryを扱う。
- OAuth時に利用者がintegrationへ共有したpage／databaseだけが対象。

### Scheduler

- interval、timezone付きcalendar cadence、one-shot callbackを登録する。
- enabled schedule一覧を取得する。
- 最小intervalは60秒。
- 登録と有効化は別。利用者がConnectionsで有効化する。

### Slack

- workspace、conversation、thread単位で接続する。
- channels、DM／group DM、users、messages、threads、files metadata、reactions、searchを読む。
- 対象版の標準Gatekeeperはread-onlyで、投稿・編集・reaction追加を行わない。

### Spotify

- profile、search、track、saved tracks／albums、top tracks／artists、playlistsを扱う。
- player state、devices、queue、recently playedを読む。
- playback、seek、volume、shuffle、repeat、device transfer、queue追加を操作する。
- playlist tracks／details、follow、library、artist followを更新する。
- providerのpremium／API制約を実アカウントで確認する。

### Supabase

- organizationまたはproject単位で接続する。
- project health、database schema／tables、edge functions source、storage bucketsを読む。
- parameterized SQL queryを行う。
- mutating SQLはapproval後に実行するがsimulationはしない。
- migration、Auth user管理、Storage object本文などは公開型にあるか個別確認する。

### ZoomInfo

- whole account単位で接続する。
- lookup、company／contact／intent／scoop／news search、lookalike、recommendation、account summary、insights、credit usageを扱う。
- enrichmentはcredit消費操作としてapprovalを要求する。
- entitlementにより利用可能なfield／datasetが変わる。

## 現時点で標準扱いしない代表例

- Discord webhook／bot接続
- LINEメッセージ取得／送信
- Google Tasks
- Gmail attachment取得と秒単位新着hook
- Google Sheetsへの書き込み
- Slackへの投稿
- 任意REST APIへのGadgetからの直接fetch
- X／noteへの公式投稿（利用可能APIと規約を都度確認）
- 会計ソフト、銀行、請求書サービス全般

これらは「不可能」ではない。既存MCP、補助Worker、独自Gatekeeper、メール転送などを調査して**拡張**として設計する。

## 作成可能な業務ソリューション例

### タスク・案件

- 依頼受信箱、期限・優先度・担当・確認待ち管理
- 顧客／顧問先台帳、最終接点、次回アクション、休眠警告
- 会議アクション抽出、定期リマインド、承認待ち一覧
- GitHub／Linear issue dashboard、レビュー待ち、release checklist

### 文書・ナレッジ

- Google Docs／Notion／Confluenceの検索、要約、差分、更新案
- 社内手順、規程、顧客情報をContext Libraryで検索
- 議事録、提案書、報告書、FAQ、オンボーディングGadget
- HTML／PDF／PNG／JPEG／CSV出力を持つレポート

### コミュニケーション

- Gmail検索・要約・返信下書き・分類・archive
- 専用メールアドレスへの受信hookと案件化
- Slack横断検索と週次まとめ
- 外部通知、添付転送、Webhook連携は対応Gatekeeper／Workerと組み合わせる

### 経理・オペレーション

- 請求予定、計上月、支払条件、入金確認の管理画面
- 証憑受付、項目抽出、確認待ち、会計入力候補
- Excel／Sheets／DBから月次集計と差異チェック
- 金額確定、送金、仕訳登録はルールと人の承認を必須にする

### データ・営業

- BigQuery／Supabaseのread-only dashboardと定期レポート
- Notion／Confluence／CRMデータの案件ビュー
- ZoomInfo検索・enrichment承認・account brief
- KPI異常検知、定期メール、CSV export

### 開発・インフラ

- Cloudflare Workers logs／tracesの調査Gadget
- GitHub PR review dashboardとapproval付き操作
- Supabase schema explorer、health check、承認付きSQL
- MCP経由のJira、CRM、監視サービス連携

### 生活・設備

- Home Assistantの部屋／機器dashboard
- 時刻や状態に応じた操作案、承認付き実行
- Spotify検索、playlist管理、player remote

## 配布形態

- **Gadget共有**: 同じcode／storage／chatを共同利用する。
- **Blueprint**: 各利用者が自分のstorage／credentialで独立コピーを作る。一般配布の第一候補。
- **Cloudflare OS fork**: 標準Gatekeeper、認証、デザイン、会社共通知識を組織全体へ配る。
- **Gatekeeper／MCP**: 新しい外部サービス能力を複数Gadgetへ配る。
- **Agent Skill**: ヒアリング・設計・構築手順をCodex／Claudeなどへ配る。

利用者データやcredentialを配布物へ含めない。
