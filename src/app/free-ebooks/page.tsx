import type { Metadata } from "next";
import { BookOpen, MessageCircle } from "lucide-react";
import { CatalogExplorer } from "@/components/CatalogExplorer";
import { getStoreSettings, listCategories, listEbooks, listLanguages } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Free eBooks Library",
  description:
    "Browse free eBooks on Business Growth, AI, and Digital Tools in English, Hindi, and Marathi from ShriRam Digital.",
};

export default async function FreeEbooksPage() {
  const [settings, categories, languages, freeBooks] = await Promise.all([
    getStoreSettings(),
    listCategories(false),
    listLanguages(false),
    listEbooks({ pricingType: "free", limit: 24 }),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-10 rounded-3xl border border-[#cbe0d5] bg-[#e6efea]/60 p-7 sm:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#0d7a5f] shadow-sm">
              <BookOpen className="h-3.5 w-3.5" />
              Free eBooks Library
            </span>
            <h1 className="font-display mt-3 text-3xl font-bold text-[#14231d] sm:text-4xl">
              Learn Free in English, हिन्दी & मराठी
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#4a6157] sm:text-base">
              Search our free digital handbooks by language or category. Open any book to explore
              key benefits, preview posters, and join our WhatsApp Community to claim your free copy.
            </p>
          </div>
          {settings.whatsapp_community_url && (
            <a
              href={settings.whatsapp_community_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-[#0d7a5f] px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-[#095d48]"
            >
              <MessageCircle className="h-4 w-4" />
              Join our WhatsApp Community and get your FREE eBook!
            </a>
          )}
        </div>
      </div>

      <CatalogExplorer
        initialBooks={freeBooks.items}
        initialTotal={freeBooks.total}
        categories={categories}
        languages={languages}
        lockedPricingType="free"
      />
    </div>
  );
}
