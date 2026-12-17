"use client";

import { FileText, ImageIcon, QrCode, Trash2, Upload, X } from "lucide-react";
import { useState } from "react";
import type { CategoryDTO, EbookDTO, LanguageDTO } from "@/lib/types";

interface EbookFormModalProps {
  ebook: EbookDTO | null;
  categories: CategoryDTO[];
  languages: LanguageDTO[];
  onClose: () => void;
  onSaved: () => void;
}

export function EbookFormModal({
  ebook,
  categories,
  languages,
  onClose,
  onSaved,
}: EbookFormModalProps) {
  const isEditing = Boolean(ebook);

  const [title, setTitle] = useState(ebook?.title || "");
  const [subtitle, setSubtitle] = useState(ebook?.subtitle || "");
  const [description, setDescription] = useState(ebook?.description || "");
  const [author, setAuthor] = useState(ebook?.author || "ShriRam Digital");
  const [categoryId, setCategoryId] = useState<string>(
    ebook?.category_id ? String(ebook.category_id) : String(categories[0]?.id || "")
  );
  const [languageId, setLanguageId] = useState<string>(
    ebook?.language_id ? String(ebook.language_id) : String(languages[0]?.id || "")
  );
  const [pricingType, setPricingType] = useState<"free" | "paid">(ebook?.pricing_type || "free");
  const [priceInr, setPriceInr] = useState(ebook?.price_inr ? String(ebook.price_inr) : "199");
  const [featuresText, setFeaturesText] = useState(
    ebook?.features?.join("\n") || ""
  );
  const [previewVideoUrl, setPreviewVideoUrl] = useState(ebook?.preview_video_url || "");
  const [pagesCount, setPagesCount] = useState(ebook?.pages_count ? String(ebook.pages_count) : "");
  const [readingTime, setReadingTime] = useState(ebook?.reading_time || "");
  const [isFeatured, setIsFeatured] = useState(ebook?.is_featured ?? false);
  const [isPublished, setIsPublished] = useState(ebook?.is_published ?? true);

  // File inputs
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [posterEnFile, setPosterEnFile] = useState<File | null>(null);
  const [posterHiFile, setPosterHiFile] = useState<File | null>(null);
  const [posterMrFile, setPosterMrFile] = useState<File | null>(null);
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);

  // Remove flags for existing media
  const [removeCover, setRemoveCover] = useState(false);
  const [removePosterEn, setRemovePosterEn] = useState(false);
  const [removePosterHi, setRemovePosterHi] = useState(false);
  const [removePosterMr, setRemovePosterMr] = useState(false);
  const [removeQr, setRemoveQr] = useState(false);
  const [removePdf, setRemovePdf] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("title", title);
      fd.set("subtitle", subtitle);
      fd.set("description", description);
      fd.set("author", author);
      fd.set("categoryId", categoryId);
      fd.set("languageId", languageId);
      fd.set("pricingType", pricingType);
      fd.set("priceInr", pricingType === "paid" ? priceInr : "0");
      fd.set("features", featuresText);
      fd.set("previewVideoUrl", previewVideoUrl);
      fd.set("pagesCount", pagesCount);
      fd.set("readingTime", readingTime);
      fd.set("isFeatured", String(isFeatured));
      fd.set("isPublished", String(isPublished));

      if (coverFile) fd.set("coverImage", coverFile);
      if (posterEnFile) fd.set("posterEn", posterEnFile);
      if (posterHiFile) fd.set("posterHi", posterHiFile);
      if (posterMrFile) fd.set("posterMr", posterMrFile);
      if (qrFile && pricingType === "paid") fd.set("qrImage", qrFile);
      if (pdfFile) fd.set("pdfFile", pdfFile);

      if (removeCover) fd.set("removeCover", "true");
      if (removePosterEn) fd.set("removePosterEn", "true");
      if (removePosterHi) fd.set("removePosterHi", "true");
      if (removePosterMr) fd.set("removePosterMr", "true");
      if (removeQr) fd.set("removeQr", "true");
      if (removePdf) fd.set("removePdf", "true");

      const url = isEditing ? `/api/admin/ebooks/${ebook!.id}` : "/api/admin/ebooks";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, { method, body: fd });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to save eBook.");
        return;
      }
      onSaved();
    } catch {
      setError("Network error while saving eBook.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit eBook" : "Add New eBook"}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#14231d]/45 p-4 backdrop-blur-xs"
    >
      <div className="my-6 w-full max-w-4xl rounded-3xl border border-[#cbe0d5] bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-center justify-between border-b border-[#e6efea] pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#14231d]">
              {isEditing ? `Edit eBook (${ebook?.book_code})` : "Add New eBook"}
            </h2>
            <p className="text-xs text-[#4a6157]">
              Upload protected PDF, 3D cover mockup, 3 language posters, and optional book-specific
              QR.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#cbe0d5] p-2 text-[#4a6157] hover:text-[#14231d]"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {/* Core Info */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#14231d]">eBook Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. AI Business Growth Blueprint for Indian MSMEs"
                className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#14231d]">
                Subtitle (Optional)
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Concise one-line value proposition"
                className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14231d]">Author *</label>
              <input
                type="text"
                required
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#14231d]">Category *</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#14231d]">Language *</label>
                <select
                  value={languageId}
                  onChange={(e) => setLanguageId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
                >
                  {languages.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.native_name})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Pricing & Meta */}
          <div className="grid gap-4 rounded-2xl border border-[#cbe0d5] bg-[#faf9f5] p-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-[#14231d]">Pricing Type *</label>
              <select
                value={pricingType}
                onChange={(e) => setPricingType(e.target.value === "paid" ? "paid" : "free")}
                className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-white px-3 py-2 text-sm focus:border-[#0d7a5f] focus:outline-none"
              >
                <option value="free">Free eBook</option>
                <option value="paid">Paid eBook (₹)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14231d]">
                Price in INR (₹)
              </label>
              <input
                type="number"
                min={pricingType === "paid" ? 1 : 0}
                step="1"
                disabled={pricingType === "free"}
                value={pricingType === "paid" ? priceInr : "0"}
                onChange={(e) => setPriceInr(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-white px-3 py-2 text-sm disabled:opacity-50 focus:border-[#0d7a5f] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14231d]">Pages (Optional)</label>
              <input
                type="number"
                min="1"
                value={pagesCount}
                onChange={(e) => setPagesCount(e.target.value)}
                placeholder="e.g. 64"
                className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-white px-3 py-2 text-sm focus:border-[#0d7a5f] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14231d]">
                Reading Time (Optional)
              </label>
              <input
                type="text"
                value={readingTime}
                onChange={(e) => setReadingTime(e.target.value)}
                placeholder="e.g. 45 mins"
                className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-white px-3 py-2 text-sm focus:border-[#0d7a5f] focus:outline-none"
              />
            </div>
          </div>

          {/* Description & Features */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#14231d]">Description *</label>
              <textarea
                rows={5}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detailed description of the eBook..."
                className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14231d]">
                Key Features / Benefits (one per line)
              </label>
              <textarea
                rows={5}
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
                placeholder={"50+ ready-to-use AI prompts\nStep-by-step WhatsApp automation\nReal Indian MSME case studies"}
                className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#14231d]">
              Preview Video URL (YouTube, Vimeo, or MP4 link — Optional)
            </label>
            <input
              type="url"
              value={previewVideoUrl}
              onChange={(e) => setPreviewVideoUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Protected PDF + 3D Book Cover */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#cbe0d5] bg-[#faf9f5] p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14231d]">
                  <FileText className="h-4 w-4 text-[#0d7a5f]" />
                  Protected PDF File (Max 50 MB)
                </span>
                {ebook?.has_pdf && !removePdf && (
                  <button
                    type="button"
                    onClick={() => setRemovePdf(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove PDF
                  </button>
                )}
              </div>
              {ebook?.has_pdf && !removePdf && !pdfFile && (
                <p className="mt-1.5 text-[11px] text-[#0d7a5f] font-medium">
                  Uploaded: {ebook.pdf_original_name} (
                  {Math.max(1, Math.round((ebook.pdf_size_bytes || 0) / 1024))} KB)
                </p>
              )}
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => {
                  setPdfFile(e.target.files?.[0] || null);
                  setRemovePdf(false);
                }}
                className="mt-2 block w-full text-xs text-[#4a6157] file:mr-3 file:rounded-lg file:border-0 file:bg-[#0d7a5f] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
              />
            </div>

            <div className="rounded-2xl border border-[#cbe0d5] bg-[#faf9f5] p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14231d]">
                  <ImageIcon className="h-4 w-4 text-[#0d7a5f]" />
                  3D Book Cover / Mockup Image
                </span>
                {ebook?.cover_image_path && !removeCover && (
                  <button
                    type="button"
                    onClick={() => setRemoveCover(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                )}
              </div>
              {ebook?.cover_image_path && !removeCover && !coverFile && (
                <p className="mt-1.5 text-[11px] text-[#0d7a5f]">Cover image attached ✓</p>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  setCoverFile(e.target.files?.[0] || null);
                  setRemoveCover(false);
                }}
                className="mt-2 block w-full text-xs text-[#4a6157] file:mr-3 file:rounded-lg file:border-0 file:bg-[#14231d] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
              />
            </div>
          </div>

          {/* 3 Language Poster Slots */}
          <div className="rounded-2xl border border-[#cbe0d5] bg-[#faf9f5] p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-[#0d7a5f]">
              Language Poster Slots (PNG / JPG / WEBP)
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                {
                  label: "English Poster",
                  existing: ebook?.poster_en_path,
                  removed: removePosterEn,
                  setRemoved: setRemovePosterEn,
                  file: posterEnFile,
                  setFile: setPosterEnFile,
                },
                {
                  label: "Hindi (हिन्दी) Poster",
                  existing: ebook?.poster_hi_path,
                  removed: removePosterHi,
                  setRemoved: setRemovePosterHi,
                  file: posterHiFile,
                  setFile: setPosterHiFile,
                },
                {
                  label: "Marathi (मराठी) Poster",
                  existing: ebook?.poster_mr_path,
                  removed: removePosterMr,
                  setRemoved: setRemovePosterMr,
                  file: posterMrFile,
                  setFile: setPosterMrFile,
                },
              ].map((slot) => (
                <div key={slot.label} className="rounded-xl border border-[#cbe0d5] bg-white p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#14231d]">{slot.label}</span>
                    {slot.existing && !slot.removed && (
                      <button
                        type="button"
                        onClick={() => slot.setRemoved(true)}
                        className="text-[11px] font-semibold text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  {slot.existing && !slot.removed && !slot.file && (
                    <p className="mt-1 text-[11px] text-[#0d7a5f]">Uploaded ✓</p>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      slot.setFile(e.target.files?.[0] || null);
                      slot.setRemoved(false);
                    }}
                    className="mt-2 block w-full text-[11px] text-[#4a6157]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Book-Specific QR Upload (Paid Books) */}
          {pricingType === "paid" && (
            <div className="rounded-2xl border border-[#d4a843]/50 bg-[#fbf5e6]/60 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8a6513]">
                    <QrCode className="h-4 w-4" />
                    Book-Specific Payment QR Code (Overrides Global Default QR)
                  </span>
                  <p className="text-[11px] text-[#4a6157]">
                    Leave empty to use the Global Default QR configured in Settings.
                  </p>
                </div>
                {ebook?.qr_image_path && !removeQr && (
                  <button
                    type="button"
                    onClick={() => setRemoveQr(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-red-600 border border-red-200"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove Book QR
                  </button>
                )}
              </div>
              {ebook?.qr_image_path && !removeQr && !qrFile && (
                <div className="mt-2 flex items-center gap-3">
                  <img
                    src={ebook.qr_image_path}
                    alt="Current book QR"
                    className="h-14 w-14 rounded-lg border border-[#cbe0d5] bg-white object-contain p-1"
                  />
                  <span className="text-xs font-medium text-[#0d7a5f]">
                    Book-specific QR active ✓
                  </span>
                </div>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  setQrFile(e.target.files?.[0] || null);
                  setRemoveQr(false);
                }}
                className="mt-3 block w-full text-xs text-[#4a6157] file:mr-3 file:rounded-lg file:border-0 file:bg-[#8a6513] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
              />
            </div>
          )}

          {/* Visibility Checkboxes */}
          <div className="flex flex-wrap gap-6 border-t border-[#e6efea] pt-4">
            <label className="flex items-center gap-2 text-sm font-medium text-[#14231d] cursor-pointer">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 rounded border-[#cbe0d5] text-[#0d7a5f]"
              />
              Published (visible on store)
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-[#14231d] cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 rounded border-[#cbe0d5] text-[#0d7a5f]"
              />
              Feature on Homepage
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#e6efea] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#cbe0d5] px-4 py-2.5 text-sm font-semibold text-[#4a6157] hover:text-[#14231d]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0d7a5f] px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#095d48] disabled:opacity-60"
            >
              <Upload className="h-4 w-4" />
              {saving ? "Saving..." : isEditing ? "Save Changes" : "Create eBook"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
