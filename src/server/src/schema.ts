// Drizzle schema for this space: the user's lit travel-footprint places.
//
// Workflow when changing the schema:
//  1. Add the column here.
//  2. Call the `web_artifacts.new_migration` tool with `name: "add <thing>"`.
//  3. Edit the resulting drizzle/<NNNN>_*.sql with the ALTER TABLE that
//     lands app.db at the new shape. Multiple statements in one file?
//     Separate them with the literal drizzle marker on its own line.
//  4. Call the `web_artifacts.build` tool to apply the migration and rebuild.

import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const places = sqliteTable("places", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  // Display label in the user's words, e.g. "成都 · 339".
  name: text("name").notNull(),
  // Country or region label, e.g. "中國 · 四川" / "土耳其".
  region: text("region").notNull().default(""),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  // IANA timezone for the live local clock, e.g. "Europe/Istanbul".
  timezone: text("timezone").notNull().default("Asia/Shanghai"),
  note: text("note").notNull().default(""),
  // Optional user-entered calendar date "YYYY-MM-DD"; null when unknown.
  visitedAt: text("visited_at"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
