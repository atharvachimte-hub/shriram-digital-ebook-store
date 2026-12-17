import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      name?: string;
      whatsappOrPhone?: string;
      email?: string;
      subject?: string;
      message?: string;
      consentAccepted?: boolean;
    };

    const name = String(body.name || "").trim();
    const whatsappOrPhone = String(body.whatsappOrPhone || "").trim();
    const email = String(body.email || "").trim();
    const subject = String(body.subject || "").trim();
    const message = String(body.message || "").trim();
    const consentAccepted = body.consentAccepted === true;

    if (name.length < 2 || name.length > 100) {
      return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
    }
    const digits = whatsappOrPhone.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) {
      return NextResponse.json(
        { error: "Please enter a valid WhatsApp or phone number." },
        { status: 400 }
      );
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (message.length < 5 || message.length > 2000) {
      return NextResponse.json(
        { error: "Please enter a message (5–2000 characters)." },
        { status: 400 }
      );
    }
    if (!consentAccepted) {
      return NextResponse.json(
        { error: "Please accept the privacy consent checkbox." },
        { status: 400 }
      );
    }

    const db = await getDb();
    await db.run(
      `INSERT INTO contact_messages (name, whatsapp_or_phone, email, subject, message, consent_accepted)
       VALUES (?, ?, ?, ?, ?, 1)`,
      name,
      whatsappOrPhone,
      email,
      subject,
      message
    );

    return NextResponse.json(
      { ok: true, message: "Thank you! Your inquiry has been received." },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Failed to submit message." }, { status: 500 });
  }
}
