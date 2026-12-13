/** Dev only: an in-memory SQLite for `npm run dev` in a plain browser. Gone after a reload. */
import initSqlJs from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import type { Db } from "../data/db";

export async function openBrowserDb(): Promise<Db> {
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  const db = new SQL.Database();
  db.exec("PRAGMA foreign_keys = ON");
  const migrations = import.meta.glob<string>("../../src-tauri/migrations/*.sql", { query: "?raw", import: "default", eager: true });
  for (const path of Object.keys(migrations).sort()) db.exec(migrations[path]);
  return {
    async select<Row>(sql: string, params: (string | number | null)[] = []) {
      const statement = db.prepare(sql, params);
      const rows: Row[] = [];
      while (statement.step()) rows.push(statement.getAsObject() as Row);
      statement.free();
      return rows;
    },
    async execute(sql, params = []) {
      db.run(sql, params);
      return { lastInsertId: Number(db.exec("SELECT last_insert_rowid()")[0].values[0][0]) };
    },
  };
}
