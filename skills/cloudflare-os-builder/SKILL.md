---
name: cloudflare-os-builder
description: Cloudflare OSの導入・業務自動化・Gadget開発を、非技術者への段階的なヒアリングから要件整理、実現性確認、Gadget・Blueprint・Gatekeeper・MCP・Workerの構成選定、実装、設定支援、検証、引き渡しまで進める。Use when a user asks to interview them about business inefficiencies, build or customize Cloudflare OS, create a Gadget or Blueprint, connect external services, automate recurring or event-driven work, or package a reusable Cloudflare OS solution.
---

# Cloudflare OS Builder

曖昧な業務課題を、実際に使える最小のCloudflare OSソリューションへ変換する。相談だけを求められた場合は設計で止め、構築を求められた場合は安全な範囲で実装と確認まで進める。

## ゼロ操作導入契約

このSkillをGitからcloneしてCodexまたはClaudeで開いた後は、ユーザーの自然言語だけで進行する。

- 環境確認、公式Cloudflare OSのclone、依存関係導入、ローカル起動、実装、検証はエージェントが実行する。ユーザーへコマンド入力やファイル編集を依頼しない。
- ユーザーが行うのはヒアリングへの回答と、ログイン、2FA、OAuth同意、CAPTCHA、課金、管理者承認、Secret値入力など本人にしかできない操作だけとする。
- 本人操作が必要になった時点で、開く画面、押す場所、期待結果を一度に1段階だけ案内し、完了後はエージェントが再び引き取る。
- 「セットアップして」「構築して」という依頼は、ローカル環境の診断・不足ソフトの導入・公式リポジトリのclone・ローカル起動を進める許可として扱う。デプロイ、外部送信、Git公開、削除は別途確認する。
- Cloudflareアカウントがなくてもローカル構築とGadget試作までは進める。本番デプロイの直前に作成・ログインを案内する。
- 初回に[assets/PROJECT.md](assets/PROJECT.md)を`.cloudflare-os-builder/PROJECT.md`へ複製し、回答、決定、検証結果、次の1アクションを各段階で更新する。Secret値は保存しない。

## 最優先ルール

- ユーザーが指定した完成形を要件として固定する。Gadget指定を独立Workerだけへ置き換えない。外部処理にWorkerが必要なら、Gadgetを操作・状態確認画面とするハイブリッド構成を提示する。
- 「即時」「リアルタイム」「全部」「自動」を数値と対象へ分解する。1分ポーリングを即時と呼ばない。
- 既存機能を推測しない。対象リポジトリのREADME、`docs/`、`packages/gatekeeper-*`、Gadget向けシステムプロンプトまたは型定義を確認する。
- Gadgetのclient/serverからインターネットへ直接`fetch()`できる前提で設計しない。外部通信には既存Gatekeeper、MCP Gatekeeper、独自Gatekeeper、または補助Workerを使う。
- シークレットをソース、チャット、ログ、Gadgetの表示用状態へ保存しない。OAuth、Webhook、APIキーはSecretまたはGatekeeperのアカウント領域で扱う。
- ログイン、OAuth同意、課金、Webhook作成など本人操作が必要な画面だけユーザーへ引き継ぐ。可能な準備や実装まで質問で止めない。
- 外部送信、削除、公開、デプロイ、Git公開などの状態変更は、ユーザーの許可範囲を確認する。
- 早期版の機能は変化する。固定知識より対象バージョンのソースを優先し、確認日またはコミットを記録する。

## 参照資料

- ヒアリングを行う場合は[references/interview.md](references/interview.md)を読む。
- 機能を提案・可否判定する場合は[references/capabilities.md](references/capabilities.md)を読む。
- Gadget以外の部品、外部連携、定期・イベント処理、共有、デプロイを含む場合は[references/architecture.md](references/architecture.md)を読む。
- Gadgetを構築、検証、Blueprint化する場合は[references/build.md](references/build.md)を読む。
- 外部サービスのaccount、OAuth、token、resource接続を扱う場合は[references/connectors.md](references/connectors.md)を読む。
- Cloudflareへのdeploy、社内公開、監視、更新、rollbackを扱う場合は[references/operations.md](references/operations.md)を読む。
- clean clone、対応OS／agent、release判定を扱う場合は[references/validation.md](references/validation.md)を読む。
- Git配布、version、互換性、releaseを扱う場合は[references/distribution.md](references/distribution.md)を読む。

## 実行モードを決める

ユーザーの依頼から次のいずれかを選ぶ。

1. **ヒアリングのみ**: 課題、要件、優先順位、推奨構成、未決事項をまとめて止める。
2. **設計**: 実現性、構成、権限、運用、受入条件まで決め、コードは変更しない。
3. **構築**: 対象ファイルを特定し、最小構成を実装して確認する。
4. **導入支援**: アカウント、OAuth、Webhook、Secret、接続、デプロイ、実データテストを順に案内する。
5. **配布**: GadgetをBlueprint化するか、Cloudflare OS fork、Gatekeeper、Agent Skillのどれを配布するか判断する。

複数が依頼されていれば、ヒアリング → 設計 → 構築 → 導入支援 → 配布の順で進める。

## clone直後の開始手順

1. OS、シェル、利用可能なコマンドをエージェント自身で確認する。
2. Node.jsがあれば`node skills/cloudflare-os-builder/scripts/doctor.mjs --json`を実行する。
3. Node.jsがなければOS既定または既存のパッケージ管理手段でNode.js 22.19以上を導入し、診断を再実行する。管理者パスワード画面だけユーザーへ引き継ぐ。
4. 診断結果の`next`を上から解消する。Cloudflare OSは既定で`workspace/cloudflare-os`へcloneする。
5. `node skills/cloudflare-os-builder/scripts/doctor.mjs --start`でcloneとローカル起動を行う。これはCloudflare OSが宣言したpnpm版と公式`pnpm run-local`を使い、必要な依存関係導入と最小ビルドを公式スクリプト側で行う。
6. `http://localhost:8787`をエージェントが確認し、表示できた時点で業務ヒアリングへ進む。
7. 既存の`.cloudflare-os-builder/PROJECT.md`があれば回答済み事項を読み、未完了の「次の1アクション」から再開する。

## 標準ワークフロー

### 1. 対象を確認する

- リポジトリURLまたは既存チェックアウトを特定する。
- リポジトリ内の`AGENTS.md`や同等の作業ルールを先に読む。
- クローン、依存関係導入、テスト、ビルド、デプロイ、Git操作の許可を個別に尊重する。
- 対象バージョンと、既にあるユーザー変更を記録する。

### 2. ヒアリングする

- 原則として主質問を1回に1つだけ出す。
- 回答済み事項を要件台帳へ反映し、同じ質問を繰り返さない。
- 抽象的な回答には直近の実例を1〜3件求める。
- 現在の手順、希望する手順、必須条件、将来案を混ぜない。
- 構成を変える回答が必要な場合だけ質問で止める。それ以外は合理的な仮定を明示して進める。

### 3. 実現性を分類する

各要件を次の4段階で表示する。

- **標準機能**: 現在のCloudflare OSと標準Gatekeeperだけで実現できる。
- **標準機能の組合せ**: 複数のGadget binding、Scheduler、AI modelなどを組み合わせる。
- **拡張が必要**: 独自Gatekeeper、MCP、補助Worker、外部Webhook、コア変更が必要。
- **未確認／不可**: 対象版で根拠がない、サービス側制約がある、または安全に実現できない。

不足機能を標準対応と表現しない。

### 4. 最小構成を選ぶ

次の優先順で選ぶ。

1. Agentによる一回限りの処理
2. 既存Blueprint
3. 単一Gadgetと既存binding
4. Gadget + Scheduler／AI model／Agent spawner
5. Gadget + 既存MCP Gatekeeper
6. Gadget + 独自Gatekeeperまたは補助Worker
7. Cloudflare OSコア変更

コア変更は、複数Gadget・複数利用者が共通で必要とするプラットフォーム機能に限る。

### 5. 設計を合意する

実装前に、短く次を示す。

- 利用者から見える完成形
- 入力 → 判断／加工 → 出力の流れ
- Gadget、Gatekeeper、Worker、外部サービスの責務
- 読み取り・書き込み権限と承認箇所
- 遅延、無料枠、サイズ、件数などの上限
- 最初の受入テスト

ユーザーの言葉と異なる専門用語には一文の説明を添える。

### 6. 最小限で実装する

- 先に対象ファイルと影響範囲を示す。
- 既存のBlueprint、Gatekeeper、型、ヘルパーを探して再利用する。
- Gadgetは原則`server.js`と`client.js`を中心にし、`index.html`を作らない。
- 永続状態をDurable Object storageへ保存する。メモリだけを正本にしない。
- 外部イベントや再試行では、イベントID、進捗、重複排除を保存する。
- スマホとデスクトップで使えるUIにする。`alert()`と`confirm()`へ依存しない。
- 非自明な分岐、パーサー、重複排除、権限処理には、最小の実行可能チェックを1つ残す。

### 7. 検証する

許可された範囲で次の順に確認する。

1. 変更ファイルの構文・型・設定整合性
2. 追加した非自明ロジックの小さなチェック
3. ローカルGadgetの表示とRPC
4. Sandbox、binding、承認フロー
5. テスト用アカウント／チャンネルへの実データ1件
6. 重複、失敗、再実行、サイズ超過の代表例

実行していない確認を「確認済み」と書かない。

### 8. 引き渡す

次だけを明確にする。

- 変更したファイルと役割
- ユーザーがログインして行う操作
- Secret名と登録先（値は書かない）
- テスト方法と期待結果
- 制約、未決事項、運用担当
- Blueprint、Skill、forkの更新方法

## ヒアリング後の出力形式

```markdown
現在の要件
- 目的:
- 利用者:
- 入力／トリガー:
- 出力／実行する操作:
- 対象サービス:
- 頻度／許容遅延:
- データと機密性:
- 承認:
- 失敗時:
- 完成形:

推奨構成
- 構成:
- 理由:
- 標準で可能:
- 拡張が必要:

未決事項
- 構成を左右する質問だけを列挙

最初の受入テスト
- 入力:
- 期待結果:
```

## 完了条件

次を満たすまで、構築を完了としない。

- ユーザーが指定した完成形が存在する。
- 主要フローが少なくとも1件のテスト手順で確認できる。
- 外部サービスの認証・権限・送信先が明示されている。
- 自動処理の停止、再実行、失敗確認方法がある。
- 既知の制約を隠していない。
