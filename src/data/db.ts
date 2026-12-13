/** The few database calls the data layer needs, so the same code runs in the app, the browser preview and the tests. */
export type SqlValue = string | number | null;
export interface Db {
  select<Row>(sql: string, params?: SqlValue[]): Promise<Row[]>;
  execute(sql: string, params?: SqlValue[]): Promise<{ lastInsertId: number }>;
}

/** Opens the app's SQLite file. Migrations run on the Rust side, see src-tauri/src/lib.rs. */
export async function openDb(): Promise<Db> {
  if (import.meta.env.DEV && !("__TAURI_INTERNALS__" in window)) {
    return (await import("../preview/browserDb")).openBrowserDb();
  }
  const { default: Database } = await import("@tauri-apps/plugin-sql");
  const db = await Database.load("sqlite:gymwriteainsp.db");
  return {
    select: (sql, params = []) => db.select(sql, params),
    execute: async (sql, params = []) => ({ lastInsertId: (await db.execute(sql, params)).lastInsertId ?? 0 }),
  };
}

export async function insert(db: Db, table: string, row: Record<string, SqlValue>): Promise<number> {
  const columns = Object.keys(row);
  const sql = `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`;
  return (await db.execute(sql, Object.values(row))).lastInsertId;
}
