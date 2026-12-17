import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  ensureUniqueSlug,
  generateNextBookCode,
  getEbookById,
  listEbooks,
} from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { saveProtectedPdf, savePublicImage } from "@/lib/storage";

function parseFeatures(raw: FormDataEntryValue | null): string[] {
  if (!raw || typeof raw !== "string") return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed.map((x) => String(x).trim()).filter(Boolean);
    } catch {
      // Fallback to newline split
    }
  }
  return trimmed
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
}

function getFileFromForm(fd: FormData, key: string): File | null {
  const entry = fd.get(key);
  if (entry instanceof File && entry.size > 0) {
    return entry;
  }
  return null;
}

export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const search = sp.get("q") || "";
  const pricingTypeRaw = sp.get("pricingType");
  const pricingType = pricingTypeRaw === "free" || pricingTypeRaw === "paid" ? pricingTypeRaw : "all";

  const data = listEbooks({
    includeUnpublished: true,
    includeAdminPdfMeta: true,
    search,
    pricingType,
    limit: 500,
  });

  return NextResponse.json(data);
}

export async function POST(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const fd = await req.formData();

    const title = String(fd.get("title") || "").trim();
    const subtitle = String(fd.get("subtitle") || "").trim();
    const description = String(fd.get("description") || "").trim();
    const author = String(fd.get("author") || "").trim() || "ShriRam Digital";
    const categoryId = Number(fd.get("categoryId"));
    const languageId = Number(fd.get("languageId"));
    const pricingType = String(fd.get("pricingType") || "free") === "paid" ? "paid" : "free";
    const rawPrice = Number(fd.get("priceInr") || 0);
    const priceInr = pricingType === "paid" ? rawPrice : 0;
    const previewVideoUrl = String(fd.get("previewVideoUrl") || "").trim();
    const readingTime = String(fd.get("readingTime") || "").trim();
    const pagesRaw = String(fd.get("pagesCount") || "").trim();
    const pagesCount = pagesRaw ? Number(pagesRaw) : null;
    const isFeatured = fd.get("isFeatured") === "true" || fd.get("isFeatured") === "1" ? 1 : 0;
    const isPublished = fd.get("isPublished") === "false" || fd.get("isPublished") === "0" ? 0 : 1;
    const features = parseFeatures(fd.get("features"));
    const customCode = String(fd.get("bookCode") || "").trim().toUpperCase();

    if (title.length < 2 || title.length > 200) {
      return NextResponse.json({ error: "Title must be 2–200 characters." }, { status: 400 });
    }
    if (description.length < 10) {
      return NextResponse.json({ error: "Description must be at least 10 characters." }, { status: 400 });
    }
    if (pricingType === "paid" && (!Number.isFinite(priceInr) || priceInr <= 0)) {
      return NextResponse.json(
        { error: "Paid eBooks must have a valid price greater than ₹0." },
        { status: 400 }
      );
    }
    if (previewVideoUrl && !/^https?:\/\//i.test(previewVideoUrl)) {
      return NextResponse.json(
        { error: "Preview video URL must start with https:// or http://." },
        { status: 400 }
      );
    }

    const coverFile = getFileFromForm(fd, "coverImage");
    const posterEnFile = getFileFromForm(fd, "posterEn");
    const posterHiFile = getFileFromForm(fd, "posterHi");
    const posterMrFile = getFileFromForm(fd, "posterMr");
    const qrFile = getFileFromForm(fd, "qrImage");
    const pdfFile = getFileFromForm(fd, "pdfFile");

    const coverImagePath = coverFile ? await savePublicImage(coverFile, "covers") : "";
    const posterEnPath = posterEnFile ? await savePublicImage(posterEnFile, "posters") : "";
    const posterHiPath = posterHiFile ? await savePublicImage(posterHiFile, "posters") : "";
    const posterMrPath = posterMrFile ? await savePublicImage(posterMrFile, "posters") : "";
    const qrImagePath = pricingType === "paid" && qrFile ? await savePublicImage(qrFile, "qrs") : "";
    const pdfResult = pdfFile ? await saveProtectedPdf(pdfFile) : null;

    const db = getDb();
    const bookCode = customCode || generateNextBookCode();
    const slug = ensureUniqueSlug(String(fd.get("slug") || title));

    const res = db
      .prepare(
        `INSERT INTO ebooks (
          book_code, slug, title, subtitle, description, author,
          category_id, language_id, pricing_type, price_inr, features_json,
          preview_video_url, cover_image_path, poster_en_path, poster_hi_path, poster_mr_path,
          pdf_storage_key, pdf_original_name, pdf_size_bytes, qr_image_path,
          is_featured, is_published, pages_count, reading_time
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        bookCode,
        slug,
        title,
        subtitle,
        description,
        author,
        Number.isInteger(categoryId) && categoryId > 0 ? categoryId : null,
        Number.isInteger(languageId) && languageId > 0 ? languageId : null,
        pricingType,
        priceInr,
        JSON.stringify(features),
        previewVideoUrl,
        coverImagePath,
        posterEnPath,
        posterHiPath,
        posterMrPath,
        pdfResult ? pdfResult.storageKey : "",
        pdfResult ? pdfResult.originalName : "",
        pdfResult ? pdfResult.sizeBytes : 0,
        qrImagePath,
        isFeatured,
        isPublished,
        pagesCount && Number.isFinite(pagesCount) ? pagesCount : null,
        readingTime
      );

    const created = getEbookById(Number(res.lastInsertRowid), true);
    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create eBook.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
