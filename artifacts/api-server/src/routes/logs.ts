import { Router } from "express";
import { db, logsTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";
import { ListLogsQueryParams } from "@workspace/api-zod";

const router = Router();

router.get("/logs", async (req, res) => {
  try {
    const parsed = ListLogsQueryParams.safeParse(req.query);
    const { level, limit = 100 } = parsed.success ? parsed.data : { level: undefined, limit: 100 };

    const whereClause = level
      ? eq(logsTable.level, level as "info" | "warn" | "error")
      : undefined;

    const entries = await db
      .select()
      .from(logsTable)
      .where(whereClause)
      .orderBy(desc(logsTable.createdAt))
      .limit(limit);

    res.json(entries);
  } catch (err) {
    req.log.error({ err }, "listLogs error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
