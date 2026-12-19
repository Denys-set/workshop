import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import path from "node:path";
import * as schema from "./schema";

// Guard against Next.js dev hot-reload opening multiple connections.
const globalForDb = globalThis as unknown as {
  __verbiSqlite?: Database.Database;
};

const dbFile = path.join(process.cwd(), "verbi.db");

const sqlite =
  globalForDb.__verbiSqlite ?? new Database(dbFile);

if (!globalForDb.__verbiSqlite) {
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("journal_mode = WAL");
  globalForDb.__verbiSqlite = sqlite;
}

export const db = drizzle(sqlite, { schema });
export { schema };
