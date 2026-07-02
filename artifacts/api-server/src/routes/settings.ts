import { Router } from "express";
import { UpdateSettingsBody } from "@workspace/api-zod";
import { getAllSettings, setSettings, parseSettings } from "../lib/settings-store.js";
import { dbLog } from "../lib/db-log.js";

const router = Router();

router.get("/settings", async (req, res) => {
  try {
    const raw = await getAllSettings();
    res.json(parseSettings(raw));
  } catch (err) {
    req.log.error({ err }, "getSettings error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/settings", async (req, res) => {
  try {
    const body = UpdateSettingsBody.parse(req.body);
    const updates: Record<string, string> = {};

    for (const [key, value] of Object.entries(body)) {
      if (value !== undefined) {
        updates[key] = String(value);
      }
    }

    await setSettings(updates);
    const raw = await getAllSettings();
    await dbLog("info", "Settings updated", Object.keys(updates));
    res.json(parseSettings(raw));
  } catch (err) {
    req.log.error({ err }, "updateSettings error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
