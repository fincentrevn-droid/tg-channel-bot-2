import { db } from "@workspace/db";
import { logsTable } from "@workspace/db";

export async function dbLog(level: "info" | "warn" | "error", message: string, meta?: unknown) {
  try {
    await db.insert(logsTable).values({
      level,
      message,
      meta: meta ? JSON.stringify(meta) : null,
    });
  } catch {
    // suppress log write errors to avoid infinite loops
  }
}
