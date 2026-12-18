import { NextResponse } from "next/server";
import { createAdminUser, hasAnyAdmin, hashPassword, setAdminCookie } from "@/lib/auth";
import { updateStoreSettings } from "@/lib/catalog";

export async function POST(req: Request) {
  try {
    if (await hasAnyAdmin()) {
      return NextResponse.json(
        { error: "Admin account is already configured. Please log in." },
        { status: 403 }
      );
    }

    const body = (await req.json()) as {
      name?: string;
      email?: string;
      password?: string;
      contactEmail?: string;
      whatsappCommunityUrl?: string;
    };

    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const contactEmail = String(body.contactEmail || "").trim();
    const whatsappCommunityUrl = String(body.whatsappCommunityUrl || "").trim();

    if (name.length < 2 || name.length > 80) {
      return NextResponse.json({ error: "Admin name must be 2–80 characters." }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid admin email address." },
        { status: 400 }
      );
    }
    if (password.length < 8 || password.length > 128) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }
    if (whatsappCommunityUrl && !/^https?:\/\//i.test(whatsappCommunityUrl)) {
      return NextResponse.json(
        { error: "WhatsApp Community URL must start with https:// or http://." },
        { status: 400 }
      );
    }

    const { hash, salt } = hashPassword(password);
    const adminId = await createAdminUser({ email, name, passwordHash: hash, salt });

    const settingUpdates: Record<string, string> = {};
    if (contactEmail) settingUpdates.contact_email = contactEmail;
    if (whatsappCommunityUrl) settingUpdates.whatsapp_community_url = whatsappCommunityUrl;
    if (Object.keys(settingUpdates).length > 0) {
      await updateStoreSettings(settingUpdates);
    }

    await setAdminCookie({ adminId, email, name });

    return NextResponse.json({
      ok: true,
      admin: { id: adminId, email, name },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to complete admin setup.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
