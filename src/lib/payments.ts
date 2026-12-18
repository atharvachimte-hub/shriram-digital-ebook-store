import crypto from "node:crypto";
import { getStoreSettings } from "./catalog";
import { getLocalSqliteDb, getOptionalLocalSqliteDb, isDatabaseConfigured } from "./db";
import { getMongoDb, getNextSequence, getOptionalMongoDb, isMongoConfigured } from "./mongodb";

export interface PaymentGatewayAdapter {
  readonly id: string;
  readonly displayName: string;
  readonly requiresManualVerification: boolean;
}

export const ManualQrPaymentAdapter: PaymentGatewayAdapter = {
  id: "manual_upi_qr",
  displayName: "Manual UPI QR & WhatsApp Verification",
  requiresManualVerification: true,
};

export function getActivePaymentAdapter(): PaymentGatewayAdapter {
  return ManualQrPaymentAdapter;
}

export function hashDownloadToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export interface StoredOrderRecord {
  id: number;
  order_code: string;
  ebook_id: number;
  book_code_snapshot: string;
  book_title_snapshot: string;
  amount_inr: number;
  customer_name: string;
  customer_whatsapp: string;
  customer_email: string;
  consent_accepted: number;
  consent_at: string;
  payment_method: string;
  payment_reference: string;
  status: string;
  admin_notes: string;
  verified_at: string | null;
  verified_by_admin_id: number | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
  ebook_slug?: string;
  has_pdf?: number;
  active_tokens?: number;
}

export async function createPaidOrder(params: {
  orderCode: string;
  ebookId: number;
  bookCodeSnapshot: string;
  bookTitleSnapshot: string;
  amountInr: number;
  customerName: string;
  customerWhatsapp: string;
  customerEmail: string;
  consentAt: string;
  paymentMethod: string;
  paymentReference: string;
}): Promise<void> {
  const now = new Date().toISOString();
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const id = await getNextSequence(db, "orders");
    await db.collection("orders").insertOne({
      id,
      order_code: params.orderCode,
      ebook_id: params.ebookId,
      book_code_snapshot: params.bookCodeSnapshot,
      book_title_snapshot: params.bookTitleSnapshot,
      amount_inr: params.amountInr,
      customer_name: params.customerName,
      customer_whatsapp: params.customerWhatsapp,
      customer_email: params.customerEmail,
      consent_accepted: 1,
      consent_at: params.consentAt,
      payment_method: params.paymentMethod,
      payment_reference: params.paymentReference,
      status: "Pending",
      admin_notes: "",
      verified_at: null,
      verified_by_admin_id: null,
      delivered_at: null,
      created_at: now,
      updated_at: now,
    });
    return;
  }

  const db = await getLocalSqliteDb();
  await db.run(
    `INSERT INTO orders (
      order_code, ebook_id, book_code_snapshot, book_title_snapshot, amount_inr,
      customer_name, customer_whatsapp, customer_email, consent_accepted, consent_at,
      payment_method, payment_reference, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 'Pending')`,
    params.orderCode,
    params.ebookId,
    params.bookCodeSnapshot,
    params.bookTitleSnapshot,
    params.amountInr,
    params.customerName,
    params.customerWhatsapp,
    params.customerEmail,
    params.consentAt,
    params.paymentMethod,
    params.paymentReference
  );
}

export async function listOrders(statusFilter = "all"): Promise<StoredOrderRecord[]> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const filter = statusFilter !== "all" ? { status: statusFilter } : {};
    const docs = await db
      .collection("orders")
      .find(filter)
      .sort({ id: -1 })
      .limit(300)
      .toArray();
    if (docs.length === 0) return [];

    const ebookIds = Array.from(new Set(docs.map((d) => Number(d.ebook_id))));
    const orderIds = docs.map((d) => Number(d.id));
    const nowIso = new Date().toISOString();

    const [ebooks, tokens] = await Promise.all([
      db
        .collection("ebooks")
        .find({ id: { $in: ebookIds } })
        .project({ id: 1, slug: 1, pdf_storage_key: 1 })
        .toArray(),
      db
        .collection("download_tokens")
        .find({
          order_id: { $in: orderIds },
          revoked: 0,
          expires_at: { $gt: nowIso },
        })
        .toArray(),
    ]);

    const ebookMap = new Map<number, { slug: string; has_pdf: number }>();
    for (const e of ebooks) {
      ebookMap.set(Number(e.id), {
        slug: String(e.slug || ""),
        has_pdf: e.pdf_storage_key ? 1 : 0,
      });
    }

    const tokenCountMap = new Map<number, number>();
    for (const t of tokens) {
      if (Number(t.download_count) < Number(t.max_downloads)) {
        const oid = Number(t.order_id);
        tokenCountMap.set(oid, (tokenCountMap.get(oid) ?? 0) + 1);
      }
    }

    return docs.map((d) => {
      const eb = ebookMap.get(Number(d.ebook_id));
      return {
        id: Number(d.id),
        order_code: String(d.order_code),
        ebook_id: Number(d.ebook_id),
        book_code_snapshot: String(d.book_code_snapshot),
        book_title_snapshot: String(d.book_title_snapshot),
        amount_inr: Number(d.amount_inr || 0),
        customer_name: String(d.customer_name),
        customer_whatsapp: String(d.customer_whatsapp),
        customer_email: String(d.customer_email || ""),
        consent_accepted: Number(d.consent_accepted ?? 1),
        consent_at: String(d.consent_at),
        payment_method: String(d.payment_method || "manual_upi_qr"),
        payment_reference: String(d.payment_reference || ""),
        status: String(d.status),
        admin_notes: String(d.admin_notes || ""),
        verified_at: d.verified_at ? String(d.verified_at) : null,
        verified_by_admin_id: d.verified_by_admin_id ? Number(d.verified_by_admin_id) : null,
        delivered_at: d.delivered_at ? String(d.delivered_at) : null,
        created_at: String(d.created_at),
        updated_at: String(d.updated_at),
        ebook_slug: eb?.slug || "",
        has_pdf: eb?.has_pdf ?? 0,
        active_tokens: tokenCountMap.get(Number(d.id)) ?? 0,
      };
    });
  }

  const db = await getLocalSqliteDb();
  if (statusFilter !== "all") {
    return await db.all<StoredOrderRecord>(
      `SELECT o.*,
              e.slug as ebook_slug,
              CASE WHEN e.pdf_storage_key != '' THEN 1 ELSE 0 END as has_pdf,
              (SELECT COUNT(*) FROM download_tokens dt
               WHERE dt.order_id = o.id AND dt.revoked = 0 AND datetime(dt.expires_at) > datetime('now') AND dt.download_count < dt.max_downloads) as active_tokens
       FROM orders o
       LEFT JOIN ebooks e ON e.id = o.ebook_id
       WHERE o.status = ?
       ORDER BY o.id DESC
       LIMIT 300`,
      statusFilter
    );
  }
  return await db.all<StoredOrderRecord>(
    `SELECT o.*,
            e.slug as ebook_slug,
            CASE WHEN e.pdf_storage_key != '' THEN 1 ELSE 0 END as has_pdf,
            (SELECT COUNT(*) FROM download_tokens dt
             WHERE dt.order_id = o.id AND dt.revoked = 0 AND datetime(dt.expires_at) > datetime('now') AND dt.download_count < dt.max_downloads) as active_tokens
     FROM orders o
     LEFT JOIN ebooks e ON e.id = o.ebook_id
     ORDER BY o.id DESC
     LIMIT 300`
  );
}

export async function getOrderById(orderId: number): Promise<StoredOrderRecord | null> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const d = await db.collection("orders").findOne({ id: orderId });
    if (!d) return null;
    return {
      id: Number(d.id),
      order_code: String(d.order_code),
      ebook_id: Number(d.ebook_id),
      book_code_snapshot: String(d.book_code_snapshot),
      book_title_snapshot: String(d.book_title_snapshot),
      amount_inr: Number(d.amount_inr || 0),
      customer_name: String(d.customer_name),
      customer_whatsapp: String(d.customer_whatsapp),
      customer_email: String(d.customer_email || ""),
      consent_accepted: Number(d.consent_accepted ?? 1),
      consent_at: String(d.consent_at),
      payment_method: String(d.payment_method || "manual_upi_qr"),
      payment_reference: String(d.payment_reference || ""),
      status: String(d.status),
      admin_notes: String(d.admin_notes || ""),
      verified_at: d.verified_at ? String(d.verified_at) : null,
      verified_by_admin_id: d.verified_by_admin_id ? Number(d.verified_by_admin_id) : null,
      delivered_at: d.delivered_at ? String(d.delivered_at) : null,
      created_at: String(d.created_at),
      updated_at: String(d.updated_at),
    };
  }
  const db = await getLocalSqliteDb();
  const row = await db.get<StoredOrderRecord>("SELECT * FROM orders WHERE id = ?", orderId);
  return row ?? null;
}

export async function updateOrderRecord(params: {
  orderId: number;
  status: string;
  adminNotes: string;
  verifiedAt: string | null;
  verifiedByAdminId: number | null;
  deliveredAt: string | null;
  revokeTokens: boolean;
}): Promise<StoredOrderRecord | null> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    if (params.revokeTokens) {
      await db
        .collection("download_tokens")
        .updateMany({ order_id: params.orderId }, { $set: { revoked: 1 } });
    }
    await db.collection("orders").updateOne(
      { id: params.orderId },
      {
        $set: {
          status: params.status,
          admin_notes: params.adminNotes,
          verified_at: params.verifiedAt,
          verified_by_admin_id: params.verifiedByAdminId,
          delivered_at: params.deliveredAt,
          updated_at: new Date().toISOString(),
        },
      }
    );
    return await getOrderById(params.orderId);
  }

  const db = await getLocalSqliteDb();
  if (params.revokeTokens) {
    await db.run("UPDATE download_tokens SET revoked = 1 WHERE order_id = ?", params.orderId);
  }
  await db.run(
    `UPDATE orders SET
      status = ?, admin_notes = ?, verified_at = ?, verified_by_admin_id = ?, delivered_at = ?,
      updated_at = datetime('now')
     WHERE id = ?`,
    params.status,
    params.adminNotes,
    params.verifiedAt,
    params.verifiedByAdminId,
    params.deliveredAt,
    params.orderId
  );
  return await getOrderById(params.orderId);
}

export async function generateExpiringDownloadToken(params: {
  orderId: number;
  ebookId: number;
  ttlHours?: number;
  maxDownloads?: number;
}): Promise<{ rawToken: string; expiresAt: string; maxDownloads: number }> {
  const settings = await getStoreSettings();
  const ttlHours = params.ttlHours ?? Math.max(1, Number(settings.download_token_ttl_hours || 72));
  const maxDownloads = params.maxDownloads ?? Math.max(1, Number(settings.download_max_uses || 5));

  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashDownloadToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString();

  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const id = await getNextSequence(db, "download_tokens");
    await db
      .collection("download_tokens")
      .updateMany({ order_id: params.orderId, revoked: 0 }, { $set: { revoked: 1 } });
    await db.collection("download_tokens").insertOne({
      id,
      token_hash: tokenHash,
      order_id: params.orderId,
      ebook_id: params.ebookId,
      expires_at: expiresAt,
      max_downloads: maxDownloads,
      download_count: 0,
      revoked: 0,
      created_at: new Date().toISOString(),
      last_downloaded_at: null,
    });
    return { rawToken, expiresAt, maxDownloads };
  }

  const db = await getLocalSqliteDb();
  await db.run(
    "UPDATE download_tokens SET revoked = 1 WHERE order_id = ? AND revoked = 0",
    params.orderId
  );
  await db.run(
    `INSERT INTO download_tokens (token_hash, order_id, ebook_id, expires_at, max_downloads, download_count, revoked)
     VALUES (?, ?, ?, ?, ?, 0, 0)`,
    tokenHash,
    params.orderId,
    params.ebookId,
    expiresAt,
    maxDownloads
  );

  return { rawToken, expiresAt, maxDownloads };
}

export async function validateAndConsumeDownloadToken(rawToken: string): Promise<
  | {
      ok: true;
      pdfStorageKey: string;
      originalName: string;
      bookTitle: string;
      remainingDownloads: number;
      expiresAt: string;
    }
  | {
      ok: false;
      reason: string;
      statusCode: number;
    }
> {
  const tokenHash = hashDownloadToken(rawToken);

  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const tokenDoc = await db.collection("download_tokens").findOne({ token_hash: tokenHash });
    if (!tokenDoc) {
      return { ok: false, reason: "Invalid or unknown download link.", statusCode: 404 };
    }
    if (Number(tokenDoc.revoked) === 1) {
      return { ok: false, reason: "This download link has been revoked.", statusCode: 403 };
    }

    const [orderDoc, ebookDoc] = await Promise.all([
      db.collection("orders").findOne({ id: Number(tokenDoc.order_id) }),
      db.collection("ebooks").findOne({ id: Number(tokenDoc.ebook_id) }),
    ]);

    if (
      !orderDoc ||
      (orderDoc.status !== "Payment Verified" && orderDoc.status !== "Delivered")
    ) {
      return {
        ok: false,
        reason: "Payment has not been verified by an administrator yet.",
        statusCode: 403,
      };
    }
    if (new Date(String(tokenDoc.expires_at)).getTime() < Date.now()) {
      return { ok: false, reason: "This download link has expired.", statusCode: 410 };
    }
    if (Number(tokenDoc.download_count) >= Number(tokenDoc.max_downloads)) {
      return { ok: false, reason: "Download limit reached for this link.", statusCode: 410 };
    }
    if (!ebookDoc?.pdf_storage_key) {
      return { ok: false, reason: "No PDF file is attached to this eBook yet.", statusCode: 404 };
    }

    const updated = await db.collection("download_tokens").findOneAndUpdate(
      {
        token_hash: tokenHash,
        revoked: 0,
        $expr: { $lt: ["$download_count", "$max_downloads"] },
      },
      {
        $inc: { download_count: 1 },
        $set: { last_downloaded_at: new Date().toISOString() },
      },
      { returnDocument: "after" }
    );

    if (!updated) {
      return { ok: false, reason: "Download limit reached or link revoked.", statusCode: 410 };
    }

    return {
      ok: true,
      pdfStorageKey: String(ebookDoc.pdf_storage_key),
      originalName: String(ebookDoc.pdf_original_name || `${ebookDoc.title}.pdf`),
      bookTitle: String(ebookDoc.title),
      remainingDownloads: Number(updated.max_downloads) - Number(updated.download_count),
      expiresAt: String(updated.expires_at),
    };
  }

  const db = await getLocalSqliteDb();
  const row = await db.get<{
    token_id: number;
    expires_at: string;
    max_downloads: number;
    download_count: number;
    revoked: number;
    order_status: string;
    book_title: string;
    pdf_storage_key: string;
    pdf_original_name: string;
  }>(
    `SELECT dt.id as token_id, dt.expires_at, dt.max_downloads, dt.download_count, dt.revoked,
            o.status as order_status,
            e.title as book_title, e.pdf_storage_key, e.pdf_original_name
     FROM download_tokens dt
     JOIN orders o ON o.id = dt.order_id
     JOIN ebooks e ON e.id = dt.ebook_id
     WHERE dt.token_hash = ?`,
    tokenHash
  );

  if (!row) {
    return { ok: false, reason: "Invalid or unknown download link.", statusCode: 404 };
  }
  if (Number(row.revoked) === 1) {
    return { ok: false, reason: "This download link has been revoked.", statusCode: 403 };
  }
  if (row.order_status !== "Payment Verified" && row.order_status !== "Delivered") {
    return {
      ok: false,
      reason: "Payment has not been verified by an administrator yet.",
      statusCode: 403,
    };
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return { ok: false, reason: "This download link has expired.", statusCode: 410 };
  }
  if (Number(row.download_count) >= Number(row.max_downloads)) {
    return { ok: false, reason: "Download limit reached for this link.", statusCode: 410 };
  }
  if (!row.pdf_storage_key) {
    return { ok: false, reason: "No PDF file is attached to this eBook yet.", statusCode: 404 };
  }

  const updateRes = await db.run(
    `UPDATE download_tokens
     SET download_count = download_count + 1, last_downloaded_at = datetime('now')
     WHERE id = ? AND revoked = 0 AND download_count < max_downloads`,
    row.token_id
  );
  if (updateRes.changes !== 1) {
    return { ok: false, reason: "Download limit reached or link revoked.", statusCode: 410 };
  }

  return {
    ok: true,
    pdfStorageKey: row.pdf_storage_key,
    originalName: row.pdf_original_name || `${row.book_title}.pdf`,
    bookTitle: row.book_title,
    remainingDownloads: Number(row.max_downloads) - (Number(row.download_count) + 1),
    expiresAt: row.expires_at,
  };
}

export async function getDownloadPageTokenInfo(rawToken: string): Promise<{
  configured: boolean;
  row: {
    expires_at: string;
    max_downloads: number;
    download_count: number;
    revoked: number;
    order_code: string;
    order_status: string;
    book_title: string;
    book_code: string;
    author: string;
    pdf_storage_key: string;
  } | null;
}> {
  if (!isDatabaseConfigured()) {
    return { configured: false, row: null };
  }
  const tokenHash = hashDownloadToken(rawToken);

  if (isMongoConfigured()) {
    const db = await getOptionalMongoDb();
    if (!db) return { configured: false, row: null };
    const tokenDoc = await db.collection("download_tokens").findOne({ token_hash: tokenHash });
    if (!tokenDoc) return { configured: true, row: null };
    const [orderDoc, ebookDoc] = await Promise.all([
      db.collection("orders").findOne({ id: Number(tokenDoc.order_id) }),
      db.collection("ebooks").findOne({ id: Number(tokenDoc.ebook_id) }),
    ]);
    if (!orderDoc || !ebookDoc) return { configured: true, row: null };
    return {
      configured: true,
      row: {
        expires_at: String(tokenDoc.expires_at),
        max_downloads: Number(tokenDoc.max_downloads),
        download_count: Number(tokenDoc.download_count),
        revoked: Number(tokenDoc.revoked),
        order_code: String(orderDoc.order_code),
        order_status: String(orderDoc.status),
        book_title: String(ebookDoc.title),
        book_code: String(ebookDoc.book_code),
        author: String(ebookDoc.author),
        pdf_storage_key: String(ebookDoc.pdf_storage_key || ""),
      },
    };
  }

  const db = await getOptionalLocalSqliteDb();
  if (!db) return { configured: false, row: null };
  const row = await db.get<{
    expires_at: string;
    max_downloads: number;
    download_count: number;
    revoked: number;
    order_code: string;
    order_status: string;
    book_title: string;
    book_code: string;
    author: string;
    pdf_storage_key: string;
  }>(
    `SELECT dt.expires_at, dt.max_downloads, dt.download_count, dt.revoked,
            o.order_code, o.status as order_status,
            e.title as book_title, e.book_code, e.author, e.pdf_storage_key
     FROM download_tokens dt
     JOIN orders o ON o.id = dt.order_id
     JOIN ebooks e ON e.id = dt.ebook_id
     WHERE dt.token_hash = ?`,
    tokenHash
  );
  return { configured: true, row: row ?? null };
}
