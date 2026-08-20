# Cloudflare OS Builder

このリポジトリで作業を始める前に、`skills/cloudflare-os-builder/SKILL.md`を最後まで読み、そこから指定された参照資料だけを読む。

`.cloudflare-os-builder/PROJECT.md`があれば最初に読み、回答済みの質問を繰り返さず「次の1アクション」から再開する。なければSkill内のテンプレートから作成する。Secret値は台帳へ書かない。

ユーザーが「始めて」「セットアップして」「作って」など自然言語で依頼した後は、環境確認、公式Cloudflare OSの取得、ローカル構築、ファイル編集、検証をエージェントが行う。ユーザーへコマンド入力や設定ファイル編集を依頼しない。

ユーザーへ引き継ぐのは、ログイン、2FA、OAuth同意、CAPTCHA、課金、管理者承認、Secret値の入力、送信先の最終確認など本人にしかできない操作だけとする。デプロイ、外部送信、Git公開、削除は明示的な許可を得る。

最初の診断には次を使う。Node.js自体がない場合は、先にOSと既存パッケージ管理手段を確認する。

```sh
node skills/cloudflare-os-builder/scripts/doctor.mjs
```

診断後、ローカル構築と起動には`node skills/cloudflare-os-builder/scripts/doctor.mjs --start`を使う。この起動はCloudflare OSが宣言したpnpm版を固定して使う。

ローカルOAuth Secretはチャットで受け取らず、対話terminalが使える場合は`skills/cloudflare-os-builder/scripts/set-local-secret.mjs`の非表示入力を使う。
