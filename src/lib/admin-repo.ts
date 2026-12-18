import { getDatabaseMode, getLocalSqliteDb, isDatabaseConfigured } from "./db";
import { getMongoDb, getNextSequence, isMongoConfigured } from "./mongodb";

export interface ContactMessageRecord {
  id: number;
  name: string;
  whatsapp_or_phone: string;
  email: string;
  subject: string;
  message: string;
  consent_accepted: number;
  is_read: number;
  created_at: string;
}

export async function getAdminOverviewStats() {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const nowIso = new Date().toISOString();
    const [ebooks, orders, messages, tokens, recentOrders] = await Promise.all([
      db
        .collection("ebooks")
        .find({})
        .project({ is_published: 1, pricing_type: 1, is_featured: 1, view_count: 1 })
        .toArray(),
      db
        .collection("orders")
        .find({})
        .project({ status: 1, amount_inr: 1 })
        .toArray(),
      db
        .collection("contact_messages")
        .find({})
        .project({ is_read: 1 })
        .toArray(),
      db
        .collection("download_tokens")
        .find({ revoked: 0, expires_at: { $gt: nowIso } })
        .project({ download_count: 1, max_downloads: 1 })
        .toArray(),
      db
        .collection("orders")
        .find({})
        .sort({ id: -1 })
        .limit(5)
        .project({
          _id: 0,
          id: 1,
          order_code: 1,
          book_title_snapshot: 1,
          book_code_snapshot: 1,
          amount_inr: 1,
          customer_name: 1,
          status: 1,
          created_at: 1,
        })
        .toArray(),
    ]);

    const books = {
      total_books: ebooks.length,
      published_books: ebooks.filter((b) => Number(b.is_published) === 1).length,
      free_books: ebooks.filter((b) => b.pricing_type === "free").length,
      paid_books: ebooks.filter((b) => b.pricing_type === "paid").length,
      featured_books: ebooks.filter((b) => Number(b.is_featured) === 1).length,
      total_views: ebooks.reduce((acc, b) => acc + Number(b.view_count || 0), 0),
    };

    const orderStats = {
      total_orders: orders.length,
      pending_orders: orders.filter((o) => o.status === "Pending").length,
      verified_orders: orders.filter((o) => o.status === "Payment Verified").length,
      delivered_orders: orders.filter((o) => o.status === "Delivered").length,
      verified_revenue_inr: orders
        .filter((o) => o.status === "Payment Verified" || o.status === "Delivered")
        .reduce((acc, o) => acc + Number(o.amount_inr || 0), 0),
    };

    const msgStats = {
      total_messages: messages.length,
      unread_messages: messages.filter((m) => Number(m.is_read) === 0).length,
    };

    const activeTokens = tokens.filter(
      (t) => Number(t.download_count) < Number(t.max_downloads)
    ).length;

    return {
      books,
      orders: orderStats,
      messages: msgStats,
      activeTokens,
      recentOrders,
    };
  }

  const db = await getLocalSqliteDb();
  const [bookStats, orderStats, msgStats, tokenStats, recentOrders] = await Promise.all([
    db.get<Record<string, number>>(
      `SELECT
        COUNT(*) as total_books,
        SUM(CASE WHEN is_published = 1 THEN 1 ELSE 0 END) as published_books,
        SUM(CASE WHEN pricing_type = 'free' THEN 1 ELSE 0 END) as free_books,
        SUM(CASE WHEN pricing_type = 'paid' THEN 1 ELSE 0 END) as paid_books,
        SUM(CASE WHEN is_featured = 1 THEN 1 ELSE 0 END) as featured_books,
        COALESCE(SUM(view_count), 0) as total_views
       FROM ebooks`
    ),
    db.get<Record<string, number>>(
      `SELECT
        COUNT(*) as total_orders,
        SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) as pending_orders,
        SUM(CASE WHEN status = 'Payment Verified' THEN 1 ELSE 0 END) as verified_orders,
        SUM(CASE WHEN status = 'Delivered' THEN 1 ELSE 0 END) as delivered_orders,
        COALESCE(SUM(CASE WHEN status IN ('Payment Verified', 'Delivered') THEN amount_inr ELSE 0 END), 0) as verified_revenue_inr
       FROM orders`
    ),
    db.get<Record<string, number>>(
      `SELECT COUNT(*) as total_messages,
              SUM(CASE WHEN is_read = 0 THEN 1 ELSE 0 END) as unread_messages
       FROM contact_messages`
    ),
    db.get<Record<string, number>>(
      `SELECT COUNT(*) as active_tokens
       FROM download_tokens
       WHERE revoked = 0 AND datetime(expires_at) > datetime('now') AND download_count < max_downloads`
    ),
    db.all(
      `SELECT id, order_code, book_title_snapshot, book_code_snapshot, amount_inr, customer_name, status, created_at
       FROM orders
       ORDER BY id DESC
       LIMIT 5`
    ),
  ]);

  return {
    books: bookStats ?? {},
    orders: orderStats ?? {},
    messages: msgStats ?? {},
    activeTokens: Number(tokenStats?.active_tokens ?? 0),
    recentOrders,
  };
}

export async function createContactMessage(params: {
  name: string;
  whatsappOrPhone: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const id = await getNextSequence(db, "contact_messages");
    await db.collection("contact_messages").insertOne({
      id,
      name: params.name,
      whatsapp_or_phone: params.whatsappOrPhone,
      email: params.email,
      subject: params.subject,
      message: params.message,
      consent_accepted: 1,
      is_read: 0,
      created_at: new Date().toISOString(),
    });
    return;
  }

  const db = await getLocalSqliteDb();
  await db.run(
    `INSERT INTO contact_messages (name, whatsapp_or_phone, email, subject, message, consent_accepted)
     VALUES (?, ?, ?, ?, ?, 1)`,
    params.name,
    params.whatsappOrPhone,
    params.email,
    params.subject,
    params.message
  );
}

export async function listContactMessages(): Promise<ContactMessageRecord[]> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const docs = await db
      .collection("contact_messages")
      .find({})
      .sort({ id: -1 })
      .limit(200)
      .toArray();
    return docs.map((d) => ({
      id: Number(d.id),
      name: String(d.name),
      whatsapp_or_phone: String(d.whatsapp_or_phone),
      email: String(d.email || ""),
      subject: String(d.subject || ""),
      message: String(d.message),
      consent_accepted: Number(d.consent_accepted ?? 1),
      is_read: Number(d.is_read ?? 0),
      created_at: String(d.created_at),
    }));
  }

  const db = await getLocalSqliteDb();
  return await db.all<ContactMessageRecord>(
    "SELECT * FROM contact_messages ORDER BY id DESC LIMIT 200"
  );
}

export async function markContactMessageRead(id: number, isRead: boolean): Promise<void> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    await db
      .collection("contact_messages")
      .updateOne({ id }, { $set: { is_read: isRead ? 1 : 0 } });
    return;
  }

  const db = await getLocalSqliteDb();
  await db.run("UPDATE contact_messages SET is_read = ? WHERE id = ?", isRead ? 1 : 0, id);
}

export async function checkDatabaseHealth(): Promise<{
  mode: "mongodb" | "local-sqlite" | "unconfigured";
  connected: boolean;
  error?: string;
}> {
  const mode = getDatabaseMode();
  if (!isDatabaseConfigured()) {
    return {
      mode,
      connected: false,
      error: "MONGODB_URI is not configured in Vercel Environment Variables.",
    };
  }
  try {
    if (isMongoConfigured()) {
      const db = await getMongoDb();
      await db.command({ ping: 1 });
      return { mode: "mongodb", connected: true };
    }
    const db = await getLocalSqliteDb();
    await db.get("SELECT 1 as ok");
    return { mode: "local-sqlite", connected: true };
  } catch (err) {
    return {
      mode,
      connected: false,
      error: err instanceof Error ? err.message : "Database connection failed",
    };
  }
}
