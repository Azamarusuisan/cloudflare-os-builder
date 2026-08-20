# Git配布・release

## 配布形

repository rootの構造を維持する。

```text
AGENTS.md                         Codexのclone直後入口
CLAUDE.md                         Claude Codeのclone直後入口
.claude-plugin/                   Claude Plugin／Marketplace metadata
skills/cloudflare-os-builder/     共通のcanonical Skill
```

Codex用とClaude用にSkill本文を複製しない。両方の入口が同じ`SKILL.md`を読む。

## 初心者の開始手順

配布ページに必要なのは次だけとする。

1. GitHub repositoryをCodexまたはClaude Codeでcloneして開く。
2. 「Cloudflare OSをゼロからセットアップして、業務アプリ作成のヒアリングを始めて」と送る。

Node、pnpm、Cloudflare OS、Cloudflare account、Webhook、OAuth appを事前条件として利用者へ要求しない。

## version

- release tagとGit commitをSkill versionの正本にする。
- 対応したCloudflare OS commit／release、starter commit、Codex／Claude、OS matrixをrelease noteへ記録する。
- upstreamをfloatingで自動更新しない。検証済み範囲と最新対応範囲を分けて書く。
- breaking changeではmajor、機能追加ではminor、文言／bugfixではpatchを上げる。

Plugin manifestへversionを入れる場合はrelease tagと一致させ、tag作成と同じ変更で更新する。作者名、repository URL、licenseを所有者確認なしに捏造しない。

## release前確認

1. `references/validation.md`のrelease gateを満たす。
2. `node skills/cloudflare-os-builder/scripts/validate.mjs`を実行する。
3. 対象環境にある公式Skill／Plugin validatorを実行する。
4. `git status`でcredential、`.env`、`.dev.vars`、`workspace/`、local state、実データ、screenshotが配布対象にないことを確認する。
5. `SKILL.md`から使われないreference、script、assetを削除する。
6. fresh cloneからCodexとClaude Codeの入口を確認する。
7. tag、release note、checksum／artifactがあれば一致を確認する。

Git commit、push、tag、GitHub release公開は利用者の明示依頼後に行う。

## 更新と互換性

- Skill更新時は`PROJECT.md`の既存利用者データを上書きしない。
- diagnosticのoutput fieldを削除する場合はbreaking changeにする。
- Cloudflare OSのpackage名、起動script、Gadget contract、Gatekeeper API、starter deploy entrypointが変わったらreferenceとclean-room caseを更新する。
- Claude Pluginが使えなくてもroot `CLAUDE.md`から動ける状態を保つ。
- Codex Skill installが使えなくてもroot `AGENTS.md`から動ける状態を保つ。

## 配布物に含めないもの

- `.cloudflare-os-builder/PROJECT.md`
- nested `workspace/` checkoutとbuild output
- `.env`、`.dev.vars`、Wrangler local state
- OAuth app credential、API key、Webhook URL、account cookie
- 実メール、顧客情報、provider response、production log
- Workshopからexportしていない偽`.gadget` archive
