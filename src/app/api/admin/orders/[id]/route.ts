import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { formatINR, getRawEbookById } from "@/lib/catalog";
import {
  generateExpiringDownloadToken,
  getOrderById,
  updateOrderRecord,
} from "@/lib/payments";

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

  const order = await getOrderById(orderId);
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

    const revokeTokens = nextStatus === "Pending" || nextStatus === "Cancelled";

    const updated = await updateOrderRecord({
      orderId,
      status: nextStatus,
      adminNotes,
      verifiedAt,
      verifiedByAdminId: verifiedBy,
      deliveredAt,
      revokeTokens,
    });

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
      const ebook = await getRawEbookById(order.ebook_id);

      if (ebook?.pdf_storage_key) {
        const tokenData = await generateExpiringDownloadToken({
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

    return NextResponse.json({
      order: updated,
      downloadInfo,
    });
  } catch {
    return NextResponse.json({ error: "Failed to update order." }, { status: 500 });
  }
}
