import { createClient, type Client, type InValue } from "@libsql/client/web";
import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync as NodeDatabaseSync } from "node:sqlite";

export type SqlParam = string | number | null;
export type DbRow = Record<string, unknown>;

export interface DbRunResult {
  lastInsertRowid: number;
  changes: number;
}

export interface AsyncDb {
  all<T = DbRow>(sql: string, ...params: SqlParam[]): Promise<T[]>;
  get<T = DbRow>(sql: string, ...params: SqlParam[]): Promise<T | undefined>;
  run(sql: string, ...params: SqlParam[]): Promise<DbRunResult>;
  execStatements(statements: string[]): Promise<void>;
}

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "shriram.db");

declare global {
  var __srdAsyncDb: AsyncDb | undefined;
  var __srdDbInitPromise: Promise<void> | undefined;
  var __srdDbMissingWarned: boolean | undefined;
}

export function isVercelEnvironment(): boolean {
  return process.env.VERCEL === "1" || Boolean(process.env.VERCEL_ENV);
}

export function isDatabaseConfigured(): boolean {
  return Boolean(getRemoteDbConfig()) || !isVercelEnvironment();
}

export function getRemoteDbConfig(): { url: string; authToken?: string } | null {
  const url = (
    process.env.TURSO_DATABASE_URL ||
    process.env.LIBSQL_URL ||
    ""
  ).trim();
  if (!url) return null;
  const authToken = (
    process.env.TURSO_AUTH_TOKEN ||
    process.env.LIBSQL_AUTH_TOKEN ||
    ""
  ).trim();
  return { url, authToken: authToken || undefined };
}

function toPlainObject<T>(row: Record<string, unknown>): T {
  const plain: Record<string, unknown> = {};
  for (const key of Object.keys(row)) {
    const val = row[key];
    plain[key] = typeof val === "bigint" ? Number(val) : val;
  }
  return plain as T;
}

function createLibsqlAdapter(client: Client): AsyncDb {
  return {
    async all<T = DbRow>(sql: string, ...params: SqlParam[]): Promise<T[]> {
      const res = await client.execute({ sql, args: params as InValue[] });
      return res.rows.map((r) => toPlainObject<T>(r as unknown as Record<string, unknown>));
    },
    async get<T = DbRow>(sql: string, ...params: SqlParam[]): Promise<T | undefined> {
      const res = await client.execute({ sql, args: params as InValue[] });
      const first = res.rows[0];
      return first ? toPlainObject<T>(first as unknown as Record<string, unknown>) : undefined;
    },
    async run(sql: string, ...params: SqlParam[]): Promise<DbRunResult> {
      const res = await client.execute({ sql, args: params as InValue[] });
      return {
        lastInsertRowid: res.lastInsertRowid !== undefined ? Number(res.lastInsertRowid) : 0,
        changes: Number(res.rowsAffected ?? 0),
      };
    },
    async execStatements(statements: string[]): Promise<void> {
      await client.batch(
        statements.map((sql) => ({ sql, args: [] })),
        "write"
      );
    },
  };
}

function createLocalSqliteAdapter(sqliteDb: NodeDatabaseSync): AsyncDb {
  return {
    async all<T = DbRow>(sql: string, ...params: SqlParam[]): Promise<T[]> {
      const rows = sqliteDb.prepare(sql).all(...params) as Record<string, unknown>[];
      return rows.map((r) => toPlainObject<T>(r));
    },
    async get<T = DbRow>(sql: string, ...params: SqlParam[]): Promise<T | undefined> {
      const row = sqliteDb.prepare(sql).get(...params) as Record<string, unknown> | undefined;
      return row ? toPlainObject<T>(row) : undefined;
    },
    async run(sql: string, ...params: SqlParam[]): Promise<DbRunResult> {
      const res = sqliteDb.prepare(sql).run(...params);
      return {
        lastInsertRowid: Number(res.lastInsertRowid ?? 0),
        changes: Number(res.changes ?? 0),
      };
    },
    async execStatements(statements: string[]): Promise<void> {
      for (const stmt of statements) {
        sqliteDb.exec(stmt);
      }
    },
  };
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_login_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS languages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    native_name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS ebooks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_code TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL,
    author TEXT NOT NULL,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    language_id INTEGER REFERENCES languages(id) ON DELETE SET NULL,
    pricing_type TEXT NOT NULL CHECK (pricing_type IN ('free', 'paid')),
    price_inr REAL NOT NULL DEFAULT 0,
    features_json TEXT NOT NULL DEFAULT '[]',
    preview_video_url TEXT NOT NULL DEFAULT '',
    cover_image_path TEXT NOT NULL DEFAULT '',
    poster_en_path TEXT NOT NULL DEFAULT '',
    poster_hi_path TEXT NOT NULL DEFAULT '',
    poster_mr_path TEXT NOT NULL DEFAULT '',
    pdf_storage_key TEXT NOT NULL DEFAULT '',
    pdf_original_name TEXT NOT NULL DEFAULT '',
    pdf_size_bytes INTEGER NOT NULL DEFAULT 0,
    qr_image_path TEXT NOT NULL DEFAULT '',
    is_featured INTEGER NOT NULL DEFAULT 0,
    is_published INTEGER NOT NULL DEFAULT 1,
    pages_count INTEGER,
    reading_time TEXT NOT NULL DEFAULT '',
    view_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ebooks_published ON ebooks(is_published)`,
  `CREATE INDEX IF NOT EXISTS idx_ebooks_pricing ON ebooks(pricing_type)`,
  `CREATE INDEX IF NOT EXISTS idx_ebooks_category ON ebooks(category_id)`,
  `CREATE INDEX IF NOT EXISTS idx_ebooks_language ON ebooks(language_id)`,
  `CREATE INDEX IF NOT EXISTS idx_ebooks_featured ON ebooks(is_featured)`,
  `CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT NOT NULL UNIQUE,
    ebook_id INTEGER NOT NULL REFERENCES ebooks(id) ON DELETE CASCADE,
    book_code_snapshot TEXT NOT NULL,
    book_title_snapshot TEXT NOT NULL,
    amount_inr REAL NOT NULL,
    customer_name TEXT NOT NULL,
    customer_whatsapp TEXT NOT NULL,
    customer_email TEXT NOT NULL DEFAULT '',
    consent_accepted INTEGER NOT NULL DEFAULT 0,
    consent_at TEXT NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'manual_upi_qr',
    payment_reference TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Payment Verified', 'Delivered', 'Cancelled')),
    admin_notes TEXT NOT NULL DEFAULT '',
    verified_at TEXT,
    verified_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
    delivered_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_ebook ON orders(ebook_id)`,
  `CREATE TABLE IF NOT EXISTS download_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token_hash TEXT NOT NULL UNIQUE,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    ebook_id INTEGER NOT NULL REFERENCES ebooks(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    max_downloads INTEGER NOT NULL DEFAULT 5,
    download_count INTEGER NOT NULL DEFAULT 0,
    revoked INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_downloaded_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tokens_order ON download_tokens(order_id)`,
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    whatsapp_or_phone TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    subject TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL,
    consent_accepted INTEGER NOT NULL DEFAULT 0,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
];

async function seedInitialDefaults(db: AsyncDb) {
  const langCount = await db.get<{ c: number }>("SELECT COUNT(*) as c FROM languages");
  if ((langCount?.c ?? 0) === 0) {
    await db.run(
      "INSERT OR IGNORE INTO languages (code, name, native_name, sort_order, is_active) VALUES (?, ?, ?, ?, 1)",
      "en",
      "English",
      "English",
      1
    );
    await db.run(
      "INSERT OR IGNORE INTO languages (code, name, native_name, sort_order, is_active) VALUES (?, ?, ?, ?, 1)",
      "hi",
      "Hindi",
      "हिन्दी",
      2
    );
    await db.run(
      "INSERT OR IGNORE INTO languages (code, name, native_name, sort_order, is_active) VALUES (?, ?, ?, ?, 1)",
      "mr",
      "Marathi",
      "मराठी",
      3
    );
  }

  const catCount = await db.get<{ c: number }>("SELECT COUNT(*) as c FROM categories");
  if ((catCount?.c ?? 0) === 0) {
    const categories = [
      [
        "Business Growth",
        "business-growth",
        "Actionable playbooks for scaling Indian MSMEs, startups, and solo founders.",
        1,
      ],
      [
        "AI & Automation",
        "ai-automation",
        "Practical AI workflows, prompts, and automation systems for everyday productivity.",
        2,
      ],
      [
        "Digital Tools",
        "digital-tools",
        "No-code stacks, CRM pipelines, and digital toolkits for modern operators.",
        3,
      ],
      [
        "Marketing & Sales",
        "marketing-sales",
        "WhatsApp commerce, lead generation, and high-converting funnel frameworks.",
        4,
      ],
      [
        "Personal Productivity",
        "personal-productivity",
        "Time management, decision frameworks, and focused execution guides.",
        5,
      ],
    ] as const;

    for (const [name, slug, desc, sort] of categories) {
      await db.run(
        "INSERT OR IGNORE INTO categories (name, slug, description, sort_order, is_active) VALUES (?, ?, ?, ?, 1)",
        name,
        slug,
        desc,
        sort
      );
    }
  }

  const defaultSettings: Record<string, string> = {
    brand_name: "ShriRam Digital",
    tagline: "Business Growth | AI | Digital Tools",
    contact_whatsapp: "+91 9860726613",
    whatsapp_url: "https://wa.me/919860726613",
    contact_email: "",
    business_location: "India",
    whatsapp_community_url: "",
    default_qr_image_path: "",
    payment_instructions:
      "1. Scan the UPI QR code below using Google Pay, PhonePe, Paytm, or BHIM.\n2. Pay the exact displayed amount in INR (₹).\n3. Click 'Confirm Your Order on WhatsApp' to send your pre-filled order message.\n4. Once our team verifies your payment manually, you will receive your private, expiring download link.",
    download_token_ttl_hours: "72",
    download_max_uses: "5",
  };

  for (const [k, v] of Object.entries(defaultSettings)) {
    await db.run("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", k, v);
  }
}

async function createAndInitDb(): Promise<AsyncDb> {
  const remoteConfig = getRemoteDbConfig();
  let adapter: AsyncDb;

  if (remoteConfig) {
    const client = createClient({
      url: remoteConfig.url,
      authToken: remoteConfig.authToken,
    });
    adapter = createLibsqlAdapter(client);
    await adapter.execStatements(["PRAGMA foreign_keys = ON", ...SCHEMA_STATEMENTS]);
  } else {
    if (isVercelEnvironment()) {
      throw new Error(
        "Persistent database is not configured for Vercel. Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Vercel Environment Variables."
      );
    }
    // Local development fallback: preserve existing data/shriram.db
    const sqliteModule = process.getBuiltinModule?.("node:sqlite") as
      | typeof import("node:sqlite")
      | undefined;
    if (!sqliteModule) {
      throw new Error(
        "Built-in node:sqlite is unavailable in this Node runtime. Use Node 22.5+ locally or set TURSO_DATABASE_URL."
      );
    }
    const { DatabaseSync } = sqliteModule;
    fs.mkdirSync(/*turbopackIgnore: true*/ DATA_DIR, { recursive: true });
    const sqliteDb = new DatabaseSync(DB_PATH);
    sqliteDb.exec("PRAGMA journal_mode = WAL;");
    sqliteDb.exec("PRAGMA foreign_keys = ON;");
    adapter = createLocalSqliteAdapter(sqliteDb);
    await adapter.execStatements(SCHEMA_STATEMENTS);
  }

  await seedInitialDefaults(adapter);
  return adapter;
}

export async function getOptionalDb(): Promise<AsyncDb | null> {
  if (!isDatabaseConfigured()) {
    if (!globalThis.__srdDbMissingWarned) {
      globalThis.__srdDbMissingWarned = true;
      console.warn(
        "[ShriRam Digital] TURSO_DATABASE_URL is not configured on Vercel. Running in read-only fallback mode until database env vars are set."
      );
    }
    return null;
  }
  return await getDb();
}

export async function getDb(): Promise<AsyncDb> {
  if (globalThis.__srdAsyncDb) {
    return globalThis.__srdAsyncDb;
  }
  if (!globalThis.__srdDbInitPromise) {
    globalThis.__srdDbInitPromise = createAndInitDb()
      .then((db) => {
        globalThis.__srdAsyncDb = db;
      })
      .catch((err) => {
        globalThis.__srdDbInitPromise = undefined;
        throw err;
      });
  }
  await globalThis.__srdDbInitPromise;
  return globalThis.__srdAsyncDb!;
}
