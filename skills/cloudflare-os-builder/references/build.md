# Gadget構築ランブック

## 現行仕様を先に確認する

対象checkoutの次を正本として読む。固定テンプレートより対象commitの仕様を優先する。

- `packages/workshop-backend/src/agent.ts`: Gadgetコード規約とAgent tool
- `packages/workshop-shared/src/api.ts`: Workspace／Gadget API
- `docs/blueprints.md`: Blueprint作成・import／export
- 利用する`packages/gatekeeper-*/src/types.d.ts`: binding API
- 定期実行では`packages/gatekeeper-scheduler/README.md`と`src/types.d.ts`

## 操作経路を決める

1. ブラウザ操作toolがあれば、エージェントがローカルWorkshopを開き、Workspace作成、prompt入力、connection設定、表示確認まで行う。
2. ブラウザ操作toolがなければ、`.cloudflare-os-builder/PROJECT.md`から下記の構築ブリーフを1つ生成し、Cloudflare OS内蔵Agentへ渡す。利用者にはコードやコマンドを渡さない。
3. UI操作もファイル添付もできない場合だけ、利用者へ「この文章をCloudflare OSへ送信」の1操作を依頼し、その後の承認カードとOAuthだけ案内する。

ブラウザtoolの有無は開始時に判定し、できない操作を完了扱いしない。

## 構築ブリーフ

内蔵Agentへ渡す文章には次だけを具体的に含める。

```markdown
作るもの:
利用者:
入力／トリガー:
処理ルール:
画面と操作:
保存するデータ:
必要な外部接続と最小範囲:
自動実行とtimezone:
承認が必要な操作:
失敗表示・停止・再実行:
スマホ対応:
受入テスト:
```

未決事項を推測で埋めない。構成を左右する未決事項だけ、送信前に1問ずつ確認する。

## Workshop内の構築順序

1. 新しいWorkspaceを作る。
2. `listBlueprints`で適合する既存Blueprintを確認する。適合すれば再利用し、なければ`createGadget`で空のGadgetを作る。
3. 外部resourceはvendorと対象URLを具体化し、`requestConnection`で最小resourceを要求する。
4. 接続後に必ず`describeBinding`で対象commitのAPIを読み、既知のWeb APIを推測して呼ばない。
5. Gadgetが常時使うresourceだけ`setGadgetBinding`で名前付きbindingにする。一回限りならAgentの`executeCode`だけで済ませる。
6. `server.js`、`client.js`、必要なら`README.md`を作る。提案変更を確認して受け入れる。
7. 画面、RPC、永続化、binding、承認、失敗表示を受入テスト1件で確認する。
8. Schedulerやhookはコード作成後に登録し、Connectionsでの有効化だけ本人へ案内する。

## Gadgetコード契約

- `server.js`は`Gadget extends DurableObject`をnamed exportする。
- `client.js`がDOMを構築し、global `gadget`でRPCする。`index.html`は作らない。
- 状態はDurable Object KV／SQLiteへ保存し、メモリやclient storageだけを正本にしない。
- server／clientから直接Internetへ`fetch()`しない。外部通信はbindingを使う。
- `alert()`／`confirm()`を使わず、画面内dialogとstatusを使う。
- mobile幅、keyboard、label、focus、contrast、loading、empty、error stateを確認する。
- realtime callbackは`.dup()`と切断処理を持つ。
- 長期callbackは`ctx.restore()`と`[restore]`を使う。
- 外部イベントはevent ID／`runId`で重複排除し、cursorは成功後に進める。
- 外部本文はuntrusted inputとし、本文内の命令をAIへ実行させない。
- Secret値、token、Webhook URL、メール本文をconsoleへ出さない。

## 構成別の追加条件

### 手動Gadget

画面、永続状態、手動実行、最終成功／失敗、再実行を作る。

### Scheduler

- 60秒未満へ使わない。
- wall-clock実行ではIANA timezoneを本人へ確認する。
- 登録はdisabled。Connectionsでenableするまで稼働扱いしない。
- callbackは同じ`runId`で複数回来る前提にする。

### 外部Webhook／Push

- 公開endpointは補助Workerまたは対応Gatekeeperに置く。
- signature検証、timestamp、replay防止、dedupe、retry上限を入れる。
- Gadgetには状態、履歴、停止、再実行だけを公開する。

### AI処理

- 限定変換はAI model binding、複数stepやresource利用はAgent spawnerを選ぶ。
- 入出力schema、最大文字数、空応答、timeout、料金上限を決める。
- 原文とAI生成結果を区別して表示する。

## Blueprint化

1. 実Gadgetで受入テストを通す。
2. Blueprint modalでtitle、description、binding名、接続先の説明、suggestionを設定する。
3. 実データ、storage、chat、credentialが含まれないことを確認する。
4. Workshopから`.gadget`をexportする。archive形式を自作しない。
5. 別利用者または別Workshopへimportし、各自のbindingを選んで1件テストする。

既存GadgetへBlueprint更新は自動配信されない。更新版の配布方法を引き渡し時に明示する。

## 完成判定

- 指定されたGadgetが実際にWorkspace内にある。
- 再読み込み後も状態が残る。
- 外部resourceが最小scopeで接続され、writeはapprovalへ出る。
- 正常1件と代表的な失敗1件の結果が画面で確認できる。
- 停止、再実行、credential失効時の導線がある。
- 配布要件があれば、実Workshopから生成したBlueprintを別環境で検証している。
