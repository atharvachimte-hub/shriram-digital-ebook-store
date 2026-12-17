import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { formatINR } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { generateExpiringDownloadToken } from "@/lib/payments";

const VALID_STATUSES = new Set(["Pending", "Payment Verified", "Delivered", "Cancelled"]);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ error: "Invalid order ID." }, { status: 400 });
  }

  const db = getDb();
  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as
    | {
        id: number;
        order_code: string;
        ebook_id: number;
        book_code_snapshot: string;
        book_title_snapshot: string;
        amount_inr: number;
        customer_name: string;
        customer_whatsapp: string;
        status: string;
        admin_notes: string;
        verified_at: string | null;
        delivered_at: string | null;
      }
    | undefined;

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  try {
    const body = (await req.json()) as {
      status?: string;
      adminNotes?: string;
      generateDownloadLink?: boolean;
    };

    const nextStatus = body.status ?? order.status;
    if (!VALID_STATUSES.has(nextStatus)) {
      return NextResponse.json({ error: "Invalid order status." }, { status: 400 });
    }

    const adminNotes =
      typeof body.adminNotes === "string" ? body.adminNotes.trim() : order.admin_notes;

    const verifiedAt =
      nextStatus === "Payment Verified" || nextStatus === "Delivered"
        ? order.verified_at || new Date().toISOString()
        : nextStatus === "Pending"
          ? null
          : order.verified_at;

    const verifiedBy =
      nextStatus === "Payment Verified" || nextStatus === "Delivered" ? session.adminId : null;

    const deliveredAt =
      nextStatus === "Delivered"
        ? order.delivered_at || new Date().toISOString()
        : nextStatus === "Pending"
          ? null
          : order.delivered_at;

    if (nextStatus === "Pending" || nextStatus === "Cancelled") {
      // Revoke active tokens if order is reverted to Pending or Cancelled
      db.prepare("UPDATE download_tokens SET revoked = 1 WHERE order_id = ?").run(orderId);
    }

    db.prepare(
      `UPDATE orders SET
        status = ?, admin_notes = ?, verified_at = ?, verified_by_admin_id = ?, delivered_at = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(nextStatus, adminNotes, verifiedAt, verifiedBy, deliveredAt, orderId);

    let downloadInfo: {
      downloadUrl: string;
      expiresAt: string;
      maxDownloads: number;
      whatsappSendUrl: string;
    } | null = null;

    const shouldGenerateLink =
      body.generateDownloadLink === true ||
      (nextStatus === "Payment Verified" && order.status !== "Payment Verified") ||
      (nextStatus === "Delivered" && order.status !== "Delivered");

    if (shouldGenerateLink && (nextStatus === "Payment Verified" || nextStatus === "Delivered")) {
      const ebook = db
        .prepare("SELECT pdf_storage_key FROM ebooks WHERE id = ?")
        .get(order.ebook_id) as { pdf_storage_key: string } | undefined;

      if (ebook?.pdf_storage_key) {
        const tokenData = generateExpiringDownloadToken({
          orderId,
          ebookId: order.ebook_id,
        });
        const origin = process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin;
        const downloadUrl = `${origin.replace(/\/$/, "")}/download/${tokenData.rawToken}`;

        const cleanPhone = order.customer_whatsapp.replace(/\D/g, "");
        const waDigits = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
        const message = [
          `Namaste ${order.customer_name}!`,
          `Your payment for "${order.book_title_snapshot}" (${order.book_code_snapshot}, ${formatINR(order.amount_inr)}) has been verified.`,
          `Order Reference: ${order.order_code}`,
          `Secure Download Link (expires ${new Date(tokenData.expiresAt).toLocaleString("en-IN")} / max ${tokenData.maxDownloads} downloads):`,
          downloadUrl,
          `Thank you for choosing ShriRam Digital!`,
        ].join("\n");

        downloadInfo = {
          downloadUrl,
          expiresAt: tokenData.expiresAt,
          maxDownloads: tokenData.maxDownloads,
          whatsappSendUrl: `https://wa.me/${waDigits}?text=${encodeURIComponent(message)}`,
        };
      }
    }

    const updated = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
    return NextResponse.json({
      order: updated,
      downloadInfo,
    });
  } catch {
    return NextResponse.json({ error: "Failed to update order." }, { status: 500 });
  }
}
