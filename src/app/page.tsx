import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Globe,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { Book3DCard } from "@/components/Book3DCard";
import { CatalogExplorer } from "@/components/CatalogExplorer";
import { RevealOnScroll } from "@/components/RevealOnScroll";
import {
  formatINR,
  getStoreSettings,
  listCategories,
  listEbooks,
  listLanguages,
} from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, categories, languages, featuredResult, allResult] = await Promise.all([
    getStoreSettings(),
    listCategories(false),
    listLanguages(false),
    listEbooks({ featuredOnly: true, limit: 6 }),
    listEbooks({ limit: 24 }),
  ]);

  // Hero 3D floating stage books: prefer featured, fallback to latest published
  const heroBooks =
    featuredResult.items.length > 0 ? featuredResult.items.slice(0, 3) : allResult.items.slice(0, 3);

  return (
    <div className="overflow-x-hidden">
      {/* Asymmetric Interactive Digital Library Hero */}
      <section className="relative border-b border-[#cbe0d5] bg-[#faf9f5] pb-16 pt-10 sm:pb-24 sm:pt-16">
        {/* Subtle Sage & Gold Ambient Shapes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-8 h-72 w-72 rounded-full bg-[#e6efea] opacity-80 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-10 bottom-0 h-56 w-56 rounded-full bg-[#fbf5e6] opacity-90 blur-2xl"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          {/* Left Column: Editorial Intro, Quick Search, Multilingual Pills */}
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#cbe0d5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0d7a5f] shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-[#d4a843]" />
              <span>{settings.brand_name}</span>
              <span className="text-[#cbe0d5]">•</span>
              <span className="text-[#4a6157]">{settings.tagline}</span>
            </div>

            <h1 className="font-display text-4xl font-bold leading-[1.12] tracking-tight text-[#14231d] sm:text-5xl lg:text-[3.25rem]">
              An Interactive{" "}
              <span className="text-[#0d7a5f]">Digital Library</span> Built for
              India’s Next-Gen Creators
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#4a6157] sm:text-lg">
              Practical playbooks on Business Growth, Artificial Intelligence, and Digital Tools —
              crafted in <strong className="text-[#14231d]">English</strong>,{" "}
              <strong className="text-[#14231d]">हिन्दी</strong>, and{" "}
              <strong className="text-[#14231d]">मराठी</strong> with transparent INR (₹) pricing.
            </p>

            {/* Quick Search Redirect Form */}
            <form
              action="/categories"
              method="GET"
              className="flex flex-col gap-2 rounded-2xl border border-[#cbe0d5] bg-white p-2 shadow-sm sm:flex-row sm:items-center"
            >
              <input
                type="search"
                name="q"
                placeholder="Search AI guides, business playbooks, or Book ID..."
                aria-label="Quick search eBooks"
                className="flex-1 bg-transparent px-3 py-2 text-sm text-[#14231d] placeholder:text-[#4a6157]/70 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0d7a5f] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#095d48]"
              >
                Explore Library
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Primary CTAs */}
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/free-ebooks"
                className="inline-flex items-center gap-2 rounded-2xl bg-[#0d7a5f] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#095d48]"
              >
                <BookOpen className="h-4 w-4" />
                Free eBooks Library
              </Link>
              <Link
                href="/paid-ebooks"
                className="inline-flex items-center gap-2 rounded-2xl border border-[#d4a843] bg-[#fbf5e6] px-5 py-3 text-sm font-bold text-[#8a6513] transition hover:bg-[#f6ebd0]"
              >
                Premium eBooks (₹)
              </Link>
            </div>

            {/* Language Quick Links */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4a6157]">
                <Globe className="h-3.5 w-3.5 text-[#0d7a5f]" />
                Read in:
              </span>
              {languages.map((lang) => (
                <Link
                  key={lang.id}
                  href={`/categories?language=${lang.code}`}
                  className="rounded-full border border-[#cbe0d5] bg-white px-3 py-1 text-xs font-semibold text-[#14231d] transition hover:border-[#0d7a5f] hover:text-[#0d7a5f]"
                >
                  {lang.native_name}
                </Link>
              ))}
            </div>
          </div>

          {/* Right Column: Dynamic Floating 3D Book Stage */}
          <div className="relative lg:col-span-6">
            <div className="relative mx-auto max-w-lg rounded-[2rem] border border-[#cbe0d5] bg-white/85 p-6 shadow-xl backdrop-blur-sm sm:p-8">
              <div className="mb-5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6efea] px-3 py-1 text-xs font-bold text-[#0d7a5f]">
                  <Compass className="h-3.5 w-3.5" />
                  Interactive Showcase
                </span>
                <span className="text-xs font-medium text-[#4a6157]">
                  {allResult.total} Published {allResult.total === 1 ? "Title" : "Titles"}
                </span>
              </div>

              {heroBooks.length > 0 ? (
                <div className="book-stage grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {heroBooks.slice(0, 2).map((book, idx) => (
                    <Link
                      key={book.id}
                      href={`/books/${book.slug}`}
                      className={`group block rounded-2xl border border-[#cbe0d5] bg-[#faf9f5] p-4 transition hover:border-[#0d7a5f] hover:bg-white ${
                        idx === 0 ? "animate-float-slow" : "animate-float-alt sm:translate-y-4"
                      }`}
                    >
                      <div
                        className={`mx-auto mb-3 aspect-[3/4] w-28 overflow-hidden rounded-r-lg rounded-l-sm border border-[#cbe0d5] shadow-lg ${
                          idx === 0 ? "book-3d-tilt-left" : "book-3d-tilt-right"
                        }`}
                      >
                        {book.cover_image_path ? (
                          <img
                            src={book.cover_image_path}
                            alt={book.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col justify-between bg-[#0d7a5f] p-3 text-white">
                            <span className="font-mono text-[9px] text-[#fbf5e6]">
                              {book.book_code}
                            </span>
                            <p className="font-display text-xs font-bold leading-tight line-clamp-3">
                              {book.title}
                            </p>
                            <span className="text-[9px] opacity-80">{book.language_native_name}</span>
                          </div>
                        )}
                      </div>
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          book.pricing_type === "free"
                            ? "bg-[#e6efea] text-[#0d7a5f]"
                            : "bg-[#fbf5e6] text-[#9b7112]"
                        }`}
                      >
                        {book.pricing_type === "free" ? "FREE" : formatINR(book.price_inr)}
                      </span>
                      <h3 className="font-display mt-1 text-sm font-bold text-[#14231d] line-clamp-1 group-hover:text-[#0d7a5f]">
                        {book.title}
                      </h3>
                      <p className="text-[11px] text-[#4a6157] line-clamp-1">
                        {book.category_name}
                      </p>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="book-stage flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#cbe0d5] bg-[#faf9f5] px-6 py-10 text-center">
                  <div className="animate-float-slow mb-4 flex h-36 w-28 flex-col justify-between rounded-r-xl rounded-l-sm bg-[#0d7a5f] p-3.5 text-left text-white shadow-xl book-3d-tilt-left">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-[#fbf5e6]">
                      ShriRam Digital
                    </span>
                    <p className="font-display text-xs font-bold leading-snug">
                      Dynamic Catalog Ready
                    </p>
                    <span className="text-[9px] text-[#e6efea]">EN • HI • MR</span>
                  </div>
                  <p className="font-display text-base font-bold text-[#14231d]">
                    Your Dynamic eBook Shelf Awaits
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[#4a6157]">
                    No hardcoded books here — add Free or Paid eBooks in the Admin Dashboard to
                    populate this 3D showcase live.
                  </p>
                  <Link
                    href="/admin"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0d7a5f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#095d48]"
                  >
                    Launch Admin Dashboard
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}

              {/* Subtle floating trust strip */}
              <div className="mt-6 grid grid-cols-3 gap-2 border-t border-[#e6efea] pt-4 text-center text-[11px] font-semibold text-[#4a6157]">
                <div className="rounded-xl bg-[#faf9f5] px-2 py-2">
                  <span className="block text-[#0d7a5f]">3 Languages</span>
                  EN • HI • MR
                </div>
                <div className="rounded-xl bg-[#faf9f5] px-2 py-2">
                  <span className="block text-[#0d7a5f]">UPI QR + WA</span>
                  Manual Verify
                </div>
                <div className="rounded-xl bg-[#faf9f5] px-2 py-2">
                  <span className="block text-[#0d7a5f]">Expiring Links</span>
                  Protected PDF
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured eBooks Section */}
      {featuredResult.items.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <RevealOnScroll>
            <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#0d7a5f]">
                  Editor’s Picks
                </span>
                <h2 className="font-display mt-1 text-2xl font-bold text-[#14231d] sm:text-3xl">
                  Featured Digital eBooks
                </h2>
              </div>
              <Link
                href="/categories"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#0d7a5f] hover:underline"
              >
                View full catalog <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featuredResult.items.map((book, idx) => (
                <Book3DCard key={book.id} ebook={book} tilt={idx % 2 === 0 ? "left" : "right"} />
              ))}
            </div>
          </RevealOnScroll>
        </section>
      )}

      {/* Interactive Category & Search Digital Library */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <RevealOnScroll>
          <CatalogExplorer
            initialBooks={allResult.items}
            initialTotal={allResult.total}
            categories={categories}
            languages={languages}
            heading="Browse the Complete eBook Library"
            subheading="Filter dynamically across Free & Premium eBooks, categories, and English, Hindi, or Marathi editions."
          />
        </RevealOnScroll>
      </section>

      {/* Dual Value Proposition: Free Community + Transparent Manual Verification */}
      <section className="border-t border-[#cbe0d5] bg-[#f3f1ea]/70 py-14">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <RevealOnScroll>
            <div className="flex h-full flex-col justify-between rounded-3xl border border-[#cbe0d5] bg-white p-7 shadow-sm">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6efea] px-3 py-1 text-xs font-bold text-[#0d7a5f]">
                  <MessageCircle className="h-3.5 w-3.5" />
                  Free eBooks Community
                </span>
                <h3 className="font-display mt-3 text-2xl font-bold text-[#14231d]">
                  Start Learning Free in Your Preferred Language
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4a6157]">
                  Explore practical beginner guides across Business Growth, AI tools, and digital
                  productivity. Join our WhatsApp Community right from any free book page.
                </p>
              </div>
              <div className="mt-6">
                <Link
                  href="/free-ebooks"
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#0d7a5f] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#095d48]"
                >
                  Browse Free eBooks
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </RevealOnScroll>

          <RevealOnScroll delayMs={100}>
            <div className="flex h-full flex-col justify-between rounded-3xl border border-[#d4a843]/45 bg-white p-7 shadow-sm">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fbf5e6] px-3 py-1 text-xs font-bold text-[#9b7112]">
                  <QrCode className="h-3.5 w-3.5" />
                  Safe Manual UPI & WhatsApp Checkout
                </span>
                <h3 className="font-display mt-3 text-2xl font-bold text-[#14231d]">
                  Verified Orders & Protected PDF Delivery
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-[#4a6157]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0d7a5f]" />
                    <span>Scan the displayed UPI QR code and pay in INR (₹).</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0d7a5f]" />
                    <span>Confirm your order on WhatsApp with pre-filled Title & Book ID.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0d7a5f]" />
                    <span>
                      Receive your private, expiring PDF link immediately after admin verification.
                    </span>
                  </li>
                </ul>
              </div>
              <div className="mt-6">
                <Link
                  href="/paid-ebooks"
                  className="inline-flex items-center gap-2 rounded-2xl border border-[#d4a843] bg-[#fbf5e6] px-5 py-3 text-sm font-bold text-[#8a6513] transition hover:bg-[#f6ebd0]"
                >
                  Explore Premium eBooks
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </RevealOnScroll>
        </div>
      </section>
    </div>
  );
}
