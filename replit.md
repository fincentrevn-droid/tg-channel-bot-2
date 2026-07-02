# Telegram Channel Bot

A standalone Telegram auto-posting bot dashboard. Clean second-channel template — fully independent, no connection to any other bot, channel, or database.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/dashboard run dev` — run the dashboard (assigned port)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- After adding new lib schemas, run `pnpm run typecheck:libs` before checking leaf packages
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Dashboard: React + Vite + Tailwind + shadcn/ui

## Where things live

- `lib/api-spec/openapi.yaml` — API contract (source of truth)
- `lib/db/src/schema/` — DB tables: posts, sources, settings, logs
- `artifacts/api-server/src/routes/` — Express route handlers (bot, posts, sources, settings, logs)
- `artifacts/api-server/src/lib/` — scheduler, settings-store, db-log helpers
- `artifacts/dashboard/src/pages/` — Dashboard, Posts, Sources, Settings, Logs pages
- `.env.example` — all required environment variables with placeholders

## Architecture decisions

- Settings stored in a key/value DB table (`settings`) with in-code defaults — no env-only config
- Scheduler runs as an in-process interval timer (5-min tick) — no separate worker process
- Bot publishes via Telegram Bot API HTTP calls (no telegram-bot-sdk dependency)
- `AUTO_PUBLISH=false` by default — operator must enable after verifying output quality
- Channel name shown in dashboard comes from `CHANNEL_NAME` env var (fallback: "My Channel")

## Product

A control center for managing a Telegram channel's automated content pipeline:
- Monitor bot status and today's posting progress
- Review and approve/reject/edit AI-generated posts before publishing
- Manage source Telegram channels (enable/disable, trigger manual checks)
- Configure posting schedule, quality threshold, night pause, AI writing prompt
- View activity log with timestamped system events

## User preferences

- This is a second independent channel bot — do NOT connect to any other bot, TONKOFF project, or shared database
- `REVIEW_CHAT_ID=312695586` and `OWNER_TELEGRAM_ID=312695586` stay the same across channels
- `AUTO_PUBLISH=false` must remain the default until the user explicitly enables it
- Do not publish to @tonkoff_crypto from this project

## Gotchas

- After adding new schema files to `lib/db/src/schema/`, always run `pnpm run typecheck:libs` before leaf typechecks (stale declarations cause TS2305)
- Mutation hooks with no body (startBot, stopBot, triggerFetch, triggerGenerate) take `void` — call `.mutate(undefined)` not `.mutate({})`
- `CHANNEL_NAME` env var controls the dashboard header title
- Push DB schema after any schema change: `pnpm --filter @workspace/db run push`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- `.env.example` has all required environment variable placeholders
- `README.md` has full setup instructions for deployment
