import type { Metadata } from "next";
import { Mail, MapPin, MessageCircle } from "lucide-react";
import { ContactForm } from "@/components/ContactForm";
import { getStoreSettings } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Reach ShriRam Digital E-Book Store on WhatsApp (+91 9860726613) or submit an inquiry.",
};

export default async function ContactPage() {
  const settings = await getStoreSettings();

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <span className="inline-flex rounded-full bg-[#e6efea] px-3 py-1 text-xs font-bold text-[#0d7a5f]">
            Get in Touch
          </span>
          <h1 className="font-display text-3xl font-bold text-[#14231d] sm:text-4xl">
            Contact {settings.brand_name}
          </h1>
          <p className="text-sm leading-relaxed text-[#4a6157]">
            Have questions about an eBook, manual UPI order verification, or bulk/team access?
            Reach out directly on WhatsApp or send us a message using the form.
          </p>

          <div className="space-y-4 rounded-3xl border border-[#cbe0d5] bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e6efea] text-[#0d7a5f]">
                <MessageCircle className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0d7a5f]">
                  WhatsApp Support
                </p>
                <a
                  href={settings.whatsapp_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 block text-base font-bold text-[#14231d] hover:text-[#0d7a5f]"
                >
                  {settings.contact_whatsapp}
                </a>
                <a
                  href={settings.whatsapp_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-block text-xs font-semibold text-[#0d7a5f] underline"
                >
                  Chat on WhatsApp →
                </a>
              </div>
            </div>

            {settings.contact_email && (
              <div className="flex items-start gap-3 border-t border-[#e6efea] pt-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e6efea] text-[#0d7a5f]">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0d7a5f]">
                    Email
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-[#14231d]">
                    {settings.contact_email}
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-start gap-3 border-t border-[#e6efea] pt-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e6efea] text-[#0d7a5f]">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0d7a5f]">
                  Region & Currency
                </p>
                <p className="mt-0.5 text-sm text-[#4a6157]">
                  {settings.business_location} • INR (₹)
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-[#cbe0d5] bg-white p-6 shadow-sm sm:p-8 lg:col-span-7">
          <h2 className="font-display mb-4 text-xl font-bold text-[#14231d]">Send an Inquiry</h2>
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
