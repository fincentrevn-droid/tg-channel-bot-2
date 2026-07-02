import { Router } from "express";
import { db, postsTable } from "@workspace/db";
import { eq, desc, count, and, gte, sql } from "drizzle-orm";
import { ListPostsQueryParams, GetPostParams, DeletePostParams, ApprovePostParams, ApprovePostBody, RejectPostParams, PublishPostParams } from "@workspace/api-zod";
import { publishNextApprovedPost, setLastPublishedAt } from "../lib/scheduler.js";
import { dbLog } from "../lib/db-log.js";

const router = Router();

router.get("/posts", async (req, res) => {
  try {
    const parsed = ListPostsQueryParams.safeParse(req.query);
    const { status, limit = 50, offset = 0 } = parsed.success ? parsed.data : { status: undefined, limit: 50, offset: 0 };

    const whereClause = status ? eq(postsTable.status, status as "pending" | "approved" | "published" | "rejected") : undefined;

    const [posts, totalResult] = await Promise.all([
      db
        .select()
        .from(postsTable)
        .where(whereClause)
        .orderBy(desc(postsTable.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: count() })
        .from(postsTable)
        .where(whereClause),
    ]);

    res.json({ posts, total: Number(totalResult[0]?.count ?? 0) });
  } catch (err) {
    req.log.error({ err }, "listPosts error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/posts/stats", async (req, res) => {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const startOfWeek = new Date();
    startOfWeek.setDate(startOfWeek.getDate() - 7);
    startOfWeek.setHours(0, 0, 0, 0);

    const [statusCounts, todayPublished, weekPublished] = await Promise.all([
      db
        .select({ status: postsTable.status, count: count() })
        .from(postsTable)
        .groupBy(postsTable.status),
      db
        .select({ count: count() })
        .from(postsTable)
        .where(and(eq(postsTable.status, "published"), gte(postsTable.publishedAt, startOfDay))),
      db
        .select({ count: count() })
        .from(postsTable)
        .where(and(eq(postsTable.status, "published"), gte(postsTable.publishedAt, startOfWeek))),
    ]);

    const counts: Record<string, number> = { pending: 0, approved: 0, published: 0, rejected: 0 };
    for (const row of statusCounts) {
      counts[row.status] = Number(row.count);
    }

    res.json({
      pending: counts.pending,
      approved: counts.approved,
      published: counts.published,
      rejected: counts.rejected,
      todayPublished: Number(todayPublished[0]?.count ?? 0),
      weekPublished: Number(weekPublished[0]?.count ?? 0),
    });
  } catch (err) {
    req.log.error({ err }, "getPostStats error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/posts/:id", async (req, res) => {
  try {
    const { id } = GetPostParams.parse({ id: parseInt(req.params.id) });
    const post = await db.select().from(postsTable).where(eq(postsTable.id, id)).limit(1);
    if (post.length === 0) return void res.status(404).json({ error: "Not found" });
    res.json(post[0]);
  } catch (err) {
    req.log.error({ err }, "getPost error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/posts/:id", async (req, res) => {
  try {
    const { id } = DeletePostParams.parse({ id: parseInt(req.params.id) });
    await db.delete(postsTable).where(eq(postsTable.id, id));
    await dbLog("info", `Post ${id} deleted`);
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "deletePost error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/posts/:id/approve", async (req, res) => {
  try {
    const { id } = ApprovePostParams.parse({ id: parseInt(req.params.id) });
    const body = ApprovePostBody.safeParse(req.body);
    const editedText = body.success ? (body.data.editedText ?? null) : null;

    const updated = await db
      .update(postsTable)
      .set({ status: "approved", editedText, updatedAt: new Date() })
      .where(eq(postsTable.id, id))
      .returning();

    if (updated.length === 0) return void res.status(404).json({ error: "Not found" });
    await dbLog("info", `Post ${id} approved`);
    res.json(updated[0]);
  } catch (err) {
    req.log.error({ err }, "approvePost error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/posts/:id/reject", async (req, res) => {
  try {
    const { id } = RejectPostParams.parse({ id: parseInt(req.params.id) });
    const updated = await db
      .update(postsTable)
      .set({ status: "rejected", rejectedAt: new Date(), updatedAt: new Date() })
      .where(eq(postsTable.id, id))
      .returning();

    if (updated.length === 0) return void res.status(404).json({ error: "Not found" });
    await dbLog("info", `Post ${id} rejected`);
    res.json(updated[0]);
  } catch (err) {
    req.log.error({ err }, "rejectPost error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/posts/:id/publish", async (req, res) => {
  try {
    const { id } = PublishPostParams.parse({ id: parseInt(req.params.id) });

    const post = await db.select().from(postsTable).where(eq(postsTable.id, id)).limit(1);
    if (post.length === 0) return void res.status(404).json({ error: "Not found" });

    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const channelId = process.env.TELEGRAM_CHANNEL_ID;

    if (!botToken || !channelId) {
      return void res.status(400).json({ error: "Telegram credentials not configured" });
    }

    const text = post[0].editedText ?? post[0].generatedText;
    const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: channelId, text, parse_mode: "HTML" }),
    });

    const data = (await resp.json()) as { ok: boolean; result?: { message_id?: number } };
    if (!data.ok) {
      await dbLog("error", `Failed to publish post ${id} via API`, data);
      return void res.status(502).json({ error: "Telegram API error" });
    }

    const updated = await db
      .update(postsTable)
      .set({
        status: "published",
        publishedAt: new Date(),
        telegramMessageId: data.result?.message_id ?? null,
        updatedAt: new Date(),
      })
      .where(eq(postsTable.id, id))
      .returning();

    setLastPublishedAt(new Date());
    await dbLog("info", `Post ${id} manually published to Telegram`);
    res.json(updated[0]);
  } catch (err) {
    req.log.error({ err }, "publishPost error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
