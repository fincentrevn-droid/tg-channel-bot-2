# Telegram Channel Bot

A standalone Telegram auto-posting bot with a web dashboard. This is an independent template — not connected to any other bot, channel, or database.

## Features

- **Source-only generation** — posts are created only from real Telegram source channels (no invented content)
- **48h freshness filter** — source posts older than 48 hours are ignored
- **Quality threshold** — only posts scoring ≥ 85 are eligible for auto-publish
- **Approval workflow** — all posts wait in a queue for manual review before publishing
- **Auto-publish schedule** — configurable posting window with night pause
- **Media support** — forwards photos from source posts (text fallback if media fails)
- **Web dashboard** — review queue, source management, schedule settings, activity log
- **Railway-ready** — single-service deployment, no Replit dependency

---

## Architecture

```
Telegram source channels
        │ (reader account via TELEGRAM_STRING_SESSION)
        ▼
   Fetch & filter (max 48h old)
        │
        ▼
   AI rewrite (OpenAI)
        │
        ▼
   Quality check (score ≥ 85)
        │
        ▼
   Approval queue (dashboard)
        │  (or auto-publish if AUTO_PUBLISH=true)
        ▼
   Publish to channel (bot account via TELEGRAM_BOT_TOKEN)
```

### Two separate Telegram accounts are required

| Account | Purpose | Credential |
|---|---|---|
| Bot account | Publishes posts to channel, sends review notifications | `TELEGRAM_BOT_TOKEN` |
| Reader account | Reads source channels silently | `TELEGRAM_API_ID` + `TELEGRAM_API_HASH` + `TELEGRAM_STRING_SESSION` |

The bot account is created via @BotFather. The reader account is your personal Telegram account (or a dedicated reader account).

---

## Local Setup

### 1. Clone the repo

```bash
git clone https://github.com/YOUR_ORG/YOUR_REPO.git
cd YOUR_REPO
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and fill in all required values (see [Environment Variables](#environment-variables) below).

### 4. Create the database

```bash
pnpm --filter @workspace/db run push
```

### 5. Start development servers

```bash
# Terminal 1 — API server (port 5000)
pnpm --filter @workspace/api-server run dev

# Terminal 2 — Dashboard (Vite dev server)
pnpm --filter @workspace/dashboard run dev
```

---

## Generating TELEGRAM_STRING_SESSION

The string session lets the reader account authenticate without storing a `.session` file on disk — required for Railway deployment.

**Prerequisites:** Python 3 + Telethon

```bash
pip install telethon
```

**Run this script locally (never on the server):**

```python
from telethon.sync import TelegramClient
from telethon.sessions import StringSession

api_id = int(input("TELEGRAM_API_ID: "))
api_hash = input("TELEGRAM_API_HASH: ")

with TelegramClient(StringSession(), api_id, api_hash) as client:
    print("\nYour session string:")
    print(client.session.save())
```

Copy the printed string and set it as `TELEGRAM_STRING_SESSION` in your Railway environment variables.

**Never commit `TELEGRAM_STRING_SESSION` to git.** It is in `.gitignore`.

---

## Railway Deployment

This project deploys as a **single Railway service**. The Express API server serves the API at `/api` and also serves the compiled dashboard as static files at `/`.

### Step-by-step

1. **Create a new Railway project** — do NOT reuse any existing project.
2. **Add a PostgreSQL database** — Railway → New → Database → PostgreSQL. Railway will inject `DATABASE_URL` automatically.
3. **Connect your GitHub repo** — Railway → New → GitHub Repo → select this repo.
4. **Set environment variables** — Railway → Variables tab → add all required vars from the table below.
5. **Deploy** — Railway reads `railway.json` automatically for build and start commands.
6. The health check runs at `/api/healthz` — Railway confirms the service is up before marking it live.

### Build command (from `railway.json`)

```
pnpm install --frozen-lockfile && pnpm run typecheck:libs && pnpm --filter @workspace/api-server run build && pnpm --filter @workspace/dashboard run build
```

### Start command (from `railway.json`)

```
node --enable-source-maps artifacts/api-server/dist/index.mjs
```

### Health check

```
GET /api/healthz  →  { "status": "ok" }
```

### After first deploy

1. Open the Railway public URL — the dashboard loads.
2. Go to **Sources** → add your Telegram source channels.
3. Click **FETCH** on the Dashboard page to pull fresh source content.
4. Review generated posts in the **Queue** tab.
5. When quality looks good, set `AUTO_PUBLISH=true` in Railway variables and redeploy.

---

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | ✅ | — | PostgreSQL connection string (auto-provided by Railway) |
| `PORT` | ✅ | — | Server port (Railway sets this automatically) |
| `SESSION_SECRET` | ✅ | — | Random secret for session signing — generate a long random string |
| `CHANNEL_NAME` | ✅ | — | Display name shown in the dashboard header |
| `TELEGRAM_BOT_TOKEN` | ✅ | — | Bot token from @BotFather |
| `TELEGRAM_CHANNEL_ID` | ✅ | — | Target channel ID (`-100xxxxxxxxxx`) or `@username` |
| `TELEGRAM_API_ID` | ✅ | — | From https://my.telegram.org/apps |
| `TELEGRAM_API_HASH` | ✅ | — | From https://my.telegram.org/apps |
| `TELEGRAM_STRING_SESSION` | ✅ | — | Generated session string for the reader account |
| `REVIEW_CHAT_ID` | ✅ | — | Telegram user ID that receives post approval buttons |
| `OWNER_TELEGRAM_ID` | ✅ | — | Owner's Telegram user ID |
| `OPENAI_API_KEY` | ✅ | — | OpenAI API key |
| `OPENAI_MODEL` | — | `gpt-4o-mini` | Model name |
| `AUTO_PUBLISH` | — | `false` | Set to `true` only after verifying post quality |
| `POSTING_REQUIRES_APPROVAL` | — | `true` | Require manual approval before publishing |
| `SOURCE_ONLY_MODE` | — | `true` | Never generate posts without a real source |
| `REQUIRE_SOURCE_FOR_POST` | — | `true` | Block auto-publish for posts with no source channel recorded |
| `ALLOW_AI_ONLY_POSTS` | — | `false` | Allow generated posts with no source material |
| `MAX_SOURCE_AGE_HOURS` | — | `48` | Ignore source posts older than this |
| `QUALITY_CHECK_MIN_SCORE` | — | `85` | Minimum quality score for auto-publish |
| `ENABLE_AI_QUALITY_CHECK` | — | `true` | Run AI quality scoring |
| `ENABLE_COST_GUARD` | — | `true` | Limit OpenAI spending per cycle |
| `POSTING_TIMEZONE` | — | `Europe/Kyiv` | Timezone for posting schedule |
| `POSTING_START_TIME` | — | `09:00` | Start of posting window |
| `POSTING_END_TIME` | — | `23:30` | End of posting window |
| `NIGHT_PAUSE_ENABLED` | — | `true` | Enable night pause |
| `NIGHT_PAUSE_START` | — | `00:00` | Night pause start |
| `NIGHT_PAUSE_END` | — | `08:30` | Night pause end |
| `MIN_AUTO_POSTS_PER_DAY` | — | `6` | Minimum posts per day target |
| `MAX_AUTO_POSTS_PER_DAY` | — | `8` | Maximum posts per day cap |
| `TARGET_AUTO_POSTS_PER_DAY` | — | `7` | Target posts per day |

---

## Connecting a Second Independent Channel

This repo is a clean template with no hardcoded channel references. To use it for another channel:

1. Fork or clone this repo into a **new GitHub repository** with a unique name.
2. Create a **new Railway project** — never share Railway projects between channels.
3. Add a **new PostgreSQL database** in the new Railway project.
4. Set a different `TELEGRAM_CHANNEL_ID`, `CHANNEL_NAME`, and `TELEGRAM_BOT_TOKEN`.
5. Each channel bot runs completely independently.

**Never share `DATABASE_URL` between two channel bots.**

`REVIEW_CHAT_ID` and `OWNER_TELEGRAM_ID` are your personal Telegram user ID — safe to reuse across all your bots.

---

## Quality Control

Auto-publish only sends posts that pass **all** of these checks:

| Check | Condition |
|---|---|
| Quality score | `quality_score >= QUALITY_CHECK_MIN_SCORE` (default 85) |
| Source required | `source_channel` must be set (when `REQUIRE_SOURCE_FOR_POST=true`) |
| Posting window | Current time is within start/end times and outside night pause |
| Daily cap | Published today < `MAX_AUTO_POSTS_PER_DAY` |

If no approved posts pass the threshold, the scheduler logs a warning and skips the cycle without publishing anything.

---

## Post Formatting Rules

The default AI prompt enforces:

- Clear opening hook (first sentence grabs attention)
- Short paragraphs with line breaks (not one wall of text)
- No source attribution phrases
- No em dashes (—)
- No labels like `[SHORT]`, `Draft`, etc.
- No invented facts — only rewrites what the source says
- No links unless present in the source

Customize the prompt on the **Settings** page in the dashboard.

---

## Do Not Commit

These are already in `.gitignore`:

```
.env
*.session
*.session-journal
TELEGRAM_STRING_SESSION
```

---

## Stack

- **Runtime**: Node.js 24, pnpm workspaces
- **API**: Express 5 + Drizzle ORM + PostgreSQL
- **Dashboard**: React + Vite + Tailwind + shadcn/ui
- **AI**: OpenAI API
- **Deployment**: Railway (single service)
