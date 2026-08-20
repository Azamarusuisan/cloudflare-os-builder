# Cloudflare OS Builder

Cloudflare OSを触ったことがない人でも、CodexまたはClaude Codeへの自然言語だけで、環境構築、業務ヒアリング、社内アプリの試作・検証・本番準備まで進めるためのSkillです。

## 始め方

1. repositoryをcloneする。

```bash
git clone https://github.com/Azamarusuisan/cloudflare-os-builder.git
cd cloudflare-os-builder
```

2. repository rootをCodexまたはClaude Codeで開く。
3. 次の一文を送る。

> Cloudflare OSをゼロからセットアップして、業務アプリ作成のヒアリングを始めて

以降の環境診断、Node.jsの準備、公式Cloudflare OSのclone、依存関係導入、ローカル起動、実装、検証はエージェントが行います。Cloudflareアカウントはローカル試作には不要です。

利用者が行うのは、ヒアリングへの回答と、ログイン、2FA、OAuth同意、CAPTCHA、課金・管理者承認、Secret値の非表示入力など本人にしかできない操作だけです。デプロイ、外部送信、Git公開、削除の前には確認が入ります。

Secret、パスワード、OAuth token、Webhook URLはチャットへ貼らないでください。必要になった時点で、エージェントが安全な入力画面を1段階ずつ案内します。

公式Cloudflare OSは[`cloudflare-os.lock.json`](cloudflare-os.lock.json)に記録したcommitへ固定し、起動前にremote URLと実checkoutを照合します。既存checkoutが異なる場合は勝手に切り替えず停止します。

## 現在の検証状況

- macOS arm64: 公式Cloudflare OSのbuild、起動、停止、再起動、HTTP応答を確認済み
- Linux arm64隔離環境: 診断、公式repo clone、依存導入、build、local HTTP応答を確認済み
- Codex: 状態のない配布コピーからroot入口とSkillの自動読込を確認済み
- Claude Code、Windows、Linux x64、画面操作、本番デプロイ: release前検証が残っています

対応状況と既知の制約は[validation.md](skills/cloudflare-os-builder/references/validation.md)を参照してください。

## ライセンス

[MIT License](LICENSE)
