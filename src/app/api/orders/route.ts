import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { buildOrderWhatsAppUrl, getEbookById, getStoreSettings } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { getActivePaymentAdapter } from "@/lib/payments";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      ebookId?: number;
      customerName?: string;
      customerWhatsapp?: string;
      customerEmail?: string;
      paymentReference?: string;
      consentAccepted?: boolean;
    };

    const ebookId = Number(body.ebookId);
    const customerName = String(body.customerName || "").trim();
    const customerWhatsapp = String(body.customerWhatsapp || "").trim();
    const customerEmail = String(body.customerEmail || "").trim();
    const paymentReference = String(body.paymentReference || "").trim();
    const consentAccepted = body.consentAccepted === true;

    if (!Number.isInteger(ebookId) || ebookId <= 0) {
      return NextResponse.json({ error: "Invalid eBook selection." }, { status: 400 });
    }
    if (customerName.length < 2 || customerName.length > 100) {
      return NextResponse.json(
        { error: "Please enter your full name (2–100 characters)." },
        { status: 400 }
      );
    }
    const digitsOnly = customerWhatsapp.replace(/\D/g, "");
    if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      return NextResponse.json(
        { error: "Please enter a valid 10–15 digit WhatsApp number." },
        { status: 400 }
      );
    }
    if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (!consentAccepted) {
      return NextResponse.json(
        { error: "Explicit consent is required to process your order details." },
        { status: 400 }
      );
    }

    const ebook = await getEbookById(ebookId, false);
    if (!ebook || !ebook.is_published) {
      return NextResponse.json({ error: "eBook not found or unavailable." }, { status: 404 });
    }
    if (ebook.pricing_type !== "paid") {
      return NextResponse.json(
        { error: "Free eBooks do not require paid order checkout." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const settings = await getStoreSettings();
    const paymentAdapter = getActivePaymentAdapter();

    const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randTag = crypto.randomBytes(3).toString("hex").toUpperCase();
    const orderCode = `ORD-${dateTag}-${randTag}`;
    const consentAt = new Date().toISOString();

    await db.run(
      `INSERT INTO orders (
        order_code, ebook_id, book_code_snapshot, book_title_snapshot, amount_inr,
        customer_name, customer_whatsapp, customer_email, consent_accepted, consent_at,
        payment_method, payment_reference, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 'Pending')`,
      orderCode,
      ebook.id,
      ebook.book_code,
      ebook.title,
      ebook.price_inr,
      customerName,
      customerWhatsapp,
      customerEmail,
      consentAt,
      paymentAdapter.id,
      paymentReference
    );

    const whatsappConfirmUrl = buildOrderWhatsAppUrl({
      whatsappUrl: settings.whatsapp_url,
      bookTitle: ebook.title,
      bookCode: ebook.book_code,
      priceInr: ebook.price_inr,
      orderCode,
      customerName,
      paymentReference,
    });

    return NextResponse.json(
      {
        orderCode,
        status: "Pending",
        bookTitle: ebook.title,
        bookCode: ebook.book_code,
        amountInr: ebook.price_inr,
        whatsappConfirmUrl,
        message:
          "Order recorded as Pending. Please complete the WhatsApp confirmation so our team can manually verify your payment and send your secure download link.",
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Could not create order. Please try again." }, { status: 500 });
  }
}
