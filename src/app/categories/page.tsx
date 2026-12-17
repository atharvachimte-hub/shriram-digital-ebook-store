import type { Metadata } from "next";
import { Compass } from "lucide-react";
import { CatalogExplorer } from "@/components/CatalogExplorer";
import { listCategories, listEbooks, listLanguages } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Categories & Search",
  description:
    "Search and filter ShriRam Digital eBooks across Business Growth, AI, Digital Tools, English, Hindi, and Marathi.",
};

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; language?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const initialCategory = sp.category || "all";
  const initialLanguage = sp.language || "all";
  const initialSearch = sp.q || "";

  const [categories, languages, result] = await Promise.all([
    listCategories(false),
    listLanguages(false),
    listEbooks({
      categorySlug: initialCategory,
      languageCode: initialLanguage,
      search: initialSearch,
      limit: 24,
    }),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6efea] px-3 py-1 text-xs font-bold text-[#0d7a5f]">
          <Compass className="h-3.5 w-3.5" />
          Categories & Smart Search
        </span>
        <h1 className="font-display mt-3 text-3xl font-bold text-[#14231d] sm:text-4xl">
          Find the Exact Guide You Need
        </h1>
        <p className="mt-1.5 text-sm text-[#4a6157]">
          Designed to scale smoothly to 100+ eBooks across categories and Indian languages.
        </p>
      </div>

      {/* Category Summary Cards */}
      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {categories.map((cat) => (
          <a
            key={cat.id}
            href={`/categories?category=${cat.slug}`}
            className={`rounded-2xl border p-4 transition ${
              initialCategory === cat.slug
                ? "border-[#0d7a5f] bg-[#e6efea]/60"
                : "border-[#cbe0d5] bg-white hover:border-[#0d7a5f]/60"
            }`}
          >
            <p className="font-display text-sm font-bold text-[#14231d]">{cat.name}</p>
            <p className="mt-1 text-[11px] text-[#4a6157] line-clamp-2">{cat.description}</p>
            <p className="mt-2 text-[11px] font-bold text-[#0d7a5f]">
              {cat.book_count ?? 0} {(cat.book_count ?? 0) === 1 ? "eBook" : "eBooks"}
            </p>
          </a>
        ))}
      </div>

      <CatalogExplorer
        initialBooks={result.items}
        initialTotal={result.total}
        categories={categories}
        languages={languages}
        initialCategory={initialCategory}
        initialLanguage={initialLanguage}
        initialSearch={initialSearch}
      />
    </div>
  );
}
