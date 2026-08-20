# Validation evidence

Recorded on 2026-08-20 and 2026-08-21. Secrets, tokens, credentials, cookies, real email bodies, webhook URLs, serial numbers, and hardware UUIDs are excluded.

## Public clean-room run

- Run: https://github.com/Azamarusuisan/cloudflare-os-builder/actions/runs/32404119106
- Builder commit: `563fde071fffcb6b71b54ddea9184e7f9d347c4c`
- Upstream commit: `dd2b015071fe21de49fe2a68b57ef966dde15877`

```json
{"status":"pass","platform":"linux","arch":"x64","http":200,"title":"Cloudflare OS"}
{"arch":"x64","platform":"win32","http":200,"status":"pass","title":"Cloudflare OS"}
```

Windows cleanup force-terminated the process tree after the HTTP check. This run does not prove normal Windows shutdown.

## macOS arm64 result

Test machine: Mac mini, Apple M4, 10 cores, 32 GB memory, marketed 512 GB storage. This is not an M4 24 GB test.

```text
validator=PASS
doctor_self_test=PASS
expected_remote=https://github.com/cloudflare/cloudflare-os.git
actual_remote=https://github.com/cloudflare/cloudflare-os.git
expected_commit=dd2b015071fe21de49fe2a68b57ef966dde15877
actual_commit=dd2b015071fe21de49fe2a68b57ef966dde15877
start=PASS
GET_/=200
title=Cloudflare OS
stop=PASS
blueprint_gadget=PASS
saved_and_reload=PASS
```

The sanitized 742-line local log has SHA-256 `45b7991af929acc7dfea1b20619fdc9da044a4a2b09e807529e36836616fcc2b`. The saved-and-reloaded UI observation JSON has SHA-256 `24e00de1c85305881218fbd0ac6bd8203819c3fbb14901b1041d04f83f335337`.

## Not yet passed

- Custom `server.js` / `client.js` Gadget and its mobile, empty, error, and duplicate-execution checks
- Claude Code clean-room entry
- M4 24 GB hardware
- Gmail OAuth, Discord Webhook, Scheduler, and Blueprint cross-environment import
- Official Cloudflare Deployment Starter evaluation deployment
- Formal release tag

Ollama `qwen2.5:7b` ran as an optional Cloudflare OS provider but failed custom Gadget code generation twice. It is not a supported default path.
