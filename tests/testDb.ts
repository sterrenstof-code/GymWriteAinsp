import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import type { Db } from "../src/data/db";

const dir = new URL("../src-tauri/migrations/", import.meta.url);

/** The same Db interface on Node's own SQLite, with the real migrations. */
export function openTestDb(path = ":memory:", migrate = true): Db & { close(): void } {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA foreign_keys = ON");
  if (migrate) for (const file of readdirSync(dir).sort()) db.exec(readFileSync(new URL(file, dir), "utf8"));
  return {
    select: async <Row,>(sql: string, params: (string | number | null)[] = []) => db.prepare(sql).all(...params) as Row[],
    execute: async (sql, params = []) => ({ lastInsertId: Number(db.prepare(sql).run(...params).lastInsertRowid) }),
    close: () => db.close(),
  };
}
