# AGENTS.md — BYOIP Prefix Manager

Cloudflare Worker (Hono + chanfana + zod, D1, KV, Durable Objects, Queues, CF Access). See README.md for architecture and setup.

## Commands (run from the repository root; on Windows run them inside WSL)

```bash
npm run typecheck                 # tsc --noEmit (src only)
npm test                          # vitest run (test/*.test.ts — pure logic, no Workers runtime)
npm run db:init                   # apply schema.sql to local D1 (idempotent)
npm run dev                       # wrangler dev, ENVIRONMENT=development → Access bypassed as dev@localhost
npx wrangler deploy --dry-run --outdir /tmp/prefix-mgr-dist   # validate bundle + bindings
```

`wrangler.toml` is git-ignored; copy from `wrangler.toml.example`.

From Git Bash on Windows, run these as `wsl.exe -d Ubuntu-22.04 --cd <repo path in WSL> -- bash -lc "<cmd>"` with `MSYS_NO_PATHCONV=1`. New files created from Windows tools get CRLF line endings; convert them to LF.

## Conventions

- `src/ui.ts` returns the dashboard from a TS template literal. Client code inside it must not contain backticks or `${…}` (except deliberate server-side interpolation such as `${infoTip('…')}`); a single quote inside a client string is written `\\'`. Verify UI changes: typecheck, then render `renderDashboard()` and syntax-check each inline `<script>` with `new Function(src)`.
- Notification channels are scoped by `user_email` + `account_id`; routes are plain Hono in `src/index.ts`, handlers in `src/endpoints/notifications.ts`.
- Webhook channels (`src/notify.ts`): https only, redirects never followed, 10 s timeout (`postJson`, also used for PagerDuty and Resend). A missing `auth_header` means `authorization` (Bearer, `DEFAULT_AUTH_HEADER` in `src/types.ts`) so channels saved before auth modes keep working. Signing lives in `src/webhook-signing.ts` (pure, tested in `test/webhook-signing.test.ts`): `signature` sends `prefix-mgr-signature: t=…,id=…,v1=…,v2=…`, `standard` / `standard-ed25519` follow Standard Webhooks; every request carries `prefix-mgr-id` (`payload.delivery_id`, stored on the log row so it is stable across retries, and never part of the body). `prepareWebhookConfig` completes submitted configs server-side (masked tokens, generated secrets, rotation via `previous_token` / `previous_until`); never return `previous_token` or an Ed25519 private key (`maskChannelConfig`, `revealChannelSecret`).
- Webhook mTLS uses `[[mtls_certificates]]` bindings named `MTLS_*` declared in `wrangler.toml`, discovered at runtime by `mtlsBindings`; channels store only the binding name (`config.mtls`).
