"use client";

import { BookOpen, Filter, Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { CategoryDTO, EbookDTO, LanguageDTO } from "@/lib/types";
import { Book3DCard } from "./Book3DCard";

interface CatalogExplorerProps {
  initialBooks: EbookDTO[];
  initialTotal: number;
  categories: CategoryDTO[];
  languages: LanguageDTO[];
  lockedPricingType?: "free" | "paid";
  initialCategory?: string;
  initialLanguage?: string;
  initialSearch?: string;
  heading?: string;
  subheading?: string;
}

export function CatalogExplorer({
  initialBooks,
  initialTotal,
  categories,
  languages,
  lockedPricingType,
  initialCategory = "all",
  initialLanguage = "all",
  initialSearch = "",
  heading,
  subheading,
}: CatalogExplorerProps) {
  const [books, setBooks] = useState<EbookDTO[]>(initialBooks);
  const [total, setTotal] = useState<number>(initialTotal);
  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState(initialCategory);
  const [language, setLanguage] = useState(initialLanguage);
  const [pricingType, setPricingType] = useState<"all" | "free" | "paid">(
    lockedPricingType ?? "all"
  );
  const [loading, setLoading] = useState(false);
  const [limit, setLimit] = useState(24);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const sp = new URLSearchParams();
        const effectivePricing = lockedPricingType ?? pricingType;
        if (effectivePricing !== "all") sp.set("pricingType", effectivePricing);
        if (category !== "all") sp.set("category", category);
        if (language !== "all") sp.set("language", language);
        if (search.trim()) sp.set("q", search.trim());
        sp.set("limit", String(limit));

        const res = await fetch(`/api/catalog?${sp.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { items: EbookDTO[]; total: number };
          setBooks(data.items);
          setTotal(data.total);
        }
      } catch {
        // Ignore abort errors
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, category, language, pricingType, lockedPricingType, limit]);

  const hasFilters =
    Boolean(search.trim()) ||
    category !== "all" ||
    language !== "all" ||
    (!lockedPricingType && pricingType !== "all");

  return (
    <div className="space-y-7">
      {(heading || subheading) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            {heading && (
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#14231d] sm:text-3xl">
                {heading}
              </h2>
            )}
            {subheading && <p className="mt-1 text-sm text-[#4a6157]">{subheading}</p>}
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#e6efea] px-3 py-1 text-xs font-semibold text-[#0d7a5f]">
            {total} {total === 1 ? "eBook" : "eBooks"} available
          </span>
        </div>
      )}

      {/* Interactive Search & Filter Controls */}
      <div className="rounded-3xl border border-[#cbe0d5] bg-white p-4 shadow-sm sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4a6157]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, AI topic, author, or Book ID (e.g., SRD-1001)..."
              aria-label="Search eBooks"
              className="w-full rounded-2xl border border-[#cbe0d5] bg-[#faf9f5] py-2.5 pl-10 pr-4 text-sm text-[#14231d] placeholder:text-[#4a6157]/70 focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
            />
          </div>

          {!lockedPricingType && (
            <div className="flex items-center gap-1.5 rounded-2xl border border-[#cbe0d5] bg-[#faf9f5] p-1 md:col-span-3">
              {(["all", "free", "paid"] as const).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => setPricingType(pt)}
                  className={`flex-1 rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    pricingType === pt
                      ? "bg-[#0d7a5f] text-white shadow-sm"
                      : "text-[#4a6157] hover:text-[#14231d]"
                  }`}
                >
                  {pt === "all" ? "All" : pt === "free" ? "Free" : "Paid"}
                </button>
              ))}
            </div>
          )}

          <div
            className={`flex flex-wrap items-center gap-1.5 ${
              lockedPricingType ? "md:col-span-6" : "md:col-span-3"
            }`}
          >
            <button
              type="button"
              onClick={() => setLanguage("all")}
              className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                language === "all"
                  ? "bg-[#14231d] text-white"
                  : "border border-[#cbe0d5] bg-[#faf9f5] text-[#4a6157] hover:border-[#0d7a5f]"
              }`}
            >
              All Languages
            </button>
            {languages.map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => setLanguage(lang.code)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  language === lang.code
                    ? "bg-[#0d7a5f] text-white"
                    : "border border-[#cbe0d5] bg-[#faf9f5] text-[#4a6157] hover:border-[#0d7a5f]"
                }`}
              >
                {lang.native_name}
              </button>
            ))}
          </div>
        </div>

        {/* Category Ribbon */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#e6efea] pt-4">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4a6157]">
            <Filter className="h-3.5 w-3.5 text-[#0d7a5f]" />
            Categories:
          </span>
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              category === "all"
                ? "bg-[#0d7a5f] text-white"
                : "bg-[#f3f1ea] text-[#4a6157] hover:bg-[#e6efea] hover:text-[#0d7a5f]"
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.slug)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                category === cat.slug
                  ? "bg-[#0d7a5f] text-white"
                  : "bg-[#f3f1ea] text-[#4a6157] hover:bg-[#e6efea] hover:text-[#0d7a5f]"
              }`}
            >
              {cat.name}
            </button>
          ))}
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategory("all");
                setLanguage("all");
                if (!lockedPricingType) setPricingType("all");
              }}
              className="ml-auto inline-flex items-center gap-1 rounded-full border border-[#cbe0d5] px-3 py-1 text-xs font-semibold text-[#4a6157] hover:bg-[#faf9f5]"
            >
              <X className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Results Grid */}
      {loading && books.length === 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-96 animate-pulse rounded-3xl border border-[#cbe0d5] bg-white p-5" />
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#cbe0d5] bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e6efea] text-[#0d7a5f]">
            <BookOpen className="h-6 w-6" />
          </div>
          <h3 className="font-display mt-4 text-xl font-bold text-[#14231d]">
            No matching eBooks found
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#4a6157]">
            {hasFilters
              ? "Try clearing your search or selecting a different language or category."
              : "Our digital catalog is managed dynamically by the store administrator. Publish your first eBook from the Admin Dashboard."}
          </p>
          {!hasFilters && (
            <Link
              href="/admin"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0d7a5f] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#095d48]"
            >
              Open Admin Dashboard
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {books.map((book, idx) => (
              <Book3DCard key={book.id} ebook={book} tilt={idx % 2 === 0 ? "left" : "right"} />
            ))}
          </div>
          {books.length < total && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setLimit((prev) => prev + 24)}
                className="rounded-2xl border border-[#0d7a5f] bg-white px-6 py-2.5 text-sm font-semibold text-[#0d7a5f] transition hover:bg-[#e6efea]"
              >
                Load More eBooks ({books.length} of {total})
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
