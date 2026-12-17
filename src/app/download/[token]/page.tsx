import type { Metadata } from "next";
import { AlertTriangle, Download, Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { getOptionalDb } from "@/lib/db";
import { hashDownloadToken } from "@/lib/payments";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Secure eBook Download",
  robots: { index: false, follow: false },
};

export default async function SecureDownloadPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const db = await getOptionalDb();
  const tokenHash = hashDownloadToken(token || "");

  const row = db
    ? await db.get<{
        expires_at: string;
        max_downloads: number;
        download_count: number;
        revoked: number;
        order_code: string;
        order_status: string;
        book_title: string;
        book_code: string;
        author: string;
        pdf_storage_key: string;
      }>(
        `SELECT dt.expires_at, dt.max_downloads, dt.download_count, dt.revoked,
                o.order_code, o.status as order_status,
                e.title as book_title, e.book_code, e.author, e.pdf_storage_key
         FROM download_tokens dt
         JOIN orders o ON o.id = dt.order_id
         JOIN ebooks e ON e.id = dt.ebook_id
         WHERE dt.token_hash = ?`,
        tokenHash
      )
    : undefined;

  let errorMsg = "";
  if (!db) {
    errorMsg = "Persistent database is not configured yet.";
  } else if (!row) {
    errorMsg = "This download link is invalid or could not be found.";
  } else if (row.revoked === 1) {
    errorMsg = "This download link has been revoked by the administrator.";
  } else if (row.order_status !== "Payment Verified" && row.order_status !== "Delivered") {
    errorMsg = "Payment for this order is not verified yet.";
  } else if (new Date(row.expires_at).getTime() < Date.now()) {
    errorMsg = "This download link has expired.";
  } else if (row.download_count >= row.max_downloads) {
    errorMsg = "Maximum number of downloads reached for this link.";
  } else if (!row.pdf_storage_key) {
    errorMsg = "No PDF file is attached to this eBook yet.";
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <div className="rounded-3xl border border-[#cbe0d5] bg-white p-8 shadow-md">
        {errorMsg ? (
          <div className="text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-[#9b7112]">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#14231d]">
              Download Link Unavailable
            </h1>
            <p className="text-sm text-[#4a6157]">{errorMsg}</p>
            <div className="pt-2">
              <Link
                href="/contact"
                className="inline-flex items-center rounded-2xl bg-[#0d7a5f] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#095d48]"
              >
                Contact Support for Assistance
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0d7a5f]">
              <ShieldCheck className="h-4 w-4" />
              Payment Verified • Secure Delivery
            </div>
            <div>
              <span className="font-mono text-xs text-[#4a6157]">
                {row!.book_code} • Order {row!.order_code}
              </span>
              <h1 className="font-display mt-1 text-2xl font-bold text-[#14231d]">
                {row!.book_title}
              </h1>
              <p className="text-sm text-[#4a6157]">By {row!.author}</p>
            </div>

            <div className="rounded-2xl border border-[#cbe0d5] bg-[#faf9f5] p-4 text-xs text-[#4a6157] space-y-1">
              <p>
                <strong>Remaining Downloads:</strong>{" "}
                {row!.max_downloads - row!.download_count} of {row!.max_downloads}
              </p>
              <p>
                <strong>Link Expires:</strong>{" "}
                {new Date(row!.expires_at).toLocaleString("en-IN")}
              </p>
            </div>

            <a
              href={`/api/download/${encodeURIComponent(token)}`}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0d7a5f] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#095d48]"
            >
              <Download className="h-4 w-4" />
              Download Protected PDF
            </a>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#4a6157]">
              <Lock className="h-3.5 w-3.5 text-[#0d7a5f]" />
              Served securely from protected server storage
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
