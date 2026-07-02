---
name: Telegram bot project
description: Key decisions for the independent Telegram auto-posting bot dashboard
---

## What this is

A standalone Telegram channel bot dashboard. Second independent copy — not connected to TONKOFF or any shared DB.

## Key decisions

- Settings stored in `settings` (key/value pg table) with defaults in `settings-store.ts` — not env-only
- Scheduler is an in-process 5-min interval, not a separate process
- Publishing via Telegram Bot API HTTP (no SDK)
- `AUTO_PUBLISH=false` is the hardcoded default — must not be changed without user consent
- `CHANNEL_NAME` env var drives dashboard title

**Why:** User explicitly wants approval-gated publishing until they verify quality.

## After schema changes

Always run `pnpm run typecheck:libs` before leaf `typecheck` — stale lib declarations cause TS2305 on new schema exports.

## Void mutation hooks

startBot, stopBot, triggerFetch, triggerGenerate take no body — call `.mutate(undefined)` not `.mutate({})`.
