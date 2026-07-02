import { Router } from "express";
import { db, postsTable, sourcesTable } from "@workspace/db";
import { eq, count } from "drizzle-orm";
import {
  isSchedulerRunning,
  getLastFetchAt,
  getLastPublishedAt,
  startScheduler,
  stopScheduler,
  triggerFetch,
  isNightPauseActive,
  isPostingWindow,
  getPostsPublishedToday,
} from "../lib/scheduler.js";
import { getAllSettings, parseSettings, getSetting } from "../lib/settings-store.js";
import { dbLog } from "../lib/db-log.js";

const router = Router();

router.get("/bot/status", async (req, res) => {
  try {
    const raw = await getAllSettings();
    const settings = parseSettings(raw);

    const postsToday = await getPostsPublishedToday();

    const pendingResult = await db
      .select({ count: count() })
      .from(postsTable)
      .where(eq(postsTable.status, "pending"));

    const pendingApproval = Number(pendingResult[0]?.count ?? 0);
    const channelName = process.env.CHANNEL_NAME ?? "My Channel";
    const channelId = process.env.TELEGRAM_CHANNEL_ID ?? "";

    res.json({
      running: true,
      schedulerActive: isSchedulerRunning(),
      postsToday,
      postsTarget: settings.targetAutoPostsPerDay,
      pendingApproval,
      lastFetchAt: getLastFetchAt()?.toISOString() ?? null,
      lastPublishedAt: getLastPublishedAt()?.toISOString() ?? null,
      nightPauseActive: isNightPauseActive(settings),
      channelName,
      channelId,
      autoPublish: settings.autoPublish,
    });
  } catch (err) {
    req.log.error({ err }, "getBotStatus error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/bot/start", async (req, res) => {
  try {
    startScheduler();
    res.json({ success: true, message: "Bot scheduler started" });
  } catch (err) {
    req.log.error({ err }, "startBot error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/bot/stop", async (req, res) => {
  try {
    stopScheduler();
    res.json({ success: true, message: "Bot scheduler stopped" });
  } catch (err) {
    req.log.error({ err }, "stopBot error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/bot/fetch", async (req, res) => {
  try {
    const result = await triggerFetch();
    res.json({ success: true, message: `Fetched from ${result.fetched} sources` });
  } catch (err) {
    req.log.error({ err }, "triggerFetch error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/bot/generate", async (req, res) => {
  try {
    await dbLog("info", "Manual post generation triggered");
    res.json({ success: true, message: "Post generation triggered" });
  } catch (err) {
    req.log.error({ err }, "triggerGenerate error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
