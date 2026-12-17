import { del, get as blobGet, put as blobPut } from "@vercel/blob";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getSessionSecret } from "./auth";
import { isVercelEnvironment } from "./db";

const STORAGE_ROOT = path.join(process.cwd(), "storage");
const PUBLIC_MEDIA_ROOT = path.join(STORAGE_ROOT, "public_media");
const PROTECTED_PDF_ROOT = path.join(STORAGE_ROOT, "protected_pdfs");

export type MediaKind = "covers" | "posters" | "qrs";

const ALLOWED_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_PDF_BYTES = 50 * 1024 * 1024; // 50 MB

declare global {
  var __srdBlobAccessMode: "private" | "public" | undefined;
  var __srdBlobMissingWarned: boolean | undefined;
}

export function isBlobStorageConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim()) || !isVercelEnvironment();
}

function useBlobStorage(): boolean {
  if (process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
    return true;
  }
  if (isVercelEnvironment()) {
    throw new Error(
      "Persistent file storage is not configured for Vercel. Set BLOB_READ_WRITE_TOKEN in Vercel Environment Variables."
    );
  }
  return false;
}

function getPreferredBlobAccess(): "private" | "public" {
  const configured = process.env.BLOB_ACCESS_MODE?.trim().toLowerCase();
  if (configured === "public" || configured === "private") {
    return configured;
  }
  return globalThis.__srdBlobAccessMode ?? "private";
}

function ensureLocalDirs() {
  fs.mkdirSync(/*turbopackIgnore: true*/ path.join(PUBLIC_MEDIA_ROOT, "covers"), { recursive: true });
  fs.mkdirSync(/*turbopackIgnore: true*/ path.join(PUBLIC_MEDIA_ROOT, "posters"), { recursive: true });
  fs.mkdirSync(/*turbopackIgnore: true*/ path.join(PUBLIC_MEDIA_ROOT, "qrs"), { recursive: true });
  fs.mkdirSync(/*turbopackIgnore: true*/ PROTECTED_PDF_ROOT, { recursive: true });
}

function detectImageExtension(buf: Buffer): "png" | "jpg" | "webp" | null {
  if (buf.length < 12) return null;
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
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpg";
  }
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

function derivePdfEncryptionKey(): Buffer {
  return crypto
    .createHash("sha256")
    .update(`srd-pdf-at-rest:${getSessionSecret()}`)
    .digest();
}

function encryptBufferAesGcm(plain: Buffer): Buffer {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", derivePdfEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([Buffer.from("SRDE", "ascii"), iv, tag, encrypted]);
}

function decryptBufferAesGcm(payload: Buffer): Buffer {
  if (payload.length < 32 || payload.subarray(0, 4).toString("ascii") !== "SRDE") {
    throw new Error("Invalid encrypted PDF payload.");
  }
  const iv = payload.subarray(4, 16);
  const tag = payload.subarray(16, 32);
  const ciphertext = payload.subarray(32);
  const decipher = crypto.createDecipheriv("aes-256-gcm", derivePdfEncryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

async function streamToBuffer(stream: ReadableStream<Uint8Array>): Promise<Buffer> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  return Buffer.concat(chunks);
}

async function putBlobWithAccessDetection(
  pathname: string,
  buffer: Buffer,
  contentType: string
): Promise<{ accessUsed: "private" | "public" }> {
  const preferred = getPreferredBlobAccess();
  try {
    await blobPut(pathname, buffer, {
      access: preferred,
      addRandomSuffix: false,
      contentType,
    });
    globalThis.__srdBlobAccessMode = preferred;
    return { accessUsed: preferred };
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    const fallback: "private" | "public" = preferred === "private" ? "public" : "private";
    if (
      !process.env.BLOB_ACCESS_MODE &&
      (msg.includes("public store") || msg.includes("private store") || msg.includes("access"))
    ) {
      await blobPut(pathname, buffer, {
        access: fallback,
        addRandomSuffix: false,
        contentType,
      });
      globalThis.__srdBlobAccessMode = fallback;
      return { accessUsed: fallback };
    }
    throw err;
  }
}

async function getBlobBuffer(pathname: string, preferredAccess?: "private" | "public"): Promise<Buffer | null> {
  const first = preferredAccess ?? getPreferredBlobAccess();
  const second: "private" | "public" = first === "private" ? "public" : "private";

  for (const access of [first, second]) {
    try {
      const res = await blobGet(pathname, { access });
      if (res && res.statusCode === 200 && res.stream) {
        return await streamToBuffer(res.stream);
      }
    } catch {
      // Try alternate access mode if store type differs
    }
  }
  return null;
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

  const filename = `${crypto.randomUUID()}.${detectedExt}`;
  const mime =
    detectedExt === "png" ? "image/png" : detectedExt === "webp" ? "image/webp" : "image/jpeg";

  if (useBlobStorage()) {
    const pathname = `public_media/${kind}/${filename}`;
    await putBlobWithAccessDetection(pathname, buffer, mime);
    return `/api/media/${kind}/${filename}`;
  }

  ensureLocalDirs();
  const destPath = path.join(PUBLIC_MEDIA_ROOT, kind, filename);
  fs.writeFileSync(/*turbopackIgnore: true*/ destPath, buffer);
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

  if (useBlobStorage()) {
    const pathname = `protected_pdfs/${crypto.randomUUID()}.pdf`;
    const preferred = getPreferredBlobAccess();
    if (preferred === "public") {
      const encrypted = encryptBufferAesGcm(buffer);
      await blobPut(pathname, encrypted, {
        access: "public",
        addRandomSuffix: false,
        contentType: "application/octet-stream",
      });
      return {
        storageKey: `blob:enc:${pathname}`,
        originalName: file.name || "ebook.pdf",
        sizeBytes: buffer.length,
      };
    }

    try {
      await blobPut(pathname, buffer, {
        access: "private",
        addRandomSuffix: false,
        contentType: "application/pdf",
      });
      globalThis.__srdBlobAccessMode = "private";
      return {
        storageKey: `blob:priv:${pathname}`,
        originalName: file.name || "ebook.pdf",
        sizeBytes: buffer.length,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      if (!process.env.BLOB_ACCESS_MODE && (msg.includes("public store") || msg.includes("access"))) {
        globalThis.__srdBlobAccessMode = "public";
        const encrypted = encryptBufferAesGcm(buffer);
        await blobPut(pathname, encrypted, {
          access: "public",
          addRandomSuffix: false,
          contentType: "application/octet-stream",
        });
        return {
          storageKey: `blob:enc:${pathname}`,
          originalName: file.name || "ebook.pdf",
          sizeBytes: buffer.length,
        };
      }
      throw err;
    }
  }

  ensureLocalDirs();
  const storageKey = `${crypto.randomUUID()}.pdf`;
  const destPath = path.join(PROTECTED_PDF_ROOT, storageKey);
  fs.writeFileSync(/*turbopackIgnore: true*/ destPath, buffer);
  return {
    storageKey,
    originalName: file.name || "ebook.pdf",
    sizeBytes: buffer.length,
  };
}

export async function readPublicMediaBytes(
  kind: string,
  filename: string
): Promise<{ buffer: Buffer; mime: string } | null> {
  if (kind !== "covers" && kind !== "posters" && kind !== "qrs") {
    return null;
  }
  if (!/^[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(filename)) {
    return null;
  }
  const ext = path.extname(filename).toLowerCase();
  const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";

  if (!isBlobStorageConfigured()) {
    if (!globalThis.__srdBlobMissingWarned) {
      globalThis.__srdBlobMissingWarned = true;
      console.warn(
        "[ShriRam Digital] BLOB_READ_WRITE_TOKEN is not configured on Vercel. Media reads will return 404 until Blob storage is set."
      );
    }
    return null;
  }

  if (useBlobStorage()) {
    const pathname = `public_media/${kind}/${filename}`;
    const buffer = await getBlobBuffer(pathname);
    return buffer ? { buffer, mime } : null;
  }

  const fullPath = path.join(PUBLIC_MEDIA_ROOT, kind, filename);
  if (!fs.existsSync(/*turbopackIgnore: true*/ fullPath)) {
    return null;
  }
  return {
    buffer: fs.readFileSync(/*turbopackIgnore: true*/ fullPath),
    mime,
  };
}

export async function readProtectedPdfBytes(storageKey: string): Promise<Buffer | null> {
  if (!storageKey) return null;
  if (!isBlobStorageConfigured()) return null;

  if (storageKey.startsWith("blob:priv:")) {
    const pathname = storageKey.slice("blob:priv:".length);
    return await getBlobBuffer(pathname, "private");
  }

  if (storageKey.startsWith("blob:enc:")) {
    const pathname = storageKey.slice("blob:enc:".length);
    const encrypted = await getBlobBuffer(pathname, "public");
    if (!encrypted) return null;
    return decryptBufferAesGcm(encrypted);
  }

  if (isVercelEnvironment()) {
    return null;
  }

  if (!/^[a-zA-Z0-9_-]+\.pdf$/.test(storageKey)) {
    return null;
  }
  const fullPath = path.join(PROTECTED_PDF_ROOT, storageKey);
  if (!fs.existsSync(/*turbopackIgnore: true*/ fullPath)) {
    return null;
  }
  return fs.readFileSync(/*turbopackIgnore: true*/ fullPath);
}

export async function deletePublicMediaByUrl(mediaUrl: string): Promise<void> {
  if (!mediaUrl || !mediaUrl.startsWith("/api/media/")) return;
  const parts = mediaUrl.replace("/api/media/", "").split("/");
  if (parts.length !== 2) return;
  const [kind, filename] = parts;
  if (kind !== "covers" && kind !== "posters" && kind !== "qrs") return;
  if (!/^[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(filename)) return;

  if (!isBlobStorageConfigured()) return;

  if (useBlobStorage()) {
    try {
      await del(`public_media/${kind}/${filename}`);
    } catch {
      // Ignore cleanup errors
    }
    return;
  }

  const fullPath = path.join(PUBLIC_MEDIA_ROOT, kind, filename);
  if (fs.existsSync(/*turbopackIgnore: true*/ fullPath)) {
    try {
      fs.unlinkSync(/*turbopackIgnore: true*/ fullPath);
    } catch {
      // Ignore cleanup errors
    }
  }
}

export async function deleteProtectedPdf(storageKey: string): Promise<void> {
  if (!storageKey) return;

  if (storageKey.startsWith("blob:priv:") || storageKey.startsWith("blob:enc:")) {
    if (!isBlobStorageConfigured()) return;
    const pathname = storageKey.replace(/^blob:(priv|enc):/, "");
    if (useBlobStorage()) {
      try {
        await del(pathname);
      } catch {
        // Ignore cleanup errors
      }
    }
    return;
  }

  if (isVercelEnvironment()) return;
  if (!/^[a-zA-Z0-9_-]+\.pdf$/.test(storageKey)) return;

  const fullPath = path.join(PROTECTED_PDF_ROOT, storageKey);
  if (fs.existsSync(/*turbopackIgnore: true*/ fullPath)) {
    try {
      fs.unlinkSync(/*turbopackIgnore: true*/ fullPath);
    } catch {
      // Ignore cleanup errors
    }
  }
}
