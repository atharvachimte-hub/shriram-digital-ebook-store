import type { Metadata } from "next";
import { ArrowLeft, BookOpen, CheckCircle2, Clock, FileText, Globe, User } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Book3DCard } from "@/components/Book3DCard";
import { BookDetailInteractive } from "@/components/BookDetailInteractive";
import {
  formatINR,
  getEbookBySlug,
  getRelatedEbooks,
  getStoreSettings,
} from "@/lib/catalog";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const ebook = await getEbookBySlug(slug, false);
  if (!ebook) {
    return { title: "eBook Not Found" };
  }
  const priceText = ebook.pricing_type === "free" ? "Free eBook" : formatINR(ebook.price_inr);
  return {
    title: `${ebook.title} (${priceText})`,
    description: ebook.subtitle || ebook.description.slice(0, 155),
  };
}

export default async function BookDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ebook = await getEbookBySlug(slug, false);
  if (!ebook) {
    notFound();
  }

  // Increment view counter cleanly
  try {
    const db = await getDb();
    await db.run("UPDATE ebooks SET view_count = view_count + 1 WHERE id = ?", ebook.id);
  } catch {
    // Non-critical
  }

  const [settings, related] = await Promise.all([
    getStoreSettings(),
    getRelatedEbooks(ebook, 4),
  ]);
  const isFree = ebook.pricing_type === "free";

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <div className="mb-6">
        <Link
          href={isFree ? "/free-ebooks" : "/paid-ebooks"}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0d7a5f] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {isFree ? "Free eBooks Library" : "Premium eBooks"}
        </Link>
      </div>

      {/* Top Split Detail Hero */}
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        {/* Large 3D Book Mockup / Cover */}
        <div className="lg:col-span-5">
          <div className="book-stage relative flex items-center justify-center rounded-[2rem] border border-[#cbe0d5] bg-white p-8 shadow-sm sm:p-12">
            <div className="book-3d-card relative aspect-[3/4] w-64 overflow-hidden rounded-r-2xl rounded-l-sm border border-[#cbe0d5] bg-[#e6efea] shadow-[16px_22px_38px_-12px_rgba(20,35,29,0.32)] sm:w-72">
              <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-4 bg-gradient-to-r from-black/25 via-white/30 to-transparent" />
              {ebook.cover_image_path ? (
                <img
                  src={ebook.cover_image_path}
                  alt={`${ebook.title} cover mockup`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col justify-between bg-[#0d7a5f] p-6 text-white">
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest text-[#fbf5e6]">
                    <span>{ebook.book_code}</span>
                    <BookOpen className="h-5 w-5 text-[#d4a843]" />
                  </div>
                  <div>
                    <p className="font-display text-2xl font-bold leading-snug">{ebook.title}</p>
                    <p className="mt-2 text-xs text-[#e6efea]">By {ebook.author}</p>
                  </div>
                  <div className="border-t border-white/25 pt-3 text-[11px] font-semibold uppercase tracking-wider text-[#fbf5e6]">
                    {settings.brand_name} • {ebook.language_native_name}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Book Metadata, Key Benefits & Description */}
        <div className="space-y-6 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${
                isFree
                  ? "bg-[#e6efea] text-[#0d7a5f]"
                  : "border border-[#d4a843]/50 bg-[#fbf5e6] text-[#9b7112]"
              }`}
            >
              {isFree ? "Free eBook" : `Paid • ${formatINR(ebook.price_inr)}`}
            </span>
            <span className="rounded-full border border-[#cbe0d5] bg-white px-3 py-1 text-xs font-semibold text-[#14231d]">
              {ebook.category_name}
            </span>
            <span className="rounded-full bg-[#f3f1ea] px-3 py-1 font-mono text-xs font-semibold text-[#0d7a5f]">
              {ebook.book_code}
            </span>
          </div>

          <div>
            <h1 className="font-display text-3xl font-bold leading-tight text-[#14231d] sm:text-4xl">
              {ebook.title}
            </h1>
            {ebook.subtitle && (
              <p className="mt-2 text-base font-medium text-[#4a6157]">{ebook.subtitle}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-4 border-y border-[#cbe0d5] py-3.5 text-xs font-medium text-[#4a6157]">
            <span className="inline-flex items-center gap-1.5">
              <User className="h-4 w-4 text-[#0d7a5f]" />
              Author: <strong className="text-[#14231d]">{ebook.author}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Globe className="h-4 w-4 text-[#0d7a5f]" />
              Language:{" "}
              <strong className="text-[#14231d]">
                {ebook.language_name} ({ebook.language_native_name})
              </strong>
            </span>
            {ebook.pages_count && (
              <span className="inline-flex items-center gap-1.5">
                <FileText className="h-4 w-4 text-[#0d7a5f]" />
                {ebook.pages_count} Pages
              </span>
            )}
            {ebook.reading_time && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[#0d7a5f]" />
                {ebook.reading_time}
              </span>
            )}
          </div>

          <div className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[#14231d]">About This eBook</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-[#4a6157] sm:text-base">
              {ebook.description}
            </p>
          </div>

          {ebook.features.length > 0 && (
            <div className="rounded-2xl border border-[#cbe0d5] bg-white p-5">
              <h2 className="font-display text-base font-bold text-[#14231d]">
                Key Benefits & What You Will Learn
              </h2>
              <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {ebook.features.map((feat, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm text-[#4a6157]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0d7a5f]" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Interactive CTA, Manual Payment, 3 Language Posters & Preview Video */}
      <div className="mt-12">
        <BookDetailInteractive ebook={ebook} settings={settings} />
      </div>

      {/* Related Books */}
      {related.length > 0 && (
        <section className="mt-16 border-t border-[#cbe0d5] pt-12">
          <h2 className="font-display text-2xl font-bold text-[#14231d]">
            Related eBooks You May Like
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item, idx) => (
              <Book3DCard key={item.id} ebook={item} tilt={idx % 2 === 0 ? "left" : "right"} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
