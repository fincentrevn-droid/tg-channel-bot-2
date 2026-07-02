import { db, postsTable, sourcesTable } from "@workspace/db";
import { eq, and, gte, sql } from "drizzle-orm";
import { getAllSettings, parseSettings, getSetting } from "./settings-store.js";
import { dbLog } from "./db-log.js";
import { logger } from "./logger.js";

let schedulerRunning = false;
let schedulerInterval: NodeJS.Timeout | null = null;
let lastFetchAt: Date | null = null;
let lastPublishedAt: Date | null = null;

export function isSchedulerRunning() {
  return schedulerRunning;
}

export function getLastFetchAt() {
  return lastFetchAt;
}

export function getLastPublishedAt() {
  return lastPublishedAt;
}

export function setLastPublishedAt(d: Date) {
  lastPublishedAt = d;
}

function parseTime(timeStr: string): { hours: number; minutes: number } {
  const [h, m] = timeStr.split(":").map(Number);
  return { hours: h ?? 0, minutes: m ?? 0 };
}

function isInTimeWindow(startTime: string, endTime: string, timezone: string): boolean {
  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(now);
    const hour = parseInt(parts.find((p) => p.type === "hour")?.value ?? "0");
    const minute = parseInt(parts.find((p) => p.type === "minute")?.value ?? "0");
    const currentMinutes = hour * 60 + minute;

    const start = parseTime(startTime);
    const end = parseTime(endTime);
    const startMinutes = start.hours * 60 + start.minutes;
    const endMinutes = end.hours * 60 + end.minutes;

    return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
  } catch {
    return true;
  }
}

export function isNightPauseActive(settings: ReturnType<typeof parseSettings>): boolean {
  if (!settings.nightPauseEnabled) return false;
  return !isInTimeWindow(settings.nightPauseEnd, settings.nightPauseStart, settings.postingTimezone);
}

export function isPostingWindow(settings: ReturnType<typeof parseSettings>): boolean {
  if (isNightPauseActive(settings)) return false;
  return isInTimeWindow(settings.postingStartTime, settings.postingEndTime, settings.postingTimezone);
}

export async function getPostsPublishedToday(): Promise<number> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(postsTable)
    .where(and(eq(postsTable.status, "published"), gte(postsTable.publishedAt, startOfDay)));
  return Number(result[0]?.count ?? 0);
}

export async function publishNextApprovedPost(): Promise<boolean> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const channelId = process.env.TELEGRAM_CHANNEL_ID;

  if (!botToken || !channelId) {
    await dbLog("warn", "Cannot publish: TELEGRAM_BOT_TOKEN or TELEGRAM_CHANNEL_ID not set");
    return false;
  }

  const raw = await getAllSettings();
  const settings = parseSettings(raw);
  const minScore = settings.qualityCheckMinScore;

  const pending = await db
    .select()
    .from(postsTable)
    .where(eq(postsTable.status, "approved"))
    .limit(10);

  if (pending.length === 0) return false;

  const post = pending.find((p) => {
    if (!settings.enableAiQualityCheck) return true;
    const score = p.qualityScore ?? 0;
    return score >= minScore;
  });

  if (!post) {
    await dbLog(
      "warn",
      `No approved posts meet quality threshold (>=${minScore}). Skipping auto-publish.`,
    );
    return false;
  }

  if (settings.requireSourceForPost && !post.sourceChannel) {
    await dbLog("warn", `Post ${post.id} has no source channel — skipping (requireSourceForPost=true)`);
    return false;
  }

  const text = post.editedText ?? post.generatedText;

  try {
    const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
    const body: Record<string, unknown> = {
      chat_id: channelId,
      text,
      parse_mode: "HTML",
    };

    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = (await resp.json()) as { ok: boolean; result?: { message_id?: number } };

    if (!data.ok) {
      await dbLog("error", `Telegram sendMessage failed for post ${post.id}`, data);
      return false;
    }

    await db
      .update(postsTable)
      .set({
        status: "published",
        publishedAt: new Date(),
        telegramMessageId: data.result?.message_id ?? null,
        updatedAt: new Date(),
      })
      .where(eq(postsTable.id, post.id));

    lastPublishedAt = new Date();
    await dbLog("info", `Published post ${post.id} to Telegram`, { messageId: data.result?.message_id });
    return true;
  } catch (err) {
    await dbLog("error", `Error publishing post ${post.id}`, err);
    return false;
  }
}

async function schedulerTick() {
  try {
    const raw = await getAllSettings();
    const settings = parseSettings(raw);

    if (!settings.autoPublish) return;
    if (!isPostingWindow(settings)) return;

    const postsToday = await getPostsPublishedToday();
    if (postsToday >= settings.maxAutoPostsPerDay) return;

    await publishNextApprovedPost();
  } catch (err) {
    logger.error({ err }, "Scheduler tick error");
  }
}

export function startScheduler() {
  if (schedulerRunning) return;
  schedulerRunning = true;
  schedulerInterval = setInterval(schedulerTick, 5 * 60 * 1000);
  dbLog("info", "Bot scheduler started").catch(() => {});
  logger.info("Bot scheduler started");
}

export function stopScheduler() {
  if (!schedulerRunning) return;
  schedulerRunning = false;
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
  }
  dbLog("info", "Bot scheduler stopped").catch(() => {});
  logger.info("Bot scheduler stopped");
}

export async function triggerFetch(): Promise<{ fetched: number }> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    await dbLog("warn", "Cannot fetch: TELEGRAM_BOT_TOKEN not set");
    return { fetched: 0 };
  }

  const sources = await db
    .select()
    .from(sourcesTable)
    .where(eq(sourcesTable.enabled, true));

  if (sources.length === 0) {
    await dbLog("info", "No enabled sources to fetch from");
    return { fetched: 0 };
  }

  lastFetchAt = new Date();
  await dbLog("info", `Triggered fetch for ${sources.length} sources`);

  await db
    .update(sourcesTable)
    .set({ lastCheckedAt: new Date() })
    .where(eq(sourcesTable.enabled, true));

  return { fetched: sources.length };
}

export async function triggerSourceCheck(sourceId: number): Promise<void> {
  await db
    .update(sourcesTable)
    .set({ lastCheckedAt: new Date() })
    .where(eq(sourcesTable.id, sourceId));
  await dbLog("info", `Manual check triggered for source ${sourceId}`);
}
