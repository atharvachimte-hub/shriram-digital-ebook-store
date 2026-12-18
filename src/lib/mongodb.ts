import { MongoClient, type Db } from "mongodb";

declare global {
  var __srdMongoClientPromise: Promise<MongoClient> | undefined;
  var __srdMongoInitPromise: Promise<void> | undefined;
  var __srdMongoMissingWarned: boolean | undefined;
}

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI?.trim());
}

function resolveDbName(uri: string): string {
  const explicit = process.env.MONGODB_DB_NAME?.trim();
  if (explicit) return explicit;
  try {
    const parsed = new URL(uri);
    const pathname = parsed.pathname.replace(/^\//, "").trim();
    if (pathname) return pathname;
  } catch {
    // Ignore malformed URL parse fallback
  }
  return "shriram_digital_ebooks";
}

export async function getMongoClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error(
      "MONGODB_URI environment variable is not configured. Add MONGODB_URI to your Vercel Environment Variables or .env.local."
    );
  }

  if (!globalThis.__srdMongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
    globalThis.__srdMongoClientPromise = client.connect().catch((err) => {
      globalThis.__srdMongoClientPromise = undefined;
      throw err;
    });
  }

  return await globalThis.__srdMongoClientPromise;
}

async function initMongoCollections(db: Db): Promise<void> {
  await Promise.all([
    db.collection("admins").createIndex({ email: 1 }, { unique: true }),
    db.collection("admins").createIndex({ id: 1 }, { unique: true }),
    db.collection("categories").createIndex({ slug: 1 }, { unique: true }),
    db.collection("categories").createIndex({ id: 1 }, { unique: true }),
    db.collection("languages").createIndex({ code: 1 }, { unique: true }),
    db.collection("languages").createIndex({ id: 1 }, { unique: true }),
    db.collection("ebooks").createIndex({ id: 1 }, { unique: true }),
    db.collection("ebooks").createIndex({ book_code: 1 }, { unique: true }),
    db.collection("ebooks").createIndex({ slug: 1 }, { unique: true }),
    db.collection("ebooks").createIndex({ is_published: 1, pricing_type: 1, is_featured: -1 }),
    db.collection("orders").createIndex({ id: 1 }, { unique: true }),
    db.collection("orders").createIndex({ order_code: 1 }, { unique: true }),
    db.collection("orders").createIndex({ status: 1, id: -1 }),
    db.collection("download_tokens").createIndex({ token_hash: 1 }, { unique: true }),
    db.collection("download_tokens").createIndex({ order_id: 1 }),
    db.collection("settings").createIndex({ key: 1 }, { unique: true }),
    db.collection("contact_messages").createIndex({ id: 1 }, { unique: true }),
  ]);

  const langCount = await db.collection("languages").countDocuments();
  if (langCount === 0) {
    const langs = [
      { id: 1, code: "en", name: "English", native_name: "English", sort_order: 1, is_active: 1 },
      { id: 2, code: "hi", name: "Hindi", native_name: "हिन्दी", sort_order: 2, is_active: 1 },
      { id: 3, code: "mr", name: "Marathi", native_name: "मराठी", sort_order: 3, is_active: 1 },
    ];
    for (const lang of langs) {
      await db.collection("languages").updateOne(
        { code: lang.code },
        { $setOnInsert: { ...lang, created_at: new Date().toISOString() } },
        { upsert: true }
      );
    }
    await db
      .collection<{ _id: string; seq: number }>("counters")
      .updateOne({ _id: "languages" }, { $max: { seq: 3 } }, { upsert: true });
  }

  const catCount = await db.collection("categories").countDocuments();
  if (catCount === 0) {
    const cats = [
      {
        id: 1,
        name: "Business Growth",
        slug: "business-growth",
        description: "Actionable playbooks for scaling Indian MSMEs, startups, and solo founders.",
        sort_order: 1,
        is_active: 1,
      },
      {
        id: 2,
        name: "AI & Automation",
        slug: "ai-automation",
        description: "Practical AI workflows, prompts, and automation systems for everyday productivity.",
        sort_order: 2,
        is_active: 1,
      },
      {
        id: 3,
        name: "Digital Tools",
        slug: "digital-tools",
        description: "No-code stacks, CRM pipelines, and digital toolkits for modern operators.",
        sort_order: 3,
        is_active: 1,
      },
      {
        id: 4,
        name: "Marketing & Sales",
        slug: "marketing-sales",
        description: "WhatsApp commerce, lead generation, and high-converting funnel frameworks.",
        sort_order: 4,
        is_active: 1,
      },
      {
        id: 5,
        name: "Personal Productivity",
        slug: "personal-productivity",
        description: "Time management, decision frameworks, and focused execution guides.",
        sort_order: 5,
        is_active: 1,
      },
    ];
    for (const cat of cats) {
      await db.collection("categories").updateOne(
        { slug: cat.slug },
        { $setOnInsert: { ...cat, created_at: new Date().toISOString() } },
        { upsert: true }
      );
    }
    await db
      .collection<{ _id: string; seq: number }>("counters")
      .updateOne({ _id: "categories" }, { $max: { seq: 5 } }, { upsert: true });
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

  for (const [key, value] of Object.entries(defaultSettings)) {
    await db.collection("settings").updateOne(
      { key },
      { $setOnInsert: { key, value, updated_at: new Date().toISOString() } },
      { upsert: true }
    );
  }
}

export async function getMongoDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error(
      "MONGODB_URI environment variable is not configured. Add MONGODB_URI to your Vercel Environment Variables or .env.local."
    );
  }
  const client = await getMongoClient();
  const db = client.db(resolveDbName(uri));

  if (!globalThis.__srdMongoInitPromise) {
    globalThis.__srdMongoInitPromise = initMongoCollections(db).catch((err) => {
      globalThis.__srdMongoInitPromise = undefined;
      throw err;
    });
  }
  await globalThis.__srdMongoInitPromise;
  return db;
}

export async function getOptionalMongoDb(): Promise<Db | null> {
  if (!isMongoConfigured()) {
    if (!globalThis.__srdMongoMissingWarned) {
      globalThis.__srdMongoMissingWarned = true;
      console.warn(
        "[ShriRam Digital] MONGODB_URI is not configured. Running in read-only fallback mode until MongoDB is configured."
      );
    }
    return null;
  }
  return await getMongoDb();
}

export async function getNextSequence(db: Db, counterName: string): Promise<number> {
  const res = await db
    .collection<{ _id: string; seq: number }>("counters")
    .findOneAndUpdate(
      { _id: counterName },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: "after" }
    );
  return Number(res?.seq ?? 1);
}
