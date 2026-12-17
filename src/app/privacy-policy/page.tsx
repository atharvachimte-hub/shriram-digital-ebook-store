import type { Metadata } from "next";
import { getStoreSettings } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Privacy Policy for ShriRam Digital E-Book Store — data minimization, explicit consent, and customer data protection.",
};

export default async function PrivacyPolicyPage() {
  const settings = await getStoreSettings();

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <article className="space-y-6 rounded-3xl border border-[#cbe0d5] bg-white p-8 shadow-sm sm:p-12">
        <h1 className="font-display text-3xl font-bold text-[#14231d]">Privacy Policy</h1>
        <p className="text-xs text-[#4a6157]">
          Brand: {settings.brand_name} • Primary Market: {settings.business_location}
        </p>

        <section className="space-y-2 text-sm leading-relaxed text-[#4a6157]">
          <h2 className="font-display text-lg font-bold text-[#14231d]">
            1. Data Minimization & What We Collect
          </h2>
          <p>
            We collect only the minimum information necessary to process your manual eBook orders
            or respond to your support inquiries: your name, WhatsApp/phone number, optional email
            address, and optional payment reference note.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#4a6157]">
          <h2 className="font-display text-lg font-bold text-[#14231d]">2. Explicit Consent</h2>
          <p>
            Before submitting an order confirmation or contact inquiry, you must explicitly check
            our consent box. We record the timestamp of your consent alongside your request and do
            not collect or share personal details without consent.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#4a6157]">
          <h2 className="font-display text-lg font-bold text-[#14231d]">
            3. Confidentiality & No Public Exposure
          </h2>
          <p>
            Customer names, WhatsApp numbers, order references, and inquiry messages are strictly
            stored in our private database and accessible only to authenticated store
            administrators. Customer information is never displayed publicly on the website, sold,
            or shared with third-party marketers.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#4a6157]">
          <h2 className="font-display text-lg font-bold text-[#14231d]">
            4. Protected Digital Delivery
          </h2>
          <p>
            Paid eBook PDF files are stored in protected server storage and delivered strictly via
            expiring, use-limited download links after manual payment verification by our team.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[#4a6157]">
          <h2 className="font-display text-lg font-bold text-[#14231d]">5. Contact for Data Requests</h2>
          <p>
            To request deletion or correction of your order/contact data, please contact us on
            WhatsApp at{" "}
            <a href={settings.whatsapp_url} className="font-semibold text-[#0d7a5f] underline">
              {settings.contact_whatsapp}
            </a>
            {settings.contact_email ? ` or email ${settings.contact_email}` : ""}.
          </p>
        </section>
      </article>
    </div>
  );
}
