import type { Metadata } from "next";
import { getStoreSettings } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Terms and Conditions for purchasing and downloading digital eBooks from ShriRam Digital E-Book Store.",
};

export default async function TermsPage() {
  const settings = await getStoreSettings();

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <article className="space-y-6 rounded-3xl border border-[#cbe0d5] bg-white p-8 shadow-sm sm:p-12">
        <h1 className="font-display text-3xl font-bold text-[#14231d]">Terms & Conditions</h1>
        <p className="text-xs text-[#4a6157]">
          {settings.brand_name} ({settings.tagline})
        </p>

        <section className="space-y-2 text-sm leading-relaxed text-[#4a6157]">
          <h2 className="font-display text-lg font-bold text-[#14231d]">1. Digital Products</h2>
          <p>
            All eBooks sold or offered on {settings.brand_name} are digital PDF publications.
            Prices are listed in Indian Rupees (INR / ₹).
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#4a6157]">
          <h2 className="font-display text-lg font-bold text-[#14231d]">
            2. Manual UPI Verification & Delivery
          </h2>
          <p>
            Orders placed via our manual UPI QR + WhatsApp workflow remain in “Pending” status
            until an administrator manually verifies receipt of funds in our bank/UPI account.
            Submitting a form or screenshot does not automatically grant access. Once verified, a
            time-limited and download-limited secure link is provided.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#4a6157]">
          <h2 className="font-display text-lg font-bold text-[#14231d]">3. Personal License</h2>
          <p>
            Each eBook is licensed for single-reader personal or internal business learning.
            Redistribution, public hosting, or commercial resale of downloaded PDFs is strictly
            prohibited.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#4a6157]">
          <h2 className="font-display text-lg font-bold text-[#14231d]">4. Support</h2>
          <p>
            For any issues with payment verification or expired download links, contact us at{" "}
            <a href={settings.whatsapp_url} className="font-semibold text-[#0d7a5f] underline">
              {settings.contact_whatsapp}
            </a>
            .
          </p>
        </section>
      </article>
    </div>
  );
}
