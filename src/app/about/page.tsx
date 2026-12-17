import type { Metadata } from "next";
import { BookOpen, Globe, Layers, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import Link from "next/link";
import { getStoreSettings } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Learn about ShriRam Digital E-Book Store — practical Business Growth, AI, and Digital Tools knowledge in English, Hindi, and Marathi.",
};

export default async function AboutPage() {
  const settings = await getStoreSettings();

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-[#cbe0d5] bg-white p-8 shadow-sm sm:p-12">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6efea] px-3 py-1 text-xs font-bold text-[#0d7a5f]">
          <Sparkles className="h-3.5 w-3.5 text-[#d4a843]" />
          About {settings.brand_name}
        </span>
        <h1 className="font-display mt-4 text-3xl font-bold text-[#14231d] sm:text-4xl">
          Practical Digital Wisdom for India’s Builders
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4a6157]">
          <strong className="text-[#14231d]">{settings.brand_name}</strong> ({settings.tagline})
          is an Indian digital publishing house dedicated to making modern business growth,
          artificial intelligence, and digital automation accessible in the languages India thinks
          and works in: <strong className="text-[#14231d]">English, हिन्दी, and मराठी</strong>.
        </p>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#cbe0d5] bg-[#faf9f5] p-5">
            <TrendingUp className="h-6 w-6 text-[#0d7a5f]" />
            <h2 className="font-display mt-3 text-lg font-bold text-[#14231d]">
              Business Growth Playbooks
            </h2>
            <p className="mt-1.5 text-sm text-[#4a6157]">
              Action-first guides built for MSMEs, solo founders, educators, and service businesses
              operating across India.
            </p>
          </div>
          <div className="rounded-2xl border border-[#cbe0d5] bg-[#faf9f5] p-5">
            <Layers className="h-6 w-6 text-[#0d7a5f]" />
            <h2 className="font-display mt-3 text-lg font-bold text-[#14231d]">
              AI & Digital Tools
            </h2>
            <p className="mt-1.5 text-sm text-[#4a6157]">
              Step-by-step workflows covering AI assistants, content automation, CRM systems, and
              everyday productivity stacks.
            </p>
          </div>
          <div className="rounded-2xl border border-[#cbe0d5] bg-[#faf9f5] p-5">
            <Globe className="h-6 w-6 text-[#0d7a5f]" />
            <h2 className="font-display mt-3 text-lg font-bold text-[#14231d]">
              Multilingual Editions
            </h2>
            <p className="mt-1.5 text-sm text-[#4a6157]">
              Dedicated English, Hindi, and Marathi editions so complex technical concepts feel
              clear and immediately usable.
            </p>
          </div>
          <div className="rounded-2xl border border-[#cbe0d5] bg-[#faf9f5] p-5">
            <ShieldCheck className="h-6 w-6 text-[#0d7a5f]" />
            <h2 className="font-display mt-3 text-lg font-bold text-[#14231d]">
              Human-Verified Checkout
            </h2>
            <p className="mt-1.5 text-sm text-[#4a6157]">
              Transparent INR (₹) pricing with direct WhatsApp support at{" "}
              {settings.contact_whatsapp} and protected, expiring PDF delivery.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            href="/free-ebooks"
            className="inline-flex items-center gap-2 rounded-2xl bg-[#0d7a5f] px-5 py-3 text-sm font-bold text-white hover:bg-[#095d48]"
          >
            <BookOpen className="h-4 w-4" />
            Explore Free eBooks
          </Link>
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 rounded-2xl border border-[#cbe0d5] bg-white px-5 py-3 text-sm font-bold text-[#14231d] hover:border-[#0d7a5f]"
          >
            Contact Our Team
          </Link>
        </div>
      </div>
    </div>
  );
}
