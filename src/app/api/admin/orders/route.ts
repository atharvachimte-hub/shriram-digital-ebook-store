import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const status = req.nextUrl.searchParams.get("status") || "all";
  const db = getDb();

  const where = status !== "all" ? "WHERE o.status = ?" : "";
  const params = status !== "all" ? [status] : [];

  const rows = db
    .prepare(
      `SELECT o.*,
              e.slug as ebook_slug,
              CASE WHEN e.pdf_storage_key != '' THEN 1 ELSE 0 END as has_pdf,
              (SELECT COUNT(*) FROM download_tokens dt
               WHERE dt.order_id = o.id AND dt.revoked = 0 AND datetime(dt.expires_at) > datetime('now') AND dt.download_count < dt.max_downloads) as active_tokens
       FROM orders o
       LEFT JOIN ebooks e ON e.id = o.ebook_id
       ${where}
       ORDER BY o.id DESC
       LIMIT 300`
    )
    .all(...params);

  return NextResponse.json({ items: rows });
}
