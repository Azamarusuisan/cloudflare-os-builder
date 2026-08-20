# 接続・認証ランブック

## 原則

- 対象checkoutの`packages/gatekeeper-<vendor>/README.md`、`wrangler.jsonc`、`src/types.d.ts`、configuratorを正本にする。
- 先に必要なresource粒度とread／writeを決め、whole account接続を既定にしない。
- エージェントがprovider画面を開き、名称、redirect URI、非機密設定を入力する。本人へ渡すのはlogin、2FA、consent、管理者承認、Secret値入力だけ。
- Secretをチャット、`PROJECT.md`、source、ログへ書かない。ローカルはgitignore済み`.dev.vars`／package固有`.env`、本番はWorker Secretへ入れる。
- redirect URIは文字列完全一致で登録する。localhostと127.0.0.1、httpとhttps、末尾slashを混同しない。
- 接続後はread-onlyの最小smoke testを先に行い、write testはprivate test resourceとapproval付きで行う。

## 共通手順

1. `.cloudflare-os-builder/PROJECT.md`へ用途、resource、必要権限、data分類、管理者を記録する。
2. 現行GatekeeperのREADMEと公開型を読み、標準で足りるか判定する。
3. OAuth app／token／MCP endpointなど必要物を特定し、redirect URIとscope一覧を確定する。
4. provider consoleを可能なところまでエージェントが設定する。
5. Secret入力だけ本人へ引き継ぎ、値を表示せず保存する。対話terminalが使える場合、エージェントが`node skills/cloudflare-os-builder/scripts/set-local-secret.mjs KEY --project <checkout>`を起動し、本人は値だけを非表示入力する。package固有設定は`--file packages/<name>/.env`を付ける。
6. Workshopを再起動し、Connectionsからaccountを接続する。OAuth consentは本人が行う。
7. whole accountではなく、mailbox、repo、page、calendar、channel等の最小resourceをbindingする。
8. `describeBinding`でAPIを確認し、metadata取得など無害なreadを1件行う。
9. 必要ならtest resourceへのwriteを1件作り、approval、適用、監査logを確認する。
10. revoke／disconnect後にアクセスできないこと、再接続手順を記録する。

## 標準connector索引

| vendor | 準備・Secret | local redirect／入力 | 本人操作 | 最初の確認 |
|---|---|---|---|---|
| Cloudflare | OAuth client、`CLOUDFLARE_OAUTH_CLIENT_ID/SECRET` | `/gatekeeper/cloudflare/oauth` | OAuth consent | 選択account／Workerのtelemetry read |
| GitHub | OAuth App、`GITHUB_CLIENT_ID/SECRET` | `/gatekeeper/github/oauth` | OAuth consent、org承認 | private test repoのissue list |
| Google | Cloud project、API有効化、OAuth client、`GOOGLE_CLIENT_ID/SECRET` | `/gatekeeper/google/oauth` | consent、test-user／管理者承認 | 選択したGmail／Doc／Sheet／Calendar／BigQueryのread |
| Confluence | Atlassian OAuth app、granular＋classic scope、`CONFLUENCE_CLIENT_ID/SECRET` | `/gatekeeper/confluence/oauth` | consent、site選択 | test page read |
| Notion | public integration、`NOTION_CLIENT_ID/SECRET` | `/gatekeeper/notion/oauth` | consentとpage picker | 選択page metadata read |
| Slack | Slack app、user-token scopes、token rotation、`SLACK_CLIENT_ID/SECRET` | `/gatekeeper/slack/oauth` | workspace consent／admin approval | 選択conversationのmessage read。標準は投稿不可 |
| Linear | Linear OAuth app、Workerの`CLIENT_ID/SECRET` | `/gatekeeper/linear/oauth` | workspace consent | test teamのissue list |
| Spotify | Spotify app、package固有`CLIENT_ID/SECRET/BASE_URL` | `127.0.0.1`を使う。Spotifyは新規localhost redirectを拒否 | consent、development user追加 | profile／playback state read |
| Supabase | OAuth app、`SUPABASE_CLIENT_ID/SECRET` | `/gatekeeper/supabase/oauth` | org consent | project health／schema read |
| ZoomInfo | OAuth appとentitlement、`ZOOMINFO_CLIENT_ID/SECRET` | `/gatekeeper/zoominfo/oauth` | consent | account info／credit usage read |
| Home Assistant | instance URLとlong-lived access token | 接続formへ入力。Cloudflare本番から到達可能なURLが必要 | token作成・入力 | `/api/`検証後、1 entity state read |
| MCP | Streamable HTTP endpoint。通常は事前Secret不要 | HTTPS。local private endpointだけ`MCP_ALLOW_INSECURE=true` | server OAuth consent | tool list後、readOnly tool 1件 |
| MCP Portal | `MCP_PORTAL_URL/NAME/AUTH`、必要時token | deployment設定。URL変更は既存接続を再認証 | portal consent | granted serverのtool list |
| Email Routing | Cloudflare domain、Email Routing、route | 専用mailbox。localはtest endpoint | domain／route設定 | test email 1件のhook受信 |
| Scheduler | 追加credential不要 | ambient connection | 登録後にConnectionsでenable | future one-shot 1件 |
| Context | private/public collection、必要ならGit-backed設定 | Workshop管理UI | adminはpublic、ownerはprivate | test documentのsearch／read |

この表にないenv名やscopeは推測せず対象packageを読む。標準connectorがないサービスは、公式MCP → 補助Worker → 独自Gatekeeperの順で検討する。

## Google固有チェック

- 実際に使うAPIだけ有効化する。Gmail、Docs、Sheets、Calendar、BigQueryを一括で要求しない。
- OAuth testing modeでは利用者をtest userへ追加する。
- Gmailは対象版で新着pushとattachment取得が標準型にあるか再確認する。
- Sheetsは対象版でwrite APIがあるか再確認する。
- 個人Gmail全件を外部へ転送する場合、認証・金融・健康・password resetを含む可能性を明示し、送信先をprivateにする。

## MCP固有チェック

- endpointとOAuth metadataはHTTPSを既定にし、loopback／private／metadata hostを本番で許可しない。
- tool annotationはserver側の主張である。`readOnly`以外をwriteとしてapprovalへ出す。
- server全体ではなく必要toolだけをgrantする。
- prompts、resources、sampling等を標準対応と仮定しない。
- token方式のPortal tokenはSecretとして保存し、URLへ埋め込まない。

## 接続完了条件

- account名とresource粒度が画面で確認できる。
- read smoke testが期待した1 resourceだけを返す。
- writeがある場合はapproval queue、適用結果、監査logを確認している。
- collaboratorがいる場合は各自のaccount権限または共有拒否を確認している。
- revoke、失効、scope不足の代表エラーと再接続方法を`PROJECT.md`へ記録している。
