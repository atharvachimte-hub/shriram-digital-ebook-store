import { ArrowUpRight, BookOpen, Sparkles } from "lucide-react";
import Link from "next/link";
import { formatINR, type EbookDTO } from "@/lib/types";

export function Book3DCard({
  ebook,
  tilt = "left",
}: {
  ebook: EbookDTO;
  tilt?: "left" | "right" | "none";
}) {
  const isFree = ebook.pricing_type === "free";

  return (
    <Link
      href={`/books/${ebook.slug}`}
      className="group relative flex flex-col rounded-3xl border border-[#cbe0d5] bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-[#0d7a5f]/60 hover:shadow-xl"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${
            isFree
              ? "bg-[#e6efea] text-[#0d7a5f]"
              : "bg-[#fbf5e6] text-[#9b7112] border border-[#d4a843]/40"
          }`}
        >
          {isFree ? "FREE eBook" : formatINR(ebook.price_inr)}
        </span>
        <span className="rounded-full bg-[#f3f1ea] px-2.5 py-1 text-[11px] font-semibold text-[#4a6157]">
          {ebook.language_native_name || ebook.language_name || "Multilingual"}
        </span>
      </div>

      {/* 3D Book Mockup Stage */}
      <div className="book-stage relative mx-auto my-2 flex h-56 w-40 items-center justify-center">
        <div
          className={`book-3d-card relative h-full w-full overflow-hidden rounded-r-xl rounded-l-sm border border-[#cbe0d5] bg-[#e6efea] shadow-[10px_14px_24px_-10px_rgba(20,35,29,0.28)] ${
            tilt === "right" ? "rotate-1" : tilt === "left" ? "-rotate-1" : ""
          }`}
        >
          {/* Book Spine Highlight */}
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-3 bg-gradient-to-r from-black/20 via-white/25 to-transparent" />
          {ebook.cover_image_path ? (
            <img
              src={ebook.cover_image_path}
              alt={`${ebook.title} 3D book cover`}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full flex-col justify-between bg-[#0d7a5f] p-4 text-white">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-widest text-[#e6efea]">
                <span>{ebook.book_code}</span>
                <BookOpen className="h-3.5 w-3.5 text-[#d4a843]" />
              </div>
              <div>
                <p className="font-display text-sm font-bold leading-snug line-clamp-3">
                  {ebook.title}
                </p>
                <p className="mt-1 text-[10px] text-[#e6efea]/90 line-clamp-1">{ebook.author}</p>
              </div>
              <div className="border-t border-white/20 pt-2 text-[9px] font-medium uppercase tracking-wider text-[#fbf5e6]">
                ShriRam Digital
              </div>
            </div>
          )}
        </div>
        {/* Subtle book page edge depth */}
        <div className="pointer-events-none absolute bottom-1 right-2 -z-10 h-52 w-36 rounded-r-xl border border-[#cbe0d5] bg-[#faf9f5]" />
      </div>

      <div className="mt-4 flex flex-1 flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#4a6157]">
            <span className="truncate">{ebook.category_name}</span>
            <span className="font-mono text-[10px] text-[#0d7a5f]">{ebook.book_code}</span>
          </div>
          <h3 className="font-display mt-1.5 text-lg font-bold leading-snug text-[#14231d] line-clamp-2 group-hover:text-[#0d7a5f]">
            {ebook.title}
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#4a6157] line-clamp-2">
            {ebook.subtitle || ebook.description}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#e6efea] pt-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#4a6157]">
            {ebook.is_featured && (
              <span className="inline-flex items-center gap-1 text-[#9b7112]">
                <Sparkles className="h-3.5 w-3.5 text-[#d4a843]" />
                Featured
              </span>
            )}
            {!ebook.is_featured && <span>By {ebook.author}</span>}
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0d7a5f] transition-transform group-hover:translate-x-0.5">
            {isFree ? "View Free" : "Buy Now"}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
