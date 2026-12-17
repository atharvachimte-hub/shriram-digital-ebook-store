import { getDb } from "./db";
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

export function getStoreSettings(): StoreSettings {
  const db = getDb();
  const rows = db.prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return {
    brand_name: map.brand_name || "ShriRam Digital",
    tagline: map.tagline || "Business Growth | AI | Digital Tools",
    contact_whatsapp: map.contact_whatsapp || "+91 9860726613",
    whatsapp_url: map.whatsapp_url || "https://wa.me/919860726613",
    contact_email: map.contact_email || "",
    business_location: map.business_location || "India",
    whatsapp_community_url: map.whatsapp_community_url || "",
    default_qr_image_path: map.default_qr_image_path || "",
    payment_instructions: map.payment_instructions || "",
    download_token_ttl_hours: map.download_token_ttl_hours || "72",
    download_max_uses: map.download_max_uses || "5",
  };
}

function mapEbookRow(
  row: Record<string, unknown>,
  defaultQrPath: string,
  includeAdminPdfMeta = false
): EbookDTO {
  let features: string[] = [];
  try {
    const parsed = JSON.parse(String(row.features_json || "[]"));
    if (Array.isArray(parsed)) {
      features = parsed.map((x) => String(x)).filter(Boolean);
    }
  } catch {
    features = [];
  }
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
    pages_count: row.pages_count !== null && row.pages_count !== undefined ? Number(row.pages_count) : null,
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

const BASE_EBOOK_SELECT = `
  SELECT e.*,
         c.name as category_name, c.slug as category_slug,
         l.code as language_code, l.name as language_name, l.native_name as language_native_name
  FROM ebooks e
  LEFT JOIN categories c ON c.id = e.category_id
  LEFT JOIN languages l ON l.id = e.language_id
`;

export function listEbooks(options: {
  includeUnpublished?: boolean;
  pricingType?: "free" | "paid" | "all";
  categorySlug?: string;
  languageCode?: string;
  search?: string;
  featuredOnly?: boolean;
  limit?: number;
  offset?: number;
  includeAdminPdfMeta?: boolean;
} = {}): { items: EbookDTO[]; total: number } {
  const db = getDb();
  const settings = getStoreSettings();

  const where: string[] = [];
  const params: (string | number)[] = [];

  if (!options.includeUnpublished) {
    where.push("e.is_published = 1");
  }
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
  if (options.featuredOnly) {
    where.push("e.is_featured = 1");
  }
  if (options.search && options.search.trim()) {
    const q = `%${options.search.trim()}%`;
    where.push(
      "(e.title LIKE ? OR e.subtitle LIKE ? OR e.description LIKE ? OR e.author LIKE ? OR e.book_code LIKE ? OR c.name LIKE ?)"
    );
    params.push(q, q, q, q, q, q);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  const countSql = `
    SELECT COUNT(*) as total
    FROM ebooks e
    LEFT JOIN categories c ON c.id = e.category_id
    LEFT JOIN languages l ON l.id = e.language_id
    ${whereClause}
  `;
  const totalRow = db.prepare(countSql).get(...params) as { total: number };

  const limit = Math.min(Math.max(1, options.limit ?? 100), 500);
  const offset = Math.max(0, options.offset ?? 0);

  const listSql = `
    ${BASE_EBOOK_SELECT}
    ${whereClause}
    ORDER BY e.is_featured DESC, e.created_at DESC, e.id DESC
    LIMIT ? OFFSET ?
  `;
  const rows = db.prepare(listSql).all(...params, limit, offset) as Record<string, unknown>[];

  return {
    items: rows.map((r) => mapEbookRow(r, settings.default_qr_image_path, options.includeAdminPdfMeta)),
    total: totalRow.total,
  };
}

export function getEbookBySlug(slug: string, includeUnpublished = false): EbookDTO | null {
  const db = getDb();
  const settings = getStoreSettings();
  const sql = `
    ${BASE_EBOOK_SELECT}
    WHERE e.slug = ? ${includeUnpublished ? "" : "AND e.is_published = 1"}
    LIMIT 1
  `;
  const row = db.prepare(sql).get(slug) as Record<string, unknown> | undefined;
  if (!row) return null;
  return mapEbookRow(row, settings.default_qr_image_path, includeUnpublished);
}

export function getEbookById(id: number, includeAdminMeta = false): EbookDTO | null {
  const db = getDb();
  const settings = getStoreSettings();
  const row = db.prepare(`${BASE_EBOOK_SELECT} WHERE e.id = ? LIMIT 1`).get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  return mapEbookRow(row, settings.default_qr_image_path, includeAdminMeta);
}

export function getRelatedEbooks(ebook: EbookDTO, limit = 4): EbookDTO[] {
  const db = getDb();
  const settings = getStoreSettings();
  const rows = db
    .prepare(
      `
      ${BASE_EBOOK_SELECT}
      WHERE e.is_published = 1 AND e.id != ?
      ORDER BY
        CASE WHEN e.category_id = ? THEN 0 ELSE 1 END,
        CASE WHEN e.language_id = ? THEN 0 ELSE 1 END,
        e.is_featured DESC,
        e.created_at DESC
      LIMIT ?
      `
    )
    .all(ebook.id, ebook.category_id ?? -1, ebook.language_id ?? -1, limit) as Record<string, unknown>[];
  return rows.map((r) => mapEbookRow(r, settings.default_qr_image_path, false));
}

export function listCategories(includeInactive = false): CategoryDTO[] {
  const db = getDb();
  const where = includeInactive ? "" : "WHERE c.is_active = 1";
  const rows = db
    .prepare(
      `SELECT c.*, COUNT(CASE WHEN e.is_published = 1 THEN 1 END) as book_count
       FROM categories c
       LEFT JOIN ebooks e ON e.category_id = c.id
       ${where}
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.name ASC`
    )
    .all() as Record<string, unknown>[];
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

export function listLanguages(includeInactive = false): LanguageDTO[] {
  const db = getDb();
  const where = includeInactive ? "" : "WHERE l.is_active = 1";
  const rows = db
    .prepare(
      `SELECT l.*, COUNT(CASE WHEN e.is_published = 1 THEN 1 END) as book_count
       FROM languages l
       LEFT JOIN ebooks e ON e.language_id = l.id
       ${where}
       GROUP BY l.id
       ORDER BY l.sort_order ASC, l.name ASC`
    )
    .all() as Record<string, unknown>[];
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

export function ensureUniqueSlug(desired: string, excludeId?: number): string {
  const db = getDb();
  const base = slugify(desired);
  let candidate = base;
  let counter = 2;
  while (true) {
    const row = excludeId
      ? (db.prepare("SELECT id FROM ebooks WHERE slug = ? AND id != ?").get(candidate, excludeId) as
          | { id: number }
          | undefined)
      : (db.prepare("SELECT id FROM ebooks WHERE slug = ?").get(candidate) as { id: number } | undefined);
    if (!row) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}

export function generateNextBookCode(): string {
  const db = getDb();
  const row = db.prepare("SELECT MAX(id) as max_id FROM ebooks").get() as { max_id: number | null };
  let num = (row.max_id ?? 0) + 1001;
  while (true) {
    const code = `SRD-${num}`;
    const existing = db.prepare("SELECT id FROM ebooks WHERE book_code = ?").get(code) as
      | { id: number }
      | undefined;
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
