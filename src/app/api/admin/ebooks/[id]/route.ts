import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { ensureUniqueSlug, getEbookById } from "@/lib/catalog";
import { getDb, type SqlParam } from "@/lib/db";
import {
  deleteProtectedPdf,
  deletePublicMediaByUrl,
  saveProtectedPdf,
  savePublicImage,
} from "@/lib/storage";

function parseFeatures(raw: FormDataEntryValue | null): string[] {
  if (!raw || typeof raw !== "string") return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed.map((x) => String(x).trim()).filter(Boolean);
    } catch {
      // Fallback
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

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const bookId = Number(id);
  if (!Number.isInteger(bookId) || bookId <= 0) {
    return NextResponse.json({ error: "Invalid eBook ID" }, { status: 400 });
  }

  const db = await getDb();
  const existingRow = await db.get<Record<string, unknown>>(
    "SELECT * FROM ebooks WHERE id = ?",
    bookId
  );
  if (!existingRow) {
    return NextResponse.json({ error: "eBook not found" }, { status: 404 });
  }

  try {
    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const body = (await req.json()) as {
        isPublished?: boolean;
        isFeatured?: boolean;
        removeQr?: boolean;
      };
      const updates: string[] = [];
      const values: SqlParam[] = [];

      if (typeof body.isPublished === "boolean") {
        updates.push("is_published = ?");
        values.push(body.isPublished ? 1 : 0);
      }
      if (typeof body.isFeatured === "boolean") {
        updates.push("is_featured = ?");
        values.push(body.isFeatured ? 1 : 0);
      }
      if (body.removeQr === true && existingRow.qr_image_path) {
        await deletePublicMediaByUrl(String(existingRow.qr_image_path));
        updates.push("qr_image_path = ''");
      }

      if (updates.length > 0) {
        updates.push("updated_at = datetime('now')");
        await db.run(`UPDATE ebooks SET ${updates.join(", ")} WHERE id = ?`, ...values, bookId);
      }
      return NextResponse.json({ item: await getEbookById(bookId, true) });
    }

    const fd = await req.formData();

    const title = String(fd.get("title") ?? existingRow.title).trim();
    const subtitle = String(fd.get("subtitle") ?? existingRow.subtitle).trim();
    const description = String(fd.get("description") ?? existingRow.description).trim();
    const author = String(fd.get("author") ?? existingRow.author).trim() || "ShriRam Digital";
    const categoryId = Number(fd.get("categoryId") ?? existingRow.category_id);
    const languageId = Number(fd.get("languageId") ?? existingRow.language_id);
    const pricingType =
      String(fd.get("pricingType") ?? existingRow.pricing_type) === "paid" ? "paid" : "free";
    const rawPrice = Number(fd.get("priceInr") ?? existingRow.price_inr);
    const priceInr = pricingType === "paid" ? rawPrice : 0;
    const previewVideoUrl = String(fd.get("previewVideoUrl") ?? existingRow.preview_video_url).trim();
    const readingTime = String(fd.get("readingTime") ?? existingRow.reading_time).trim();
    const pagesRaw = fd.get("pagesCount");
    const pagesCount =
      pagesRaw !== null
        ? String(pagesRaw).trim()
          ? Number(pagesRaw)
          : null
        : (existingRow.pages_count as number | null);

    const isFeatured =
      fd.get("isFeatured") !== null
        ? fd.get("isFeatured") === "true" || fd.get("isFeatured") === "1"
          ? 1
          : 0
        : Number(existingRow.is_featured);
    const isPublished =
      fd.get("isPublished") !== null
        ? fd.get("isPublished") === "false" || fd.get("isPublished") === "0"
          ? 0
          : 1
        : Number(existingRow.is_published);

    const features =
      fd.get("features") !== null
        ? parseFeatures(fd.get("features"))
        : JSON.parse(String(existingRow.features_json || "[]"));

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

    let coverPath = String(existingRow.cover_image_path || "");
    if (fd.get("removeCover") === "true" && coverPath) {
      await deletePublicMediaByUrl(coverPath);
      coverPath = "";
    }
    const newCover = getFileFromForm(fd, "coverImage");
    if (newCover) {
      if (coverPath) await deletePublicMediaByUrl(coverPath);
      coverPath = await savePublicImage(newCover, "covers");
    }

    let posterEnPath = String(existingRow.poster_en_path || "");
    if (fd.get("removePosterEn") === "true" && posterEnPath) {
      await deletePublicMediaByUrl(posterEnPath);
      posterEnPath = "";
    }
    const newPosterEn = getFileFromForm(fd, "posterEn");
    if (newPosterEn) {
      if (posterEnPath) await deletePublicMediaByUrl(posterEnPath);
      posterEnPath = await savePublicImage(newPosterEn, "posters");
    }

    let posterHiPath = String(existingRow.poster_hi_path || "");
    if (fd.get("removePosterHi") === "true" && posterHiPath) {
      await deletePublicMediaByUrl(posterHiPath);
      posterHiPath = "";
    }
    const newPosterHi = getFileFromForm(fd, "posterHi");
    if (newPosterHi) {
      if (posterHiPath) await deletePublicMediaByUrl(posterHiPath);
      posterHiPath = await savePublicImage(newPosterHi, "posters");
    }

    let posterMrPath = String(existingRow.poster_mr_path || "");
    if (fd.get("removePosterMr") === "true" && posterMrPath) {
      await deletePublicMediaByUrl(posterMrPath);
      posterMrPath = "";
    }
    const newPosterMr = getFileFromForm(fd, "posterMr");
    if (newPosterMr) {
      if (posterMrPath) await deletePublicMediaByUrl(posterMrPath);
      posterMrPath = await savePublicImage(newPosterMr, "posters");
    }

    let qrPath = String(existingRow.qr_image_path || "");
    if ((fd.get("removeQr") === "true" || pricingType === "free") && qrPath) {
      await deletePublicMediaByUrl(qrPath);
      qrPath = "";
    }
    const newQr = getFileFromForm(fd, "qrImage");
    if (newQr && pricingType === "paid") {
      if (qrPath) await deletePublicMediaByUrl(qrPath);
      qrPath = await savePublicImage(newQr, "qrs");
    }

    let pdfStorageKey = String(existingRow.pdf_storage_key || "");
    let pdfOriginalName = String(existingRow.pdf_original_name || "");
    let pdfSizeBytes = Number(existingRow.pdf_size_bytes || 0);
    if (fd.get("removePdf") === "true" && pdfStorageKey) {
      await deleteProtectedPdf(pdfStorageKey);
      pdfStorageKey = "";
      pdfOriginalName = "";
      pdfSizeBytes = 0;
    }
    const newPdf = getFileFromForm(fd, "pdfFile");
    if (newPdf) {
      if (pdfStorageKey) await deleteProtectedPdf(pdfStorageKey);
      const savedPdf = await saveProtectedPdf(newPdf);
      pdfStorageKey = savedPdf.storageKey;
      pdfOriginalName = savedPdf.originalName;
      pdfSizeBytes = savedPdf.sizeBytes;
    }

    const desiredSlug = String(fd.get("slug") || "").trim();
    const slug = desiredSlug
      ? await ensureUniqueSlug(desiredSlug, bookId)
      : String(existingRow.slug);

    await db.run(
      `UPDATE ebooks SET
        slug = ?, title = ?, subtitle = ?, description = ?, author = ?,
        category_id = ?, language_id = ?, pricing_type = ?, price_inr = ?,
        features_json = ?, preview_video_url = ?, cover_image_path = ?,
        poster_en_path = ?, poster_hi_path = ?, poster_mr_path = ?,
        pdf_storage_key = ?, pdf_original_name = ?, pdf_size_bytes = ?,
        qr_image_path = ?, is_featured = ?, is_published = ?,
        pages_count = ?, reading_time = ?, updated_at = datetime('now')
       WHERE id = ?`,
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
      coverPath,
      posterEnPath,
      posterHiPath,
      posterMrPath,
      pdfStorageKey,
      pdfOriginalName,
      pdfSizeBytes,
      qrPath,
      isFeatured,
      isPublished,
      pagesCount && Number.isFinite(pagesCount) ? pagesCount : null,
      readingTime,
      bookId
    );

    return NextResponse.json({ item: await getEbookById(bookId, true) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update eBook.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const bookId = Number(id);
  if (!Number.isInteger(bookId) || bookId <= 0) {
    return NextResponse.json({ error: "Invalid eBook ID" }, { status: 400 });
  }

  const db = await getDb();
  const row = await db.get<Record<string, unknown>>(
    "SELECT * FROM ebooks WHERE id = ?",
    bookId
  );
  if (!row) {
    return NextResponse.json({ error: "eBook not found" }, { status: 404 });
  }

  await Promise.all([
    deletePublicMediaByUrl(String(row.cover_image_path || "")),
    deletePublicMediaByUrl(String(row.poster_en_path || "")),
    deletePublicMediaByUrl(String(row.poster_hi_path || "")),
    deletePublicMediaByUrl(String(row.poster_mr_path || "")),
    deletePublicMediaByUrl(String(row.qr_image_path || "")),
    deleteProtectedPdf(String(row.pdf_storage_key || "")),
  ]);

  await db.run("DELETE FROM ebooks WHERE id = ?", bookId);
  return NextResponse.json({ ok: true });
}
