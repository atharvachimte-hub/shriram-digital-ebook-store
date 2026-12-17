import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getStoreSettings } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { deletePublicMediaByUrl, savePublicImage } from "@/lib/storage";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ settings: await getStoreSettings() });
}

export async function POST(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const db = await getDb();
    const current = await getStoreSettings();
    const contentType = req.headers.get("content-type") || "";

    const updates: Record<string, string> = {};

    if (contentType.includes("multipart/form-data")) {
      const fd = await req.formData();
      const textKeys = [
        "brand_name",
        "tagline",
        "contact_whatsapp",
        "whatsapp_url",
        "contact_email",
        "business_location",
        "whatsapp_community_url",
        "payment_instructions",
        "download_token_ttl_hours",
        "download_max_uses",
      ] as const;

      for (const k of textKeys) {
        const val = fd.get(k);
        if (typeof val === "string") {
          updates[k] = val.trim();
        }
      }

      if (fd.get("removeDefaultQr") === "true" && current.default_qr_image_path) {
        await deletePublicMediaByUrl(current.default_qr_image_path);
        updates.default_qr_image_path = "";
      }

      const qrFile = fd.get("defaultQrImage");
      if (qrFile instanceof File && qrFile.size > 0) {
        if (current.default_qr_image_path) {
          await deletePublicMediaByUrl(current.default_qr_image_path);
        }
        updates.default_qr_image_path = await savePublicImage(qrFile, "qrs");
      }
    } else {
      const body = (await req.json()) as Record<string, unknown>;
      for (const [k, v] of Object.entries(body)) {
        if (typeof v === "string") {
          updates[k] = v.trim();
        }
      }
      if (body.removeDefaultQr === true && current.default_qr_image_path) {
        await deletePublicMediaByUrl(current.default_qr_image_path);
        updates.default_qr_image_path = "";
      }
    }

    if (updates.whatsapp_community_url && !/^https?:\/\//i.test(updates.whatsapp_community_url)) {
      return NextResponse.json(
        { error: "WhatsApp Community URL must start with https:// or http://." },
        { status: 400 }
      );
    }
    if (updates.whatsapp_url && !/^https?:\/\//i.test(updates.whatsapp_url)) {
      return NextResponse.json(
        { error: "WhatsApp link must start with https:// or http://." },
        { status: 400 }
      );
    }

    for (const [k, v] of Object.entries(updates)) {
      await db.run(
        "INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))",
        k,
        v
      );
    }

    return NextResponse.json({ settings: await getStoreSettings() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save settings.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
