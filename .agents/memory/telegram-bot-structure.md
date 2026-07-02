---
name: Telegram bot project structure
description: Key decisions and layout for the independent Telegram auto-posting bot dashboard
---

## What this is

A standalone Telegram channel bot dashboard — a second independent copy, not connected to TONKOFF or any shared DB.

## Key decisions

- Settings stored in `settings` (key/value pg table) with defaults in `settings-store.ts` — not env-only
- Scheduler is an in-process interval (5 min tick), not a separate process
- Publishing via Telegram Bot API HTTP (no SDK)
- `AUTO_PUBLISH=false` is the hardcoded default — must not be changed without user consent
- `CHANNEL_NAME` env var drives dashboard title; falls back to "My Channel"

**Why:** User explicitly wants approval-gated publishing until they verify quality. Auto-publish must stay off by default.

## After schema changes

Always run `pnpm run typecheck:libs` before leaf `typecheck` — stale lib declarations cause TS2305 on new schema exports.

## Mutation hook signatures

Void-body mutations (startBot, stopBot, triggerFetch, triggerGenerate) need `.mutate(undefined)` not `.mutate({})`.
