# 本番公開・運用ランブック

## 本番経路を選ぶ

### Hosted deploy

branding、標準機能、`workers.dev`で足りる評価導入は`https://os.cloudflare.app/deploy`を第一候補にする。ブラウザをエージェントが操作し、Cloudflare login、account選択、権限承認、最終deployだけ本人へ渡す。

### Deployment Starter

custom domain、Cloudflare Access、会社固有Gatekeeper、固定upstream版、独自の監視・更新・rollbackが必要なら公式`https://github.com/cloudflare/cloudflare-os-starter`を使う。

明示的な本番構築依頼を受けたら、エージェントが`workspace/cloudflare-os-starter`へcloneする。clone後は必ずstarter内の次を読み、この資料より現行checkoutを優先する。

1. `README.md`
2. `deployment.jsonc`
3. `scripts/deploy.mjs`または現行deploy entrypoint
4. `package.json`
5. `.gitmodules`
6. `.agents/skills/cloudflare-os-operator/SKILL.md`全文
7. 用途に関係するoperator referenceとupstream source

starterが内蔵する`cloudflare-os-operator` Skillへ本番作業を引き継ぐ。単独のCloudflare OS checkoutへstarter用手順を直接適用しない。

## 本番前ヒアリング

一括で決めず、構成を変える項目だけ自然言語で確認する。

- 評価／本番／既存環境の更新のどれか
- Cloudflare accountと管理責任者
- custom domainまたはworkers.dev
- sign-in方式、許可利用者、admin email
- Access applicationの有無
- 新規作成するWorker名と既存資源の再利用有無
- KV／R2／Durable Objectのdata ownershipと保持方針
- AI provider、予算、Gateway、logging／retention
- 有効化するGatekeeperとwrite権限
- Contextの共有境界
- 監視先、障害連絡先、保守時間
- deploy前のrollback基準

account ID、hostname、audience、admin、resource ID、Worker名を推測しない。

## エージェントが行う作業

1. starterとsubmoduleのcommit、既存設定、Cloudflare上の同名resourceをread-onlyで棚卸しする。
2. 対象checkoutが宣言するNode／pnpm／Wranglerを使い、依存関係を導入する。
3. Cloudflare loginを起動し、browser login／2FAだけ本人へ引き継ぐ。
4. Access application作成を可能な範囲でbrowser操作し、policyとaudienceを本人に確認する。
5. `deployment.jsonc`等のactive placeholderだけを埋め、Secretは入れない。
6. current deploy scriptのcheck modeを1回実行し、失敗時は根本原因1つだけを直して再確認する。
7. deployで作成／更新されるWorker、route、DNS、KV、R2、Gatekeeper、AI、adminを一覧化する。
8. 本番反映の直前に対象とrollback限界を示し、明示承認を得る。
9. current deploy entrypointを1回実行し、deployment／version IDを記録する。
10. 下記の受入確認を行い、`PROJECT.md`へSecretを除く証跡を残す。

ユーザーへシェル操作やJSON編集を依頼しない。

## 本人操作として止める箇所

- Cloudflare account作成、login、2FA、CAPTCHA
- plan／課金／product利用規約の承認
- custom domainとAccess policyの所有者判断
- production Secretの対話入力
- admin／allowed usersの最終承認
- deploy対象一覧を見た後の最終反映承認

production Secretはrepository、`.env`、command argument、chatへ置かない。starterの現行operatorが指定するproject-pinned Wranglerの対話`secret put`を使い、値ではなくSecret名の存在だけ確認する。

## 本番受入確認

- public routeは意図したrouterだけで、private Workerへ直接routeがない。
- 想定したidentityでsign-inでき、非許可identityは入れない。
- `/admin`を指定adminだけが開ける。
- site name、logo、accent、announcement、agent instructionsが正しい。
- AI modelを1回呼び、provider、cost path、error表示を確認する。
- Context、Scheduler、各Gatekeeperのenabled／optional／disabledが設計どおりである。
- test userが最小resourceを接続し、read 1件と必要なapproval付きwrite 1件を確認する。
- Schedulerを数分後のone-shotでend-to-end確認する。
- Blueprintからtest Gadgetを1つ作り、再読み込み後も状態が残る。
- router、Workshop、Context、Scheduler、各custom Gatekeeper、Error Reporterのlogを確認する。
- Secret、本文、tokenがlogへ出ていない。

## 監視と日常運用

- structured log、trace、Error Reporterを現行starterのobservability guideに従って設定する。
- error rate、authentication failure、Gatekeeper OAuth失効、Scheduler dead、AI cost、queue／rate limitを監視対象にする。
- Gadget内に最終成功、最終失敗、処理件数、停止、手動再実行を出す。
- admin、Cloudflare account、OAuth app、domain、billing、incident連絡先のownerを記録する。
- 外部本文やcredentialをsupport logへ複製しない。

## 更新

1. 現在のstarter commit、upstream submodule commit、deployment IDを記録する。
2. upstream release notes、base config、Gatekeeper contract、migration、catalog差分を確認する。
3. pinned commitだけを意図した版へ更新する。
4. starterの現行operatorが要求するinstall、lint、checkを実行する。
5. evaluation環境でsign-in、storage、AI、Context、Scheduler、Gatekeeper、Error Reporterを再確認する。
6. production変更一覧とrollback限界を承認後に反映する。

自動updateは行わない。Blueprint更新は既存Gadgetへ自動反映されないため、別途配布する。

## 障害と復旧

- 最初に外部送信・schedule・write actionを安全に止め、証跡を保存する。
- provider outage、credential失効、code、config、dataのどこかを切り分ける。
- retryで重複や課金が起きる操作はidempotencyを確認するまで再実行しない。
- Worker version rollbackはdata rollbackではない。binding／migration互換性を確認する。
- current dashboard deployment historyまたはproject-pinned Wranglerのrollbackを、明示承認後に使う。
- Worker、route、Access app、KV、R2、Secret、user dataを「cleanup」として自動削除しない。
- Cloudflare OSの完全data backup／restore経路を確認できない場合は、その制約を本番前に明示し、重要業務の正本を外部systemに残す。

## 本番完了条件

- starterのcheckが成功し、実行したcommandとcommitが記録されている。
- 本番受入確認がtest userで通っている。
- monitoring、停止、再実行、credential更新、rollbackの担当者と手順がある。
- 作成したCloudflare resourceと継続costが一覧化されている。
- 未検証項目とdata復旧上の制約を隠していない。
