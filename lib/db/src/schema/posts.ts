import { pgTable, serial, text, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const postStatusEnum = pgEnum("post_status", ["pending", "approved", "published", "rejected"]);

export const postsTable = pgTable("posts", {
  id: serial("id").primaryKey(),
  status: postStatusEnum("status").notNull().default("pending"),
  generatedText: text("generated_text").notNull(),
  editedText: text("edited_text"),
  qualityScore: integer("quality_score").notNull().default(0),
  sourceChannel: text("source_channel"),
  sourceMessageId: integer("source_message_id"),
  sourceText: text("source_text"),
  mediaUrl: text("media_url"),
  telegramMessageId: integer("telegram_message_id"),
  publishedAt: timestamp("published_at"),
  rejectedAt: timestamp("rejected_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertPostSchema = createInsertSchema(postsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertPost = z.infer<typeof insertPostSchema>;
export type Post = typeof postsTable.$inferSelect;
