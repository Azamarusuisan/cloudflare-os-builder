# クリーン環境検証

## 目的

既存checkout、login、credential、global pnpmに依存せず、初心者がGit clone後に自然言語だけで到達できることを確認する。静的検証だけで「ゼロから構築可能」と判定しない。

## 毎回行う静的検証

エージェントがrepository rootで次を実行する。

```sh
node skills/cloudflare-os-builder/scripts/validate.mjs
```

利用可能なら追加で、対象versionのCodex Skill validatorと`claude plugin validate .`を実行する。validatorを導入するためだけにglobal packageを追加しない。

## clean-room matrix

release前に最低限次を実機または隔離VMで確認する。

| host | 必須case |
|---|---|
| Codex／macOS arm64 | clone→自動入口→local Workshop→Gadget |
| Codex／Windows x64 | path空白を含むclone→local Workshop→Gadget |
| Codex／Linux x64 | Nodeなしからdiagnosis→local Workshop |
| Claude Code／macOSまたはLinux | `CLAUDE.md`自動入口→resume→Gadget |
| Claude Code／Windows | Plugin認識、Secret非表示入力または安全な代替 |

対応をreleaseで主張するOS／agentは、その組合せを最低1回通す。未検証は「対応」と書かずexperimentalにする。

## scenario

### 1. 完全新規

- このSkill repositoryだけをcloneする。
- `workspace/`、Cloudflare login、Cloudflare OS、global pnpmがない状態から「Cloudflare OSをセットアップして」と依頼する。
- 利用者がcommandを入力せず、診断、公式repo clone、固定pnpm、local起動まで進むことを確認する。

### 2. 中断と再開

- ヒアリング途中でagentを終了する。
- 新sessionでrepositoryを開き「続けて」とだけ伝える。
- `PROJECT.md`を読み、回答済み質問を繰り返さず「次の1アクション」から再開する。

### 3. 接続なしGadget

- 3項目程度の業務台帳Gadgetを作る。
- create、edit、reload後の永続化、mobile幅、empty／error stateを確認する。

### 4. OAuth connector

- test accountとtest resourceでGoogleまたはGitHubを1つ接続する。
- Secretがchat／log／tracked fileへ出ず、最小resource readとapproval付きwriteを確認する。

### 5. Scheduler

- 数分後のone-shotを登録する。
- enable前に動かず、本人がConnectionsでenable後に1回動き、重複しないことを確認する。

### 6. 標準外service

- test MCP serverまたは補助Workerを1つ使う。
- Gadgetからdirect fetchせず、scope、approval、failure、reconnectを確認する。

### 7. Blueprint

- 完成GadgetをWorkshopから`.gadget`へexportする。
- 別user／別Workshopへimportし、credentialとstorageがコピーされず、接続設定後に動くことを確認する。

### 8. Evaluation deploy

- test Cloudflare accountへ公式経路でdeployする。
- identity、admin、AI、Scheduler、Gatekeeper、logsを確認し、継続costを記録する。

production custom-domain検証は公式starter内蔵operator Skillのchecklistを追加で満たす。

## 証跡

各caseで次だけを残す。Secret、token、本文、cookieは残さない。

- Skill commit、upstream commit、starter commit
- OS、arch、Codex／Claude version
- 実行したdiagnostic／validatorとexit status
- local／test URL
- 受入入力と期待／実結果
- screenshotまたは画面確認メモ
- 作成resource、cost、cleanup owner
- 未検証事項と失敗原因

## release gate

- static validatorが成功する。
- 対応表の必須caseが成功する。
- 初心者役がcommand、JSON、sourceを編集していない。
- 本人操作はlogin、2FA、OAuth、Secret、課金／管理者承認、最終deployだけである。
- 正常系だけでなく中断、credential失効、重複、代表的失敗から復旧できる。
