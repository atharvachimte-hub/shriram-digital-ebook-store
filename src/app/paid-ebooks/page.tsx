import type { Metadata } from "next";
import { ShieldCheck, Sparkles } from "lucide-react";
import { CatalogExplorer } from "@/components/CatalogExplorer";
import { listCategories, listEbooks, listLanguages } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Premium eBooks Store",
  description:
    "Explore premium paid eBooks in INR (₹) for Business Growth, AI Workflows, and Digital Tools with verified manual UPI QR checkout.",
};

export default async function PaidEbooksPage() {
  const [categories, languages, paidBooks] = await Promise.all([
    listCategories(false),
    listLanguages(false),
    listEbooks({ pricingType: "paid", limit: 24 }),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-10 rounded-3xl border border-[#d4a843]/45 bg-[#fbf5e6]/70 p-7 sm:p-10">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#9b7112] shadow-sm border border-[#d4a843]/40">
            <Sparkles className="h-3.5 w-3.5 text-[#d4a843]" />
            Premium Digital Editions
          </span>
          <h1 className="font-display mt-3 text-3xl font-bold text-[#14231d] sm:text-4xl">
            Premium eBooks & Action Playbooks
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4a6157] sm:text-base">
            All prices are displayed transparently in INR (₹). Pay via the book’s UPI QR code,
            confirm your order on WhatsApp, and receive a private expiring download link once our
            admin verifies payment.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-[#0d7a5f] border border-[#cbe0d5]">
            <ShieldCheck className="h-4 w-4" />
            Protected Storage • Admin Payment Verification • Expiring Download Links
          </div>
        </div>
      </div>

      <CatalogExplorer
        initialBooks={paidBooks.items}
        initialTotal={paidBooks.total}
        categories={categories}
        languages={languages}
        lockedPricingType="paid"
      />
    </div>
  );
}
