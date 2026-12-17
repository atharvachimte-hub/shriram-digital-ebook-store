import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "shriram.db");

declare global {
  var __srdDb: DatabaseSync | undefined;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS languages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      native_name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ebooks (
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
    );

    CREATE INDEX IF NOT EXISTS idx_ebooks_published ON ebooks(is_published);
    CREATE INDEX IF NOT EXISTS idx_ebooks_pricing ON ebooks(pricing_type);
    CREATE INDEX IF NOT EXISTS idx_ebooks_category ON ebooks(category_id);
    CREATE INDEX IF NOT EXISTS idx_ebooks_language ON ebooks(language_id);
    CREATE INDEX IF NOT EXISTS idx_ebooks_featured ON ebooks(is_featured);

    CREATE TABLE IF NOT EXISTS orders (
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
    );

    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_ebook ON orders(ebook_id);

    CREATE TABLE IF NOT EXISTS download_tokens (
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
    );

    CREATE INDEX IF NOT EXISTS idx_tokens_order ON download_tokens(order_id);

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      whatsapp_or_phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      consent_accepted INTEGER NOT NULL DEFAULT 0,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialDefaults(db);
}

function seedInitialDefaults(db: DatabaseSync) {
  const langCount = db.prepare("SELECT COUNT(*) as c FROM languages").get() as { c: number };
  if (langCount.c === 0) {
    const insertLang = db.prepare(
      "INSERT INTO languages (code, name, native_name, sort_order, is_active) VALUES (?, ?, ?, ?, 1)"
    );
    insertLang.run("en", "English", "English", 1);
    insertLang.run("hi", "Hindi", "हिन्दी", 2);
    insertLang.run("mr", "Marathi", "मराठी", 3);
  }

  const catCount = db.prepare("SELECT COUNT(*) as c FROM categories").get() as { c: number };
  if (catCount.c === 0) {
    const insertCat = db.prepare(
      "INSERT INTO categories (name, slug, description, sort_order, is_active) VALUES (?, ?, ?, ?, 1)"
    );
    insertCat.run("Business Growth", "business-growth", "Actionable playbooks for scaling Indian MSMEs, startups, and solo founders.", 1);
    insertCat.run("AI & Automation", "ai-automation", "Practical AI workflows, prompts, and automation systems for everyday productivity.", 2);
    insertCat.run("Digital Tools", "digital-tools", "No-code stacks, CRM pipelines, and digital toolkits for modern operators.", 3);
    insertCat.run("Marketing & Sales", "marketing-sales", "WhatsApp commerce, lead generation, and high-converting funnel frameworks.", 4);
    insertCat.run("Personal Productivity", "personal-productivity", "Time management, decision frameworks, and focused execution guides.", 5);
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

  const upsertSetting = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)"
  );
  for (const [k, v] of Object.entries(defaultSettings)) {
    upsertSetting.run(k, v);
  }
}

export function getDb(): DatabaseSync {
  if (!globalThis.__srdDb) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const db = new DatabaseSync(DB_PATH);
    initSchema(db);
    globalThis.__srdDb = db;
  }
  return globalThis.__srdDb;
}
