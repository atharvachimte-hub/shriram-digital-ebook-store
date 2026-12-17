import { BookOpen, Globe, Mail, MapPin, MessageCircle } from "lucide-react";
import Link from "next/link";
import type { StoreSettings } from "@/lib/types";

export function Footer({ settings }: { settings: StoreSettings }) {
  return (
    <footer className="border-t border-[#cbe0d5] bg-[#f3f1ea]/80 text-[#14231d]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0d7a5f] text-white">
                <BookOpen className="h-4 w-4" />
              </div>
              <div>
                <p className="font-display text-base font-bold">{settings.brand_name}</p>
                <p className="text-xs font-medium text-[#0d7a5f]">{settings.tagline}</p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-[#4a6157]">
              Practical digital guides crafted for Indian entrepreneurs, creators, and modern
              professionals in English, हिन्दी, and मराठी.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#cbe0d5] bg-white px-3 py-1 text-xs font-medium text-[#4a6157]">
              <Globe className="h-3.5 w-3.5 text-[#0d7a5f]" />
              English • हिन्दी • मराठी
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0d7a5f]">
              Digital Library
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#4a6157]">
              <li>
                <Link href="/free-ebooks" className="hover:text-[#0d7a5f]">
                  Free eBooks Library
                </Link>
              </li>
              <li>
                <Link href="/paid-ebooks" className="hover:text-[#0d7a5f]">
                  Premium eBooks Store
                </Link>
              </li>
              <li>
                <Link href="/categories" className="hover:text-[#0d7a5f]">
                  Browse by Category & Search
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0d7a5f]">
              Company & Legal
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#4a6157]">
              <li>
                <Link href="/about" className="hover:text-[#0d7a5f]">
                  About ShriRam Digital
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#0d7a5f]">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="hover:text-[#0d7a5f]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#0d7a5f]">
                  Terms & Conditions
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0d7a5f]">
              Support & Orders
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#4a6157]">
              <li className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-[#0d7a5f]" />
                <a
                  href={settings.whatsapp_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#14231d] hover:text-[#0d7a5f]"
                >
                  {settings.contact_whatsapp}
                </a>
              </li>
              {settings.contact_email && (
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[#0d7a5f]" />
                  <span>{settings.contact_email}</span>
                </li>
              )}
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#0d7a5f]" />
                <span>{settings.business_location} • Prices in INR (₹)</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[#cbe0d5] pt-6 text-xs text-[#4a6157] sm:flex-row">
          <p>
            © {new Date().getFullYear()} {settings.brand_name}. All rights reserved.
          </p>
          <p>Manual UPI QR + WhatsApp verification workflow • Protected PDF delivery</p>
        </div>
      </div>
    </footer>
  );
}
