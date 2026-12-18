import { getLocalSqliteDb, getOptionalLocalSqliteDb, isDatabaseConfigured } from "./db";
import { getMongoDb, getNextSequence, getOptionalMongoDb, isMongoConfigured } from "./mongodb";
import {
  formatINR,
  type CategoryDTO,
  type EbookDTO,
  type LanguageDTO,
  type OrderDTO,
  type StoreSettings,
} from "./types";

export {
  formatINR,
  type CategoryDTO,
  type EbookDTO,
  type LanguageDTO,
  type OrderDTO,
  type StoreSettings,
};

export interface RawEbookRecord {
  id: number;
  book_code: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  author: string;
  category_id: number | null;
  language_id: number | null;
  pricing_type: "free" | "paid";
  price_inr: number;
  features: string[];
  preview_video_url: string;
  cover_image_path: string;
  poster_en_path: string;
  poster_hi_path: string;
  poster_mr_path: string;
  pdf_storage_key: string;
  pdf_original_name: string;
  pdf_size_bytes: number;
  qr_image_path: string;
  is_featured: number;
  is_published: number;
  pages_count: number | null;
  reading_time: string;
  view_count: number;
  created_at: string;
  updated_at: string;
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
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

const DEFAULT_FALLBACK_LANGUAGES: LanguageDTO[] = [
  { id: 1, code: "en", name: "English", native_name: "English", sort_order: 1, is_active: 1, book_count: 0 },
  { id: 2, code: "hi", name: "Hindi", native_name: "हिन्दी", sort_order: 2, is_active: 1, book_count: 0 },
  { id: 3, code: "mr", name: "Marathi", native_name: "मराठी", sort_order: 3, is_active: 1, book_count: 0 },
];

export async function getStoreSettings(): Promise<StoreSettings> {
  if (!isDatabaseConfigured()) {
    return DEFAULT_STORE_SETTINGS;
  }

  let rows: Array<{ key: string; value: string }> = [];
  if (isMongoConfigured()) {
    const db = await getOptionalMongoDb();
    if (!db) return DEFAULT_STORE_SETTINGS;
    const docs = await db.collection("settings").find({}).toArray();
    rows = docs.map((d) => ({ key: String(d.key), value: String(d.value ?? "") }));
  } else {
    const db = await getOptionalLocalSqliteDb();
    if (!db) return DEFAULT_STORE_SETTINGS;
    rows = await db.all<{ key: string; value: string }>("SELECT key, value FROM settings");
  }

  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return {
    brand_name: map.brand_name || DEFAULT_STORE_SETTINGS.brand_name,
    tagline: map.tagline || DEFAULT_STORE_SETTINGS.tagline,
    contact_whatsapp: map.contact_whatsapp || DEFAULT_STORE_SETTINGS.contact_whatsapp,
    whatsapp_url: map.whatsapp_url || DEFAULT_STORE_SETTINGS.whatsapp_url,
    contact_email: map.contact_email || "",
    business_location: map.business_location || DEFAULT_STORE_SETTINGS.business_location,
    whatsapp_community_url: map.whatsapp_community_url || "",
    default_qr_image_path: map.default_qr_image_path || "",
    payment_instructions: map.payment_instructions || DEFAULT_STORE_SETTINGS.payment_instructions,
    download_token_ttl_hours: map.download_token_ttl_hours || "72",
    download_max_uses: map.download_max_uses || "5",
  };
}

export async function getStoreSettingsForLayout(): Promise<StoreSettings> {
  try {
    return await getStoreSettings();
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

export async function updateStoreSettings(updates: Record<string, string>): Promise<StoreSettings> {
  const now = new Date().toISOString();
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    for (const [key, value] of Object.entries(updates)) {
      await db
        .collection("settings")
        .updateOne({ key }, { $set: { key, value, updated_at: now } }, { upsert: true });
    }
  } else {
    const db = await getLocalSqliteDb();
    for (const [k, v] of Object.entries(updates)) {
      await db.run(
        "INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))",
        k,
        v
      );
    }
  }
  return await getStoreSettings();
}

function parseFeaturesValue(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x)).filter(Boolean);
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map((x) => String(x)).filter(Boolean);
    } catch {
      return [];
    }
  }
  return [];
}

function mapEbookRow(
  row: Record<string, unknown>,
  defaultQrPath: string,
  includeAdminPdfMeta = false
): EbookDTO {
  const features = parseFeaturesValue(row.features ?? row.features_json);
  const bookQr = String(row.qr_image_path || "");
  const effectiveQr = bookQr || defaultQrPath || "";

  const dto: EbookDTO = {
    id: Number(row.id),
    book_code: String(row.book_code),
    slug: String(row.slug),
    title: String(row.title),
    subtitle: String(row.subtitle || ""),
    description: String(row.description || ""),
    author: String(row.author || ""),
    category_id: row.category_id ? Number(row.category_id) : null,
    category_name: String(row.category_name || "Uncategorized"),
    category_slug: String(row.category_slug || ""),
    language_id: row.language_id ? Number(row.language_id) : null,
    language_code: String(row.language_code || ""),
    language_name: String(row.language_name || ""),
    language_native_name: String(row.language_native_name || ""),
    pricing_type: row.pricing_type === "paid" ? "paid" : "free",
    price_inr: Number(row.price_inr || 0),
    features,
    preview_video_url: String(row.preview_video_url || ""),
    cover_image_path: String(row.cover_image_path || ""),
    poster_en_path: String(row.poster_en_path || ""),
    poster_hi_path: String(row.poster_hi_path || ""),
    poster_mr_path: String(row.poster_mr_path || ""),
    has_pdf: Boolean(row.pdf_storage_key),
    qr_image_path: bookQr,
    effective_qr_image_path: effectiveQr,
    is_featured: Number(row.is_featured) === 1,
    is_published: Number(row.is_published) === 1,
    pages_count:
      row.pages_count !== null && row.pages_count !== undefined ? Number(row.pages_count) : null,
    reading_time: String(row.reading_time || ""),
    view_count: Number(row.view_count || 0),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };

  if (includeAdminPdfMeta) {
    dto.pdf_original_name = String(row.pdf_original_name || "");
    dto.pdf_size_bytes = Number(row.pdf_size_bytes || 0);
  }

  return dto;
}

const BASE_SQLITE_EBOOK_SELECT = `
  SELECT e.*,
         c.name as category_name, c.slug as category_slug,
         l.code as language_code, l.name as language_name, l.native_name as language_native_name
  FROM ebooks e
  LEFT JOIN categories c ON c.id = e.category_id
  LEFT JOIN languages l ON l.id = e.language_id
`;

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function hydrateMongoEbooks(
  docs: Record<string, unknown>[],
  defaultQrPath: string,
  includeAdminPdfMeta = false
): Promise<EbookDTO[]> {
  if (docs.length === 0) return [];
  const db = await getMongoDb();
  const [cats, langs] = await Promise.all([
    db.collection("categories").find({}).toArray(),
    db.collection("languages").find({}).toArray(),
  ]);
  const catMap = new Map<number, Record<string, unknown>>();
  for (const c of cats) catMap.set(Number(c.id), c as unknown as Record<string, unknown>);
  const langMap = new Map<number, Record<string, unknown>>();
  for (const l of langs) langMap.set(Number(l.id), l as unknown as Record<string, unknown>);

  return docs.map((doc) => {
    const cat = doc.category_id ? catMap.get(Number(doc.category_id)) : undefined;
    const lang = doc.language_id ? langMap.get(Number(doc.language_id)) : undefined;
    return mapEbookRow(
      {
        ...doc,
        category_name: cat?.name || "Uncategorized",
        category_slug: cat?.slug || "",
        language_code: lang?.code || "",
        language_name: lang?.name || "",
        language_native_name: lang?.native_name || "",
      },
      defaultQrPath,
      includeAdminPdfMeta
    );
  });
}

export async function listEbooks(
  options: {
    includeUnpublished?: boolean;
    pricingType?: "free" | "paid" | "all";
    categorySlug?: string;
    languageCode?: string;
    search?: string;
    featuredOnly?: boolean;
    limit?: number;
    offset?: number;
    includeAdminPdfMeta?: boolean;
  } = {}
): Promise<{ items: EbookDTO[]; total: number }> {
  if (!isDatabaseConfigured()) {
    return { items: [], total: 0 };
  }

  const limit = Math.min(Math.max(1, options.limit ?? 100), 500);
  const offset = Math.max(0, options.offset ?? 0);

  if (isMongoConfigured()) {
    const db = await getOptionalMongoDb();
    if (!db) return { items: [], total: 0 };
    const settings = await getStoreSettings();

    const filter: Record<string, unknown> = {};
    if (!options.includeUnpublished) {
      filter.is_published = 1;
    }
    if (options.pricingType === "free" || options.pricingType === "paid") {
      filter.pricing_type = options.pricingType;
    }
    if (options.featuredOnly) {
      filter.is_featured = 1;
    }
    if (options.categorySlug && options.categorySlug !== "all") {
      const cat = await db.collection("categories").findOne({ slug: options.categorySlug });
      if (!cat) return { items: [], total: 0 };
      filter.category_id = Number(cat.id);
    }
    if (options.languageCode && options.languageCode !== "all") {
      const lang = await db
        .collection("languages")
        .findOne({ code: options.languageCode.toLowerCase() });
      if (!lang) return { items: [], total: 0 };
      filter.language_id = Number(lang.id);
    }
    if (options.search && options.search.trim()) {
      const rx = new RegExp(escapeRegex(options.search.trim()), "i");
      const matchingCats = await db
        .collection("categories")
        .find({ name: rx })
        .project({ id: 1 })
        .toArray();
      const catIds = matchingCats.map((c) => Number(c.id));
      filter.$or = [
        { title: rx },
        { subtitle: rx },
        { description: rx },
        { author: rx },
        { book_code: rx },
        ...(catIds.length > 0 ? [{ category_id: { $in: catIds } }] : []),
      ];
    }

    const [total, docs] = await Promise.all([
      db.collection("ebooks").countDocuments(filter),
      db
        .collection("ebooks")
        .find(filter)
        .sort({ is_featured: -1, created_at: -1, id: -1 })
        .skip(offset)
        .limit(limit)
        .toArray(),
    ]);

    const items = await hydrateMongoEbooks(
      docs as unknown as Record<string, unknown>[],
      settings.default_qr_image_path,
      options.includeAdminPdfMeta
    );
    return { items, total };
  }

  const db = await getOptionalLocalSqliteDb();
  if (!db) return { items: [], total: 0 };
  const settings = await getStoreSettings();

  const where: string[] = [];
  const params: (string | number)[] = [];

  if (!options.includeUnpublished) where.push("e.is_published = 1");
  if (options.pricingType === "free" || options.pricingType === "paid") {
    where.push("e.pricing_type = ?");
    params.push(options.pricingType);
  }
  if (options.categorySlug && options.categorySlug !== "all") {
    where.push("c.slug = ?");
    params.push(options.categorySlug);
  }
  if (options.languageCode && options.languageCode !== "all") {
    where.push("LOWER(l.code) = LOWER(?)");
    params.push(options.languageCode);
  }
  if (options.featuredOnly) where.push("e.is_featured = 1");
  if (options.search && options.search.trim()) {
    const q = `%${options.search.trim()}%`;
    where.push(
      "(e.title LIKE ? OR e.subtitle LIKE ? OR e.description LIKE ? OR e.author LIKE ? OR e.book_code LIKE ? OR c.name LIKE ?)"
    );
    params.push(q, q, q, q, q, q);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const totalRow = await db.get<{ total: number }>(
    `SELECT COUNT(*) as total FROM ebooks e LEFT JOIN categories c ON c.id = e.category_id LEFT JOIN languages l ON l.id = e.language_id ${whereClause}`,
    ...params
  );
  const rows = await db.all<Record<string, unknown>>(
    `${BASE_SQLITE_EBOOK_SELECT} ${whereClause} ORDER BY e.is_featured DESC, e.created_at DESC, e.id DESC LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset
  );

  return {
    items: rows.map((r) =>
      mapEbookRow(r, settings.default_qr_image_path, options.includeAdminPdfMeta)
    ),
    total: Number(totalRow?.total ?? 0),
  };
}

export async function getEbookBySlug(
  slug: string,
  includeUnpublished = false
): Promise<EbookDTO | null> {
  if (!isDatabaseConfigured()) return null;

  if (isMongoConfigured()) {
    const db = await getOptionalMongoDb();
    if (!db) return null;
    const settings = await getStoreSettings();
    const filter: Record<string, unknown> = { slug };
    if (!includeUnpublished) filter.is_published = 1;
    const doc = await db.collection("ebooks").findOne(filter);
    if (!doc) return null;
    const hydrated = await hydrateMongoEbooks(
      [doc as unknown as Record<string, unknown>],
      settings.default_qr_image_path,
      includeUnpublished
    );
    return hydrated[0] ?? null;
  }

  const db = await getOptionalLocalSqliteDb();
  if (!db) return null;
  const settings = await getStoreSettings();
  const row = await db.get<Record<string, unknown>>(
    `${BASE_SQLITE_EBOOK_SELECT} WHERE e.slug = ? ${includeUnpublished ? "" : "AND e.is_published = 1"} LIMIT 1`,
    slug
  );
  if (!row) return null;
  return mapEbookRow(row, settings.default_qr_image_path, includeUnpublished);
}

export async function getEbookById(id: number, includeAdminMeta = false): Promise<EbookDTO | null> {
  if (!isDatabaseConfigured()) return null;

  if (isMongoConfigured()) {
    const db = await getOptionalMongoDb();
    if (!db) return null;
    const settings = await getStoreSettings();
    const doc = await db.collection("ebooks").findOne({ id });
    if (!doc) return null;
    const hydrated = await hydrateMongoEbooks(
      [doc as unknown as Record<string, unknown>],
      settings.default_qr_image_path,
      includeAdminMeta
    );
    return hydrated[0] ?? null;
  }

  const db = await getOptionalLocalSqliteDb();
  if (!db) return null;
  const settings = await getStoreSettings();
  const row = await db.get<Record<string, unknown>>(
    `${BASE_SQLITE_EBOOK_SELECT} WHERE e.id = ? LIMIT 1`,
    id
  );
  if (!row) return null;
  return mapEbookRow(row, settings.default_qr_image_path, includeAdminMeta);
}

export async function getRawEbookById(id: number): Promise<RawEbookRecord | null> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const doc = await db.collection("ebooks").findOne({ id });
    if (!doc) return null;
    return {
      id: Number(doc.id),
      book_code: String(doc.book_code),
      slug: String(doc.slug),
      title: String(doc.title),
      subtitle: String(doc.subtitle || ""),
      description: String(doc.description || ""),
      author: String(doc.author || ""),
      category_id: doc.category_id ? Number(doc.category_id) : null,
      language_id: doc.language_id ? Number(doc.language_id) : null,
      pricing_type: doc.pricing_type === "paid" ? "paid" : "free",
      price_inr: Number(doc.price_inr || 0),
      features: parseFeaturesValue(doc.features_json),
      preview_video_url: String(doc.preview_video_url || ""),
      cover_image_path: String(doc.cover_image_path || ""),
      poster_en_path: String(doc.poster_en_path || ""),
      poster_hi_path: String(doc.poster_hi_path || ""),
      poster_mr_path: String(doc.poster_mr_path || ""),
      pdf_storage_key: String(doc.pdf_storage_key || ""),
      pdf_original_name: String(doc.pdf_original_name || ""),
      pdf_size_bytes: Number(doc.pdf_size_bytes || 0),
      qr_image_path: String(doc.qr_image_path || ""),
      is_featured: Number(doc.is_featured || 0),
      is_published: Number(doc.is_published ?? 1),
      pages_count: doc.pages_count !== null && doc.pages_count !== undefined ? Number(doc.pages_count) : null,
      reading_time: String(doc.reading_time || ""),
      view_count: Number(doc.view_count || 0),
      created_at: String(doc.created_at),
      updated_at: String(doc.updated_at),
    };
  }

  const db = await getLocalSqliteDb();
  const row = await db.get<Record<string, unknown>>("SELECT * FROM ebooks WHERE id = ?", id);
  if (!row) return null;
  return {
    id: Number(row.id),
    book_code: String(row.book_code),
    slug: String(row.slug),
    title: String(row.title),
    subtitle: String(row.subtitle || ""),
    description: String(row.description || ""),
    author: String(row.author || ""),
    category_id: row.category_id ? Number(row.category_id) : null,
    language_id: row.language_id ? Number(row.language_id) : null,
    pricing_type: row.pricing_type === "paid" ? "paid" : "free",
    price_inr: Number(row.price_inr || 0),
    features: parseFeaturesValue(row.features_json),
    preview_video_url: String(row.preview_video_url || ""),
    cover_image_path: String(row.cover_image_path || ""),
    poster_en_path: String(row.poster_en_path || ""),
    poster_hi_path: String(row.poster_hi_path || ""),
    poster_mr_path: String(row.poster_mr_path || ""),
    pdf_storage_key: String(row.pdf_storage_key || ""),
    pdf_original_name: String(row.pdf_original_name || ""),
    pdf_size_bytes: Number(row.pdf_size_bytes || 0),
    qr_image_path: String(row.qr_image_path || ""),
    is_featured: Number(row.is_featured || 0),
    is_published: Number(row.is_published ?? 1),
    pages_count: row.pages_count !== null && row.pages_count !== undefined ? Number(row.pages_count) : null,
    reading_time: String(row.reading_time || ""),
    view_count: Number(row.view_count || 0),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function createEbook(data: {
  book_code: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  author: string;
  category_id: number | null;
  language_id: number | null;
  pricing_type: "free" | "paid";
  price_inr: number;
  features: string[];
  preview_video_url: string;
  cover_image_path: string;
  poster_en_path: string;
  poster_hi_path: string;
  poster_mr_path: string;
  pdf_storage_key: string;
  pdf_original_name: string;
  pdf_size_bytes: number;
  qr_image_path: string;
  is_featured: number;
  is_published: number;
  pages_count: number | null;
  reading_time: string;
}): Promise<EbookDTO | null> {
  const now = new Date().toISOString();
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const id = await getNextSequence(db, "ebooks");
    await db.collection("ebooks").insertOne({
      id,
      book_code: data.book_code,
      slug: data.slug,
      title: data.title,
      subtitle: data.subtitle,
      description: data.description,
      author: data.author,
      category_id: data.category_id,
      language_id: data.language_id,
      pricing_type: data.pricing_type,
      price_inr: data.price_inr,
      features_json: JSON.stringify(data.features),
      preview_video_url: data.preview_video_url,
      cover_image_path: data.cover_image_path,
      poster_en_path: data.poster_en_path,
      poster_hi_path: data.poster_hi_path,
      poster_mr_path: data.poster_mr_path,
      pdf_storage_key: data.pdf_storage_key,
      pdf_original_name: data.pdf_original_name,
      pdf_size_bytes: data.pdf_size_bytes,
      qr_image_path: data.qr_image_path,
      is_featured: data.is_featured,
      is_published: data.is_published,
      pages_count: data.pages_count,
      reading_time: data.reading_time,
      view_count: 0,
      created_at: now,
      updated_at: now,
    });
    return await getEbookById(id, true);
  }

  const db = await getLocalSqliteDb();
  const res = await db.run(
    `INSERT INTO ebooks (
      book_code, slug, title, subtitle, description, author,
      category_id, language_id, pricing_type, price_inr, features_json,
      preview_video_url, cover_image_path, poster_en_path, poster_hi_path, poster_mr_path,
      pdf_storage_key, pdf_original_name, pdf_size_bytes, qr_image_path,
      is_featured, is_published, pages_count, reading_time
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    data.book_code,
    data.slug,
    data.title,
    data.subtitle,
    data.description,
    data.author,
    data.category_id,
    data.language_id,
    data.pricing_type,
    data.price_inr,
    JSON.stringify(data.features),
    data.preview_video_url,
    data.cover_image_path,
    data.poster_en_path,
    data.poster_hi_path,
    data.poster_mr_path,
    data.pdf_storage_key,
    data.pdf_original_name,
    data.pdf_size_bytes,
    data.qr_image_path,
    data.is_featured,
    data.is_published,
    data.pages_count,
    data.reading_time
  );
  return await getEbookById(Number(res.lastInsertRowid), true);
}

export async function updateEbookById(
  bookId: number,
  fields: Partial<{
    slug: string;
    title: string;
    subtitle: string;
    description: string;
    author: string;
    category_id: number | null;
    language_id: number | null;
    pricing_type: "free" | "paid";
    price_inr: number;
    features: string[];
    preview_video_url: string;
    cover_image_path: string;
    poster_en_path: string;
    poster_hi_path: string;
    poster_mr_path: string;
    pdf_storage_key: string;
    pdf_original_name: string;
    pdf_size_bytes: number;
    qr_image_path: string;
    is_featured: number;
    is_published: number;
    pages_count: number | null;
    reading_time: string;
  }>
): Promise<EbookDTO | null> {
  const now = new Date().toISOString();
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const setDoc: Record<string, unknown> = { updated_at: now };
    for (const [k, v] of Object.entries(fields)) {
      if (v === undefined) continue;
      if (k === "features") {
        setDoc.features_json = JSON.stringify(v);
      } else {
        setDoc[k] = v;
      }
    }
    await db.collection("ebooks").updateOne({ id: bookId }, { $set: setDoc });
    return await getEbookById(bookId, true);
  }

  const db = await getLocalSqliteDb();
  const updates: string[] = [];
  const values: (string | number | null)[] = [];
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) continue;
    if (k === "features") {
      updates.push("features_json = ?");
      values.push(JSON.stringify(v));
    } else {
      updates.push(`${k} = ?`);
      values.push(v as string | number | null);
    }
  }
  if (updates.length > 0) {
    updates.push("updated_at = datetime('now')");
    await db.run(`UPDATE ebooks SET ${updates.join(", ")} WHERE id = ?`, ...values, bookId);
  }
  return await getEbookById(bookId, true);
}

export async function deleteEbookById(bookId: number): Promise<void> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    await db.collection("ebooks").deleteOne({ id: bookId });
    await db.collection("orders").deleteMany({ ebook_id: bookId });
    await db.collection("download_tokens").deleteMany({ ebook_id: bookId });
    return;
  }
  const db = await getLocalSqliteDb();
  await db.run("DELETE FROM ebooks WHERE id = ?", bookId);
}

export async function incrementEbookViewCount(bookId: number): Promise<void> {
  if (isMongoConfigured()) {
    const db = await getOptionalMongoDb();
    if (!db) return;
    await db.collection("ebooks").updateOne({ id: bookId }, { $inc: { view_count: 1 } });
    return;
  }
  const db = await getOptionalLocalSqliteDb();
  if (!db) return;
  await db.run("UPDATE ebooks SET view_count = view_count + 1 WHERE id = ?", bookId);
}

export async function getRelatedEbooks(ebook: EbookDTO, limit = 4): Promise<EbookDTO[]> {
  if (!isDatabaseConfigured()) return [];

  if (isMongoConfigured()) {
    const db = await getOptionalMongoDb();
    if (!db) return [];
    const settings = await getStoreSettings();
    const docs = await db
      .collection("ebooks")
      .find({ is_published: 1, id: { $ne: ebook.id } })
      .sort({ is_featured: -1, created_at: -1 })
      .limit(40)
      .toArray();
    docs.sort((a, b) => {
      const aCat = Number(a.category_id) === ebook.category_id ? 0 : 1;
      const bCat = Number(b.category_id) === ebook.category_id ? 0 : 1;
      if (aCat !== bCat) return aCat - bCat;
      const aLang = Number(a.language_id) === ebook.language_id ? 0 : 1;
      const bLang = Number(b.language_id) === ebook.language_id ? 0 : 1;
      return aLang - bLang;
    });
    return await hydrateMongoEbooks(
      docs.slice(0, limit) as unknown as Record<string, unknown>[],
      settings.default_qr_image_path,
      false
    );
  }

  const db = await getOptionalLocalSqliteDb();
  if (!db) return [];
  const settings = await getStoreSettings();
  const rows = await db.all<Record<string, unknown>>(
    `
    ${BASE_SQLITE_EBOOK_SELECT}
    WHERE e.is_published = 1 AND e.id != ?
    ORDER BY
      CASE WHEN e.category_id = ? THEN 0 ELSE 1 END,
      CASE WHEN e.language_id = ? THEN 0 ELSE 1 END,
      e.is_featured DESC,
      e.created_at DESC
    LIMIT ?
    `,
    ebook.id,
    ebook.category_id ?? -1,
    ebook.language_id ?? -1,
    limit
  );
  return rows.map((r) => mapEbookRow(r, settings.default_qr_image_path, false));
}

export async function listCategories(includeInactive = false): Promise<CategoryDTO[]> {
  if (!isDatabaseConfigured()) return [];

  if (isMongoConfigured()) {
    const db = await getOptionalMongoDb();
    if (!db) return [];
    const filter = includeInactive ? {} : { is_active: 1 };
    const [cats, publishedBooks] = await Promise.all([
      db.collection("categories").find(filter).sort({ sort_order: 1, name: 1 }).toArray(),
      db
        .collection("ebooks")
        .find({ is_published: 1 })
        .project({ category_id: 1 })
        .toArray(),
    ]);
    const counts = new Map<number, number>();
    for (const b of publishedBooks) {
      if (b.category_id) {
        const cid = Number(b.category_id);
        counts.set(cid, (counts.get(cid) ?? 0) + 1);
      }
    }
    return cats.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      slug: String(r.slug),
      description: String(r.description || ""),
      sort_order: Number(r.sort_order || 0),
      is_active: Number(r.is_active ?? 1),
      book_count: counts.get(Number(r.id)) ?? 0,
    }));
  }

  const db = await getOptionalLocalSqliteDb();
  if (!db) return [];
  const where = includeInactive ? "" : "WHERE c.is_active = 1";
  const rows = await db.all<Record<string, unknown>>(
    `SELECT c.*, COUNT(CASE WHEN e.is_published = 1 THEN 1 END) as book_count
     FROM categories c
     LEFT JOIN ebooks e ON e.category_id = c.id
     ${where}
     GROUP BY c.id
     ORDER BY c.sort_order ASC, c.name ASC`
  );
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    slug: String(r.slug),
    description: String(r.description || ""),
    sort_order: Number(r.sort_order || 0),
    is_active: Number(r.is_active ?? 1),
    book_count: Number(r.book_count || 0),
  }));
}

export async function listLanguages(includeInactive = false): Promise<LanguageDTO[]> {
  if (!isDatabaseConfigured()) return DEFAULT_FALLBACK_LANGUAGES;

  if (isMongoConfigured()) {
    const db = await getOptionalMongoDb();
    if (!db) return DEFAULT_FALLBACK_LANGUAGES;
    const filter = includeInactive ? {} : { is_active: 1 };
    const [langs, publishedBooks] = await Promise.all([
      db.collection("languages").find(filter).sort({ sort_order: 1, name: 1 }).toArray(),
      db
        .collection("ebooks")
        .find({ is_published: 1 })
        .project({ language_id: 1 })
        .toArray(),
    ]);
    const counts = new Map<number, number>();
    for (const b of publishedBooks) {
      if (b.language_id) {
        const lid = Number(b.language_id);
        counts.set(lid, (counts.get(lid) ?? 0) + 1);
      }
    }
    return langs.map((r) => ({
      id: Number(r.id),
      code: String(r.code),
      name: String(r.name),
      native_name: String(r.native_name),
      sort_order: Number(r.sort_order || 0),
      is_active: Number(r.is_active ?? 1),
      book_count: counts.get(Number(r.id)) ?? 0,
    }));
  }

  const db = await getOptionalLocalSqliteDb();
  if (!db) return DEFAULT_FALLBACK_LANGUAGES;
  const where = includeInactive ? "" : "WHERE l.is_active = 1";
  const rows = await db.all<Record<string, unknown>>(
    `SELECT l.*, COUNT(CASE WHEN e.is_published = 1 THEN 1 END) as book_count
     FROM languages l
     LEFT JOIN ebooks e ON e.language_id = l.id
     ${where}
     GROUP BY l.id
     ORDER BY l.sort_order ASC, l.name ASC`
  );
  return rows.map((r) => ({
    id: Number(r.id),
    code: String(r.code),
    name: String(r.name),
    native_name: String(r.native_name),
    sort_order: Number(r.sort_order || 0),
    is_active: Number(r.is_active ?? 1),
    book_count: Number(r.book_count || 0),
  }));
}

export async function createCategory(name: string, description: string): Promise<void> {
  const slug = slugify(name);
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const id = await getNextSequence(db, "categories");
    await db.collection("categories").insertOne({
      id,
      name,
      slug,
      description,
      sort_order: 10,
      is_active: 1,
      created_at: new Date().toISOString(),
    });
    return;
  }
  const db = await getLocalSqliteDb();
  await db.run(
    "INSERT INTO categories (name, slug, description, sort_order) VALUES (?, ?, ?, 10)",
    name,
    slug,
    description
  );
}

export async function updateCategory(params: {
  id: number;
  isActive?: boolean;
  name?: string;
  description?: string;
}): Promise<void> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const setDoc: Record<string, unknown> = {};
    if (typeof params.isActive === "boolean") setDoc.is_active = params.isActive ? 1 : 0;
    if (typeof params.name === "string" && params.name.trim()) {
      setDoc.name = params.name.trim();
      setDoc.description = String(params.description || "").trim();
    }
    if (Object.keys(setDoc).length > 0) {
      await db.collection("categories").updateOne({ id: params.id }, { $set: setDoc });
    }
    return;
  }
  const db = await getLocalSqliteDb();
  if (typeof params.isActive === "boolean") {
    await db.run("UPDATE categories SET is_active = ? WHERE id = ?", params.isActive ? 1 : 0, params.id);
  }
  if (typeof params.name === "string" && params.name.trim()) {
    await db.run(
      "UPDATE categories SET name = ?, description = ? WHERE id = ?",
      params.name.trim(),
      String(params.description || "").trim(),
      params.id
    );
  }
}

export async function deleteCategory(id: number): Promise<void> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    await db.collection("categories").deleteOne({ id });
    await db.collection("ebooks").updateMany({ category_id: id }, { $set: { category_id: null } });
    return;
  }
  const db = await getLocalSqliteDb();
  await db.run("DELETE FROM categories WHERE id = ?", id);
}

export async function createLanguage(name: string, code: string, nativeName: string): Promise<void> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const id = await getNextSequence(db, "languages");
    await db.collection("languages").insertOne({
      id,
      code,
      name,
      native_name: nativeName,
      sort_order: 10,
      is_active: 1,
      created_at: new Date().toISOString(),
    });
    return;
  }
  const db = await getLocalSqliteDb();
  await db.run(
    "INSERT INTO languages (code, name, native_name, sort_order) VALUES (?, ?, ?, 10)",
    code,
    name,
    nativeName
  );
}

export async function updateLanguage(params: {
  id: number;
  isActive?: boolean;
  name?: string;
  nativeName?: string;
}): Promise<void> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const setDoc: Record<string, unknown> = {};
    if (typeof params.isActive === "boolean") setDoc.is_active = params.isActive ? 1 : 0;
    if (typeof params.name === "string" && params.name.trim()) {
      setDoc.name = params.name.trim();
      setDoc.native_name = String(params.nativeName || params.name).trim();
    }
    if (Object.keys(setDoc).length > 0) {
      await db.collection("languages").updateOne({ id: params.id }, { $set: setDoc });
    }
    return;
  }
  const db = await getLocalSqliteDb();
  if (typeof params.isActive === "boolean") {
    await db.run("UPDATE languages SET is_active = ? WHERE id = ?", params.isActive ? 1 : 0, params.id);
  }
  if (typeof params.name === "string" && params.name.trim()) {
    await db.run(
      "UPDATE languages SET name = ?, native_name = ? WHERE id = ?",
      params.name.trim(),
      String(params.nativeName || params.name).trim(),
      params.id
    );
  }
}

export async function deleteLanguage(id: number): Promise<void> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    await db.collection("languages").deleteOne({ id });
    await db.collection("ebooks").updateMany({ language_id: id }, { $set: { language_id: null } });
    return;
  }
  const db = await getLocalSqliteDb();
  await db.run("DELETE FROM languages WHERE id = ?", id);
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return base || `ebook-${Date.now()}`;
}

export async function ensureUniqueSlug(desired: string, excludeId?: number): Promise<string> {
  const base = slugify(desired);
  let candidate = base;
  let counter = 2;

  if (isMongoConfigured()) {
    const db = await getMongoDb();
    while (true) {
      const filter: Record<string, unknown> = { slug: candidate };
      if (excludeId) filter.id = { $ne: excludeId };
      const existing = await db.collection("ebooks").findOne(filter, { projection: { id: 1 } });
      if (!existing) return candidate;
      candidate = `${base}-${counter}`;
      counter += 1;
    }
  }

  const db = await getLocalSqliteDb();
  while (true) {
    const row = excludeId
      ? await db.get<{ id: number }>(
          "SELECT id FROM ebooks WHERE slug = ? AND id != ?",
          candidate,
          excludeId
        )
      : await db.get<{ id: number }>("SELECT id FROM ebooks WHERE slug = ?", candidate);
    if (!row) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}

export async function generateNextBookCode(): Promise<string> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const top = await db
      .collection("ebooks")
      .find({})
      .sort({ id: -1 })
      .limit(1)
      .project({ id: 1 })
      .toArray();
    let num = Number(top[0]?.id ?? 0) + 1001;
    while (true) {
      const code = `SRD-${num}`;
      const existing = await db
        .collection("ebooks")
        .findOne({ book_code: code }, { projection: { id: 1 } });
      if (!existing) return code;
      num += 1;
    }
  }

  const db = await getLocalSqliteDb();
  const row = await db.get<{ max_id: number | null }>("SELECT MAX(id) as max_id FROM ebooks");
  let num = Number(row?.max_id ?? 0) + 1001;
  while (true) {
    const code = `SRD-${num}`;
    const existing = await db.get<{ id: number }>(
      "SELECT id FROM ebooks WHERE book_code = ?",
      code
    );
    if (!existing) return code;
    num += 1;
  }
}

export function buildOrderWhatsAppUrl(params: {
  whatsappUrl: string;
  bookTitle: string;
  bookCode: string;
  priceInr: number;
  orderCode?: string;
  customerName?: string;
  paymentReference?: string;
}): string {
  const base = params.whatsappUrl || "https://wa.me/919860726613";
  const lines = [
    `Namaste ShriRam Digital Team!`,
    `I want to confirm my eBook order:`,
    `• eBook Title: ${params.bookTitle}`,
    `• Book ID: ${params.bookCode}`,
    `• Displayed Price: ${formatINR(params.priceInr)}`,
  ];
  if (params.orderCode) lines.push(`• Order Reference: ${params.orderCode}`);
  if (params.customerName) lines.push(`• Name: ${params.customerName}`);
  if (params.paymentReference) lines.push(`• UPI Ref / Note: ${params.paymentReference}`);
  lines.push(`Please verify my payment and share the secure eBook download link.`);
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}text=${encodeURIComponent(lines.join("\n"))}`;
}
