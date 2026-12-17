import crypto from "node:crypto";
import { getDb } from "./db";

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

export async function generateExpiringDownloadToken(params: {
  orderId: number;
  ebookId: number;
  ttlHours?: number;
  maxDownloads?: number;
}): Promise<{ rawToken: string; expiresAt: string; maxDownloads: number }> {
  const db = await getDb();
  const ttlSetting = await db.get<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'download_token_ttl_hours'"
  );
  const maxSetting = await db.get<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'download_max_uses'"
  );

  const ttlHours = params.ttlHours ?? Math.max(1, Number(ttlSetting?.value || 72));
  const maxDownloads = params.maxDownloads ?? Math.max(1, Number(maxSetting?.value || 5));

  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashDownloadToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString();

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
  const db = await getDb();
  const tokenHash = hashDownloadToken(rawToken);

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
