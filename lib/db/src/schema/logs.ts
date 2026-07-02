import { pgTable, serial, text, timestamp, pgEnum } from "drizzle-orm/pg-core";

export const logLevelEnum = pgEnum("log_level", ["info", "warn", "error"]);

export const logsTable = pgTable("logs", {
  id: serial("id").primaryKey(),
  level: logLevelEnum("level").notNull().default("info"),
  message: text("message").notNull(),
  meta: text("meta"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type LogEntry = typeof logsTable.$inferSelect;
