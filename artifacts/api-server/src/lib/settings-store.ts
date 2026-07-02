import { db, settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const DEFAULTS: Record<string, string> = {
  autoPublish: "false",
  postingRequiresApproval: "true",
  maxSourceAgeHours: "48",
  qualityCheckMinScore: "85",
  postingTimezone: "Europe/Kyiv",
  postingStartTime: "09:00",
  postingEndTime: "23:30",
  nightPauseEnabled: "true",
  nightPauseStart: "00:00",
  nightPauseEnd: "08:30",
  minAutoPostsPerDay: "6",
  maxAutoPostsPerDay: "8",
  targetAutoPostsPerDay: "7",
  sourceOnlyMode: "true",
  requireSourceForPost: "true",
  allowAiOnlyPosts: "false",
  enableAiQualityCheck: "true",
  enableCostGuard: "true",
  aiPrompt: `You are a content writer for a Telegram channel. Your task is to rewrite the provided source post in the channel's voice and style.

Rules:
- Write only from the provided source material. Do not invent facts.
- Keep the post concise and engaging, using short paragraphs.
- Start with a clear hook — one strong opening sentence.
- Do not write one long text wall. Use line breaks between paragraphs.
- Match the channel's topic and audience.
- Do not include links unless they are in the source.
- No hashtags unless the channel normally uses them.
- Do not mention the source channel name or add phrases like "according to sources".
- Do not use em dashes (—). Use commas or rephrase instead.
- Do not add labels like [SHORT], Draft, or similar.
- Return only the final post text, no commentary, no metadata.`,
  openaiModel: "gpt-4o-mini",
};

export async function getSetting(key: string): Promise<string> {
  const row = await db.select().from(settingsTable).where(eq(settingsTable.key, key)).limit(1);
  if (row.length > 0) return row[0].value;
  return DEFAULTS[key] ?? "";
}

export async function getAllSettings(): Promise<Record<string, string>> {
  const rows = await db.select().from(settingsTable);
  const result: Record<string, string> = { ...DEFAULTS };
  for (const row of rows) {
    result[row.key] = row.value;
  }
  return result;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db
    .insert(settingsTable)
    .values({ key, value })
    .onConflictDoUpdate({ target: settingsTable.key, set: { value, updatedAt: new Date() } });
}

export async function setSettings(settings: Record<string, string>): Promise<void> {
  for (const [key, value] of Object.entries(settings)) {
    await setSetting(key, value);
  }
}

export function parseSettings(raw: Record<string, string>) {
  return {
    autoPublish: raw.autoPublish === "true",
    postingRequiresApproval: raw.postingRequiresApproval === "true",
    maxSourceAgeHours: parseInt(raw.maxSourceAgeHours ?? "48"),
    qualityCheckMinScore: parseInt(raw.qualityCheckMinScore ?? "85"),
    postingTimezone: raw.postingTimezone ?? "Europe/Kyiv",
    postingStartTime: raw.postingStartTime ?? "09:00",
    postingEndTime: raw.postingEndTime ?? "23:30",
    nightPauseEnabled: raw.nightPauseEnabled === "true",
    nightPauseStart: raw.nightPauseStart ?? "00:00",
    nightPauseEnd: raw.nightPauseEnd ?? "08:30",
    minAutoPostsPerDay: parseInt(raw.minAutoPostsPerDay ?? "6"),
    maxAutoPostsPerDay: parseInt(raw.maxAutoPostsPerDay ?? "8"),
    targetAutoPostsPerDay: parseInt(raw.targetAutoPostsPerDay ?? "7"),
    sourceOnlyMode: raw.sourceOnlyMode !== "false",
    requireSourceForPost: raw.requireSourceForPost !== "false",
    allowAiOnlyPosts: raw.allowAiOnlyPosts === "true",
    enableAiQualityCheck: raw.enableAiQualityCheck !== "false",
    enableCostGuard: raw.enableCostGuard !== "false",
    aiPrompt: raw.aiPrompt ?? DEFAULTS.aiPrompt,
    openaiModel: raw.openaiModel ?? "gpt-4o-mini",
  };
}
