import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const bookStats = db
    .prepare(
      `SELECT
        COUNT(*) as total_books,
        SUM(CASE WHEN is_published = 1 THEN 1 ELSE 0 END) as published_books,
        SUM(CASE WHEN pricing_type = 'free' THEN 1 ELSE 0 END) as free_books,
        SUM(CASE WHEN pricing_type = 'paid' THEN 1 ELSE 0 END) as paid_books,
        SUM(CASE WHEN is_featured = 1 THEN 1 ELSE 0 END) as featured_books,
        COALESCE(SUM(view_count), 0) as total_views
       FROM ebooks`
    )
    .get() as Record<string, number>;

  const orderStats = db
    .prepare(
      `SELECT
        COUNT(*) as total_orders,
        SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) as pending_orders,
        SUM(CASE WHEN status = 'Payment Verified' THEN 1 ELSE 0 END) as verified_orders,
        SUM(CASE WHEN status = 'Delivered' THEN 1 ELSE 0 END) as delivered_orders,
        COALESCE(SUM(CASE WHEN status IN ('Payment Verified', 'Delivered') THEN amount_inr ELSE 0 END), 0) as verified_revenue_inr
       FROM orders`
    )
    .get() as Record<string, number>;

  const msgStats = db
    .prepare(
      `SELECT COUNT(*) as total_messages,
              SUM(CASE WHEN is_read = 0 THEN 1 ELSE 0 END) as unread_messages
       FROM contact_messages`
    )
    .get() as Record<string, number>;

  const tokenStats = db
    .prepare(
      `SELECT COUNT(*) as active_tokens
       FROM download_tokens
       WHERE revoked = 0 AND datetime(expires_at) > datetime('now') AND download_count < max_downloads`
    )
    .get() as Record<string, number>;

  const recentOrders = db
    .prepare(
      `SELECT id, order_code, book_title_snapshot, book_code_snapshot, amount_inr, customer_name, status, created_at
       FROM orders
       ORDER BY id DESC
       LIMIT 5`
    )
    .all();

  return NextResponse.json({
    books: bookStats,
    orders: orderStats,
    messages: msgStats,
    activeTokens: tokenStats.active_tokens ?? 0,
    recentOrders,
  });
}
