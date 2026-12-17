"use client";

import { BookOpen, Menu, MessageCircle, Search, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

interface NavbarProps {
  brandName: string;
  tagline: string;
  whatsappUrl: string;
}

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/free-ebooks", label: "Free Library" },
  { href: "/paid-ebooks", label: "Premium eBooks" },
  { href: "/categories", label: "Categories" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function Navbar({ brandName, tagline, whatsappUrl }: NavbarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#cbe0d5]/80 bg-[#faf9f5]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3 group" onClick={() => setMobileOpen(false)}>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0d7a5f] text-white shadow-sm transition-transform duration-300 group-hover:scale-105">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="font-display block text-base font-bold tracking-tight text-[#14231d] sm:text-lg">
              {brandName}
            </span>
            <span className="block text-[11px] font-medium tracking-wide text-[#0d7a5f]">
              {tagline}
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          {NAV_LINKS.map((link) => {
            const active =
              link.href === "/" ? pathname === "/" : pathname?.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#e6efea] text-[#0d7a5f]"
                    : "text-[#4a6157] hover:bg-[#f3f1ea] hover:text-[#14231d]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <Link
            href="/categories"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#cbe0d5] bg-white px-3 py-2 text-xs font-semibold text-[#14231d] transition hover:border-[#0d7a5f] hover:text-[#0d7a5f]"
          >
            <Search className="h-3.5 w-3.5" />
            Search
          </Link>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d7a5f] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#095d48]"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </a>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1 rounded-xl border border-[#d4a843]/50 bg-[#fbf5e6] px-3 py-2 text-xs font-semibold text-[#8a6513] transition hover:bg-[#f6ebd0]"
            title="Admin Dashboard"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex items-center justify-center rounded-xl border border-[#cbe0d5] bg-white p-2 text-[#14231d] lg:hidden"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#cbe0d5] bg-white px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => {
              const active =
                link.href === "/" ? pathname === "/" : pathname?.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                    active ? "bg-[#e6efea] text-[#0d7a5f]" : "text-[#14231d] hover:bg-[#f3f1ea]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#e6efea] pt-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0d7a5f] px-3 py-2.5 text-xs font-semibold text-white"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp Support
              </a>
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#d4a843]/50 bg-[#fbf5e6] px-3 py-2.5 text-xs font-semibold text-[#8a6513]"
              >
                <ShieldCheck className="h-4 w-4" />
                Admin Panel
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
