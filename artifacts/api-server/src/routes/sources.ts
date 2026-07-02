import { Router } from "express";
import { db, sourcesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateSourceBody,
  GetSourceParams,
  UpdateSourceParams,
  UpdateSourceBody,
  DeleteSourceParams,
  CheckSourceParams,
} from "@workspace/api-zod";
import { triggerSourceCheck } from "../lib/scheduler.js";
import { dbLog } from "../lib/db-log.js";

const router = Router();

router.get("/sources", async (req, res) => {
  try {
    const sources = await db.select().from(sourcesTable).orderBy(sourcesTable.createdAt);
    res.json(sources);
  } catch (err) {
    req.log.error({ err }, "listSources error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/sources", async (req, res) => {
  try {
    const body = CreateSourceBody.parse(req.body);
    const created = await db
      .insert(sourcesTable)
      .values({
        channelUsername: body.channelUsername,
        displayName: body.displayName,
        enabled: body.enabled ?? true,
      })
      .returning();

    await dbLog("info", `Source added: ${body.channelUsername}`);
    res.status(201).json(created[0]);
  } catch (err) {
    req.log.error({ err }, "createSource error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/sources/:id", async (req, res) => {
  try {
    const { id } = GetSourceParams.parse({ id: parseInt(req.params.id) });
    const source = await db.select().from(sourcesTable).where(eq(sourcesTable.id, id)).limit(1);
    if (source.length === 0) return void res.status(404).json({ error: "Not found" });
    res.json(source[0]);
  } catch (err) {
    req.log.error({ err }, "getSource error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/sources/:id", async (req, res) => {
  try {
    const { id } = UpdateSourceParams.parse({ id: parseInt(req.params.id) });
    const body = UpdateSourceBody.parse(req.body);

    const updated = await db
      .update(sourcesTable)
      .set({
        ...(body.channelUsername !== undefined && { channelUsername: body.channelUsername }),
        ...(body.displayName !== undefined && { displayName: body.displayName }),
        ...(body.enabled !== undefined && { enabled: body.enabled }),
      })
      .where(eq(sourcesTable.id, id))
      .returning();

    if (updated.length === 0) return void res.status(404).json({ error: "Not found" });
    res.json(updated[0]);
  } catch (err) {
    req.log.error({ err }, "updateSource error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/sources/:id", async (req, res) => {
  try {
    const { id } = DeleteSourceParams.parse({ id: parseInt(req.params.id) });
    await db.delete(sourcesTable).where(eq(sourcesTable.id, id));
    await dbLog("info", `Source ${id} deleted`);
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "deleteSource error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/sources/:id/check", async (req, res) => {
  try {
    const { id } = CheckSourceParams.parse({ id: parseInt(req.params.id) });
    await triggerSourceCheck(id);
    res.json({ success: true, message: "Source check triggered" });
  } catch (err) {
    req.log.error({ err }, "checkSource error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
