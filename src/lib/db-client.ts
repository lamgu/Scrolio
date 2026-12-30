import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { AsyncLocalStorage } from "node:async_hooks";
import { createClient, type Client, type InValue, type Transaction } from "@libsql/client";

export interface AsyncStatement {
  get<T = Record<string, unknown>>(...params: unknown[]): Promise<T | undefined>;
  all<T = Record<string, unknown>>(...params: unknown[]): Promise<T[]>;
  run(...params: unknown[]): Promise<{ changes: number; lastInsertRowid: number | bigint }>;
}

export interface AsyncDatabase {
  readonly isRemote: boolean;
  exec(sql: string): Promise<void>;
  prepare(sql: string): AsyncStatement;
}

function normalizeArg(value: unknown): InValue {
  if (value === undefined || value === null) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "bigint" ||
    value instanceof Uint8Array
  ) {
    return value;
  }
  return String(value);
}

function normalizeArgs(params: unknown[]): InValue[] {
  return params.map(normalizeArg);
}

function toPlainRow<T>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(row)) {
    if (!/^\d+$/.test(key) && key !== "length") {
      out[key] = row[key];
    }
  }
  return out as T;
}

function createTursoAdapter(client: Client): AsyncDatabase {
  const txStorage = new AsyncLocalStorage<Transaction | undefined>();

  return {
    isRemote: true,

    async exec(sql: string): Promise<void> {
      const trimmed = sql.trim();
      if (!trimmed) return;

      if (/^BEGIN(\s+IMMEDIATE|\s+DEFERRED|\s+EXCLUSIVE)?\s*;?$/i.test(trimmed)) {
        if (!txStorage.getStore()) {
          const tx = await client.transaction("write");
          txStorage.enterWith(tx);
        }
        return;
      }

      if (/^COMMIT\s*;?$/i.test(trimmed)) {
        const tx = txStorage.getStore();
        if (tx) {
          txStorage.enterWith(undefined);
          await tx.commit();
        }
        return;
      }

      if (/^ROLLBACK\s*;?$/i.test(trimmed)) {
        const tx = txStorage.getStore();
        if (tx) {
          txStorage.enterWith(undefined);
          await tx.rollback();
        }
        return;
      }

      // Remote Turso manages WAL automatically
      if (/^PRAGMA\s+journal_mode\s*=/i.test(trimmed)) {
        return;
      }

      const activeTx = txStorage.getStore();
      if (activeTx) {
        await activeTx.executeMultiple(trimmed);
      } else {
        await client.executeMultiple(trimmed);
      }
    },

    prepare(sql: string): AsyncStatement {
      return {
        async get<T = Record<string, unknown>>(...params: unknown[]): Promise<T | undefined> {
          const activeTx = txStorage.getStore();
          const args = normalizeArgs(params);
          const res = activeTx
            ? await activeTx.execute({ sql, args })
            : await client.execute({ sql, args });
          const first = res.rows[0] as Record<string, unknown> | undefined;
          return first ? toPlainRow<T>(first) : undefined;
        },

        async all<T = Record<string, unknown>>(...params: unknown[]): Promise<T[]> {
          const activeTx = txStorage.getStore();
          const args = normalizeArgs(params);
          const res = activeTx
            ? await activeTx.execute({ sql, args })
            : await client.execute({ sql, args });
          return res.rows.map((r) => toPlainRow<T>(r as Record<string, unknown>));
        },

        async run(
          ...params: unknown[]
        ): Promise<{ changes: number; lastInsertRowid: number | bigint }> {
          const activeTx = txStorage.getStore();
          const args = normalizeArgs(params);
          const res = activeTx
            ? await activeTx.execute({ sql, args })
            : await client.execute({ sql, args });
          return {
            changes: res.rowsAffected,
            lastInsertRowid: res.lastInsertRowid ?? 0,
          };
        },
      };
    },
  };
}

function loadNodeSqlite(): typeof import("node:sqlite") {
  // Use Node's native getBuiltinModule so Next.js 16 Turbopack doesn't rewrite `require("node:sqlite")`
  // into an unsupported CommonJS URL external.
  const builtin = (
    process as unknown as {
      getBuiltinModule?: (
        id: string
      ) => typeof import("node:sqlite") | undefined;
    }
  ).getBuiltinModule?.("node:sqlite");

  if (builtin) {
    return builtin;
  }

  const req = createRequire(path.join(process.cwd(), "package.json"));
  const modName = ["node", "sqlite"].join(":");
  return req(modName) as typeof import("node:sqlite");
}

function createLocalSqliteAdapter(dbPath: string): AsyncDatabase {
  const { DatabaseSync } = loadNodeSqlite();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new DatabaseSync(dbPath);

  return {
    isRemote: false,

    async exec(sql: string): Promise<void> {
      db.exec(sql);
    },

    prepare(sql: string): AsyncStatement {
      const stmt = db.prepare(sql);
      return {
        async get<T = Record<string, unknown>>(...params: unknown[]): Promise<T | undefined> {
          return stmt.get(...(normalizeArgs(params) as never[])) as T | undefined;
        },
        async all<T = Record<string, unknown>>(...params: unknown[]): Promise<T[]> {
          return stmt.all(...(normalizeArgs(params) as never[])) as T[];
        },
        async run(
          ...params: unknown[]
        ): Promise<{ changes: number; lastInsertRowid: number | bigint }> {
          const res = stmt.run(...(normalizeArgs(params) as never[]));
          return {
            changes: Number(res.changes ?? 0),
            lastInsertRowid: res.lastInsertRowid ?? 0,
          };
        },
      };
    },
  };
}

export function createAsyncDatabase(localDbPath: string): AsyncDatabase {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();

  if (tursoUrl) {
    const client = createClient({
      url: tursoUrl,
      authToken: tursoToken || undefined,
    });
    return createTursoAdapter(client);
  }

  return createLocalSqliteAdapter(localDbPath);
}
