"use client";

import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  ImageIcon,
  Lock,
  MessageCircle,
  PlayCircle,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatINR, type EbookDTO, type StoreSettings } from "@/lib/types";

function getVideoEmbedInfo(rawUrl: string): {
  type: "youtube" | "vimeo" | "mp4" | "link";
  src: string;
} | null {
  const url = rawUrl.trim();
  if (!url) return null;

  const ytMatch =
    url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{6,})/) ||
    null;
  if (ytMatch) {
    return { type: "youtube", src: `https://www.youtube.com/embed/${ytMatch[1]}` };
  }

  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    return { type: "vimeo", src: `https://player.vimeo.com/video/${vimeoMatch[1]}` };
  }

  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
    return { type: "mp4", src: url };
  }

  return { type: "link", src: url };
}

export function BookDetailInteractive({
  ebook,
  settings,
}: {
  ebook: EbookDTO;
  settings: StoreSettings;
}) {
  const [activePosterLang, setActivePosterLang] = useState<"en" | "hi" | "mr">(() => {
    if (ebook.language_code === "hi" && ebook.poster_hi_path) return "hi";
    if (ebook.language_code === "mr" && ebook.poster_mr_path) return "mr";
    if (ebook.poster_en_path) return "en";
    if (ebook.poster_hi_path) return "hi";
    if (ebook.poster_mr_path) return "mr";
    return "en";
  });

  // Free community warning modal if admin hasn't configured URL yet
  const [communityNotice, setCommunityNotice] = useState(false);

  // Paid order form state
  const [customerName, setCustomerName] = useState("");
  const [customerWhatsapp, setCustomerWhatsapp] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [orderResult, setOrderResult] = useState<{
    orderCode: string;
    whatsappConfirmUrl: string;
    message: string;
  } | null>(null);

  const posterSlots = [
    { key: "en" as const, label: "English", path: ebook.poster_en_path },
    { key: "hi" as const, label: "हिन्दी (Hindi)", path: ebook.poster_hi_path },
    { key: "mr" as const, label: "मराठी (Marathi)", path: ebook.poster_mr_path },
  ];

  const activePoster = posterSlots.find((s) => s.key === activePosterLang);
  const videoInfo = getVideoEmbedInfo(ebook.preview_video_url);

  async function handlePaidOrderSubmit(e: React.FormEvent) {
    e.preventDefault();
    setOrderError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ebookId: ebook.id,
          customerName,
          customerWhatsapp,
          customerEmail,
          paymentReference,
          consentAccepted,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        orderCode?: string;
        whatsappConfirmUrl?: string;
        message?: string;
      };
      if (!res.ok) {
        setOrderError(data.error || "Could not submit order.");
        return;
      }
      if (data.orderCode && data.whatsappConfirmUrl) {
        setOrderResult({
          orderCode: data.orderCode,
          whatsappConfirmUrl: data.whatsappConfirmUrl,
          message: data.message || "",
        });
      }
    } catch {
      setOrderError("Network error while recording order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-12">
      {/* Primary Action Block: Free Community OR Paid Manual Payment */}
      {ebook.pricing_type === "free" ? (
        <div className="rounded-3xl border border-[#0d7a5f]/30 bg-[#e6efea]/65 p-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#0d7a5f] px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
              100% Free eBook
            </span>
            <span className="rounded-full bg-white px-3 py-1 font-mono text-xs font-semibold text-[#14231d]">
              ID: {ebook.book_code}
            </span>
          </div>
          <h2 className="font-display mt-3 text-xl font-bold text-[#14231d]">
            Access This Free Digital Guide
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#4a6157]">
            Join our verified ShriRam Digital WhatsApp Community to get your free copy along with
            weekly updates on Business Growth, AI, and Digital Tools.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {settings.whatsapp_community_url ? (
              <a
                href={settings.whatsapp_community_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#0d7a5f] px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#095d48]"
              >
                <MessageCircle className="h-5 w-5" />
                Join our WhatsApp Community and get your FREE eBook!
                <ExternalLink className="h-4 w-4 opacity-80" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setCommunityNotice(true)}
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#0d7a5f] px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#095d48]"
              >
                <MessageCircle className="h-5 w-5" />
                Join our WhatsApp Community and get your FREE eBook!
              </button>
            )}
          </div>

          {communityNotice && !settings.whatsapp_community_url && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#d4a843]/50 bg-[#fbf5e6] p-4 text-xs text-[#6f500b]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9b7112]" />
              <div>
                <p className="font-semibold">WhatsApp Community Link Not Configured Yet</p>
                <p className="mt-1">
                  The store administrator has not set the WhatsApp Community invite URL yet. You can
                  configure it inside{" "}
                  <Link href="/admin" className="underline font-semibold">
                    Admin Dashboard → Settings
                  </Link>{" "}
                  or reach us on{" "}
                  <a
                    href={settings.whatsapp_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-semibold"
                  >
                    {settings.contact_whatsapp}
                  </a>
                  .
                </p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div
          id="buy-ebook"
          className="rounded-3xl border border-[#d4a843]/55 bg-white p-6 shadow-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6efea] pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#fbf5e6] border border-[#d4a843]/50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#9b7112]">
                  Premium eBook
                </span>
                <span className="rounded-full bg-[#f3f1ea] px-3 py-1 font-mono text-xs font-semibold text-[#14231d]">
                  Book ID: {ebook.book_code}
                </span>
              </div>
              <p className="font-display mt-2 text-3xl font-bold text-[#14231d]">
                {formatINR(ebook.price_inr)}
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-2xl bg-[#e6efea] px-3.5 py-2 text-xs font-semibold text-[#0d7a5f]">
              <Lock className="h-4 w-4" />
              Protected PDF • Manual Verification
            </div>
          </div>

          <div className="mt-5 grid gap-6 lg:grid-cols-12">
            {/* QR Code & Instructions */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-2xl border border-[#cbe0d5] bg-[#faf9f5] p-4 text-center">
                {ebook.effective_qr_image_path ? (
                  <>
                    <div className="mx-auto aspect-square w-48 overflow-hidden rounded-2xl border border-[#cbe0d5] bg-white p-2 shadow-sm">
                      <img
                        src={ebook.effective_qr_image_path}
                        alt={`UPI payment QR code for ${ebook.title}`}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <p className="mt-2.5 text-xs font-semibold text-[#0d7a5f]">
                      {ebook.qr_image_path
                        ? "Book-Specific UPI QR Code"
                        : "ShriRam Digital UPI QR Code"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#4a6157]">
                      Pay exact amount: <strong>{formatINR(ebook.price_inr)}</strong>
                    </p>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <QrCode className="h-10 w-10 text-[#0d7a5f]/60" />
                    <p className="mt-2 text-xs font-semibold text-[#14231d]">
                      Payment QR Pending Admin Upload
                    </p>
                    <p className="mt-1 text-[11px] text-[#4a6157]">
                      Upload a book QR or global default QR in Admin Dashboard.
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#f3f1ea] p-4 text-xs leading-relaxed text-[#4a6157]">
                <p className="font-bold text-[#14231d]">Payment Instructions</p>
                <p className="mt-1.5 whitespace-pre-line">{settings.payment_instructions}</p>
              </div>
            </div>

            {/* Order Details + Explicit Consent + WhatsApp Confirmation */}
            <div className="lg:col-span-7">
              {orderResult ? (
                <div className="rounded-2xl border border-[#0d7a5f]/40 bg-[#e6efea]/60 p-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#0d7a5f]" />
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#0d7a5f]">
                        Order Status: Pending Manual Verification
                      </p>
                      <h3 className="font-display text-lg font-bold text-[#14231d]">
                        Order {orderResult.orderCode} Created
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#4a6157]">
                        {orderResult.message}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-white p-3.5 text-xs text-[#4a6157] border border-[#cbe0d5]">
                    <p>
                      <strong>eBook:</strong> {ebook.title} ({ebook.book_code})
                    </p>
                    <p className="mt-1">
                      <strong>Displayed Price:</strong> {formatINR(ebook.price_inr)}
                    </p>
                    <p className="mt-1 text-[#9b7112]">
                      Note: Sending a screenshot does not automatically unlock the PDF. Our admin
                      verifies the payment in our account and then sends your expiring download
                      link.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <a
                      href={orderResult.whatsappConfirmUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0d7a5f] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#095d48]"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Confirm Your Order on WhatsApp
                      <ExternalLink className="h-4 w-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setOrderResult(null);
                        setPaymentReference("");
                      }}
                      className="rounded-2xl border border-[#cbe0d5] bg-white px-4 py-3 text-xs font-semibold text-[#4a6157] hover:text-[#14231d]"
                    >
                      Place Another Order
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handlePaidOrderSubmit} className="space-y-3.5">
                  <h3 className="font-display text-lg font-bold text-[#14231d]">
                    Step 2: Confirm Your Order Details
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#14231d]">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g. Rajesh Sharma"
                        className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm text-[#14231d] focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#14231d]">
                        WhatsApp Number *
                      </label>
                      <input
                        type="tel"
                        required
                        value={customerWhatsapp}
                        onChange={(e) => setCustomerWhatsapp(e.target.value)}
                        placeholder="+91 98XXXXXXXX"
                        className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm text-[#14231d] focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#14231d]">
                        Email (Optional)
                      </label>
                      <input
                        type="email"
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm text-[#14231d] focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#14231d]">
                        UPI Ref / UTR Note (Optional)
                      </label>
                      <input
                        type="text"
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        placeholder="Last 4-6 digits or note"
                        className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm text-[#14231d] focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 rounded-xl border border-[#cbe0d5] bg-[#faf9f5] p-3 text-xs text-[#4a6157] cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={consentAccepted}
                      onChange={(e) => setConsentAccepted(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-[#cbe0d5] text-[#0d7a5f] focus:ring-[#0d7a5f]"
                    />
                    <span>
                      I explicitly consent to ShriRam Digital collecting my name and WhatsApp
                      number solely to verify my manual payment and deliver this eBook, in
                      accordance with the{" "}
                      <Link href="/privacy-policy" className="font-semibold text-[#0d7a5f] underline">
                        Privacy Policy
                      </Link>
                      .
                    </span>
                  </label>

                  {orderError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                      {orderError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0d7a5f] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#095d48] disabled:opacity-60"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {submitting ? "Recording Order..." : "Confirm Your Order on WhatsApp"}
                  </button>

                  <p className="flex items-center gap-1.5 text-[11px] text-[#4a6157]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0d7a5f]" />
                    Download links are issued only after manual admin payment verification.
                  </p>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Three Language Posters Showcase */}
      <section className="rounded-3xl border border-[#cbe0d5] bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-[#14231d]">
              Language Posters (English • हिन्दी • मराठी)
            </h2>
            <p className="text-xs text-[#4a6157]">
              Inspect edition posters across all three supported regional & global languages.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {posterSlots.map((slot) => (
              <button
                key={slot.key}
                type="button"
                onClick={() => setActivePosterLang(slot.key)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  activePosterLang === slot.key
                    ? "bg-[#0d7a5f] text-white"
                    : "border border-[#cbe0d5] bg-[#faf9f5] text-[#4a6157] hover:border-[#0d7a5f]"
                }`}
              >
                {slot.label} {slot.path ? "✓" : ""}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {posterSlots.map((slot) => {
            const isSelected = slot.key === activePosterLang;
            return (
              <div
                key={slot.key}
                onClick={() => setActivePosterLang(slot.key)}
                className={`cursor-pointer overflow-hidden rounded-2xl border p-3 transition ${
                  isSelected
                    ? "border-[#0d7a5f] bg-[#e6efea]/40 ring-2 ring-[#0d7a5f]/20"
                    : "border-[#cbe0d5] bg-[#faf9f5]"
                }`}
              >
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#14231d]">
                  <span>{slot.label} Poster</span>
                  <span className="text-[11px] text-[#0d7a5f]">
                    {slot.path ? "Uploaded" : "Slot Open"}
                  </span>
                </div>
                {slot.path ? (
                  <img
                    src={slot.path}
                    alt={`${ebook.title} ${slot.label} poster`}
                    className="aspect-[4/5] w-full rounded-xl object-cover bg-white"
                  />
                ) : (
                  <div className="flex aspect-[4/5] w-full flex-col items-center justify-center rounded-xl border border-dashed border-[#cbe0d5] bg-white px-4 text-center text-xs text-[#4a6157]">
                    <ImageIcon className="mb-2 h-7 w-7 text-[#cbe0d5]" />
                    <span>No {slot.label} poster uploaded yet</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {activePoster?.path && (
          <p className="mt-3 text-xs text-[#4a6157]">
            Selected poster: <strong>{activePoster.label}</strong>
          </p>
        )}
      </section>

      {/* Preview Video Section */}
      <section className="rounded-3xl border border-[#cbe0d5] bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <PlayCircle className="h-5 w-5 text-[#0d7a5f]" />
          <h2 className="font-display text-xl font-bold text-[#14231d]">eBook Preview Video</h2>
        </div>

        {videoInfo ? (
          <div className="mt-4 overflow-hidden rounded-2xl border border-[#cbe0d5] bg-[#faf9f5]">
            {videoInfo.type === "youtube" || videoInfo.type === "vimeo" ? (
              <div className="aspect-video w-full">
                <iframe
                  src={videoInfo.src}
                  title={`${ebook.title} preview video`}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : videoInfo.type === "mp4" ? (
              <video src={videoInfo.src} controls className="aspect-video w-full bg-black" />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 p-5">
                <p className="text-sm text-[#4a6157]">
                  Watch the walkthrough preview for this eBook on the external player.
                </p>
                <a
                  href={videoInfo.src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0d7a5f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#095d48]"
                >
                  Open Preview Video
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-dashed border-[#cbe0d5] bg-[#faf9f5] p-6 text-sm text-[#4a6157]">
            No preview video URL has been added for this eBook yet.
          </div>
        )}
      </section>
    </div>
  );
}
