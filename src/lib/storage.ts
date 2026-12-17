import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const STORAGE_ROOT = path.join(process.cwd(), "storage");
const PUBLIC_MEDIA_ROOT = path.join(STORAGE_ROOT, "public_media");
const PROTECTED_PDF_ROOT = path.join(STORAGE_ROOT, "protected_pdfs");

export type MediaKind = "covers" | "posters" | "qrs";

const ALLOWED_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_PDF_BYTES = 50 * 1024 * 1024; // 50 MB

function ensureDirs() {
  fs.mkdirSync(path.join(PUBLIC_MEDIA_ROOT, "covers"), { recursive: true });
  fs.mkdirSync(path.join(PUBLIC_MEDIA_ROOT, "posters"), { recursive: true });
  fs.mkdirSync(path.join(PUBLIC_MEDIA_ROOT, "qrs"), { recursive: true });
  fs.mkdirSync(PROTECTED_PDF_ROOT, { recursive: true });
}

function detectImageExtension(buf: Buffer): "png" | "jpg" | "webp" | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "png";
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpg";
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

function isPdfBuffer(buf: Buffer): boolean {
  if (buf.length < 5) return false;
  return buf.subarray(0, 5).toString("ascii") === "%PDF-";
}

export async function savePublicImage(file: File, kind: MediaKind): Promise<string> {
  if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
    throw new Error("Invalid image type. Only PNG, JPG, and WEBP images are allowed.");
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    throw new Error("Image size must be between 1 byte and 10 MB.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const detectedExt = detectImageExtension(buffer);
  if (!detectedExt) {
    throw new Error("Uploaded file does not match a valid PNG, JPEG, or WEBP signature.");
  }

  ensureDirs();
  const filename = `${crypto.randomUUID()}.${detectedExt}`;
  const destPath = path.join(PUBLIC_MEDIA_ROOT, kind, filename);
  fs.writeFileSync(destPath, buffer);
  return `/api/media/${kind}/${filename}`;
}

export async function saveProtectedPdf(
  file: File
): Promise<{ storageKey: string; originalName: string; sizeBytes: number }> {
  if (file.type && file.type !== "application/pdf") {
    throw new Error("Invalid file type. Only PDF files are allowed.");
  }
  if (file.size <= 0 || file.size > MAX_PDF_BYTES) {
    throw new Error("PDF size must be between 1 byte and 50 MB.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  if (!isPdfBuffer(buffer)) {
    throw new Error("Uploaded file is not a valid PDF document.");
  }

  ensureDirs();
  const storageKey = `${crypto.randomUUID()}.pdf`;
  const destPath = path.join(PROTECTED_PDF_ROOT, storageKey);
  fs.writeFileSync(destPath, buffer);
  return {
    storageKey,
    originalName: file.name || "ebook.pdf",
    sizeBytes: buffer.length,
  };
}

export function resolvePublicMediaFile(kind: string, filename: string): { fullPath: string; mime: string } | null {
  if (kind !== "covers" && kind !== "posters" && kind !== "qrs") {
    return null;
  }
  if (!/^[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(filename)) {
    return null;
  }
  const fullPath = path.join(PUBLIC_MEDIA_ROOT, kind, filename);
  if (!fs.existsSync(fullPath)) {
    return null;
  }
  const ext = path.extname(filename).toLowerCase();
  const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
  return { fullPath, mime };
}

export function resolveProtectedPdfFile(storageKey: string): string | null {
  if (!/^[a-zA-Z0-9_-]+\.pdf$/.test(storageKey)) {
    return null;
  }
  const fullPath = path.join(PROTECTED_PDF_ROOT, storageKey);
  if (!fs.existsSync(fullPath)) {
    return null;
  }
  return fullPath;
}

export function deletePublicMediaByUrl(mediaUrl: string) {
  if (!mediaUrl || !mediaUrl.startsWith("/api/media/")) return;
  const parts = mediaUrl.replace("/api/media/", "").split("/");
  if (parts.length !== 2) return;
  const [kind, filename] = parts;
  const resolved = resolvePublicMediaFile(kind, filename);
  if (resolved && fs.existsSync(/*turbopackIgnore: true*/ resolved.fullPath)) {
    try {
      fs.unlinkSync(/*turbopackIgnore: true*/ resolved.fullPath);
    } catch {
      // Ignore cleanup errors
    }
  }
}

export function deleteProtectedPdf(storageKey: string) {
  const fullPath = resolveProtectedPdfFile(storageKey);
  if (fullPath && fs.existsSync(/*turbopackIgnore: true*/ fullPath)) {
    try {
      fs.unlinkSync(/*turbopackIgnore: true*/ fullPath);
    } catch {
      // Ignore cleanup errors
    }
  }
}
