"use client";

import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  Link2,
  LogOut,
  Mail,
  MessageCircle,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  formatINR,
  type CategoryDTO,
  type EbookDTO,
  type LanguageDTO,
  type OrderDTO,
  type StoreSettings,
} from "@/lib/types";
import { AdminAuthGate } from "./AdminAuthGate";
import { EbookFormModal } from "./EbookFormModal";

type AdminTab = "overview" | "ebooks" | "orders" | "taxonomies" | "settings" | "messages";

interface OverviewData {
  books: {
    total_books: number;
    published_books: number;
    free_books: number;
    paid_books: number;
    featured_books: number;
    total_views: number;
  };
  orders: {
    total_orders: number;
    pending_orders: number;
    verified_orders: number;
    delivered_orders: number;
    verified_revenue_inr: number;
  };
  messages: {
    total_messages: number;
    unread_messages: number;
  };
  activeTokens: number;
  recentOrders: Array<{
    id: number;
    order_code: string;
    book_title_snapshot: string;
    book_code_snapshot: string;
    amount_inr: number;
    customer_name: string;
    status: string;
    created_at: string;
  }>;
}

interface ContactMessageRow {
  id: number;
  name: string;
  whatsapp_or_phone: string;
  email: string;
  subject: string;
  message: string;
  is_read: number;
  created_at: string;
}

export function AdminDashboardClient({
  initialNeedsSetup,
  initialAuthenticated,
  initialAdmin,
}: {
  initialNeedsSetup: boolean;
  initialAuthenticated: boolean;
  initialAdmin: { id: number; email: string; name: string } | null;
}) {
  const [needsSetup, setNeedsSetup] = useState(initialNeedsSetup);
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [admin, setAdmin] = useState(initialAdmin);
  const [tab, setTab] = useState<AdminTab>("overview");

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [ebooks, setEbooks] = useState<EbookDTO[]>([]);
  const [bookSearch, setBookSearch] = useState("");
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [languages, setLanguages] = useState<LanguageDTO[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [messages, setMessages] = useState<ContactMessageRow[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<EbookDTO | null>(null);

  // Order generated download link banner
  const [generatedLinkModal, setGeneratedLinkModal] = useState<{
    orderCode: string;
    downloadUrl: string;
    expiresAt: string;
    maxDownloads: number;
    whatsappSendUrl: string;
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Taxonomy creation forms
  const [newCatName, setNewCatName] = useState("");
  const [newCatDesc, setNewCatDesc] = useState("");
  const [newLangName, setNewLangName] = useState("");
  const [newLangCode, setNewLangCode] = useState("");
  const [newLangNative, setNewLangNative] = useState("");

  // Settings form state
  const [settingsForm, setSettingsForm] = useState<StoreSettings | null>(null);
  const [defaultQrFile, setDefaultQrFile] = useState<File | null>(null);
  const [removeDefaultQr, setRemoveDefaultQr] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState("");
  const [toast, setToast] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  };

  const loadAllData = useCallback(async () => {
    const [ovRes, ebRes, orRes, txRes, stRes, msRes] = await Promise.all([
      fetch("/api/admin/overview"),
      fetch("/api/admin/ebooks"),
      fetch("/api/admin/orders"),
      fetch("/api/admin/taxonomies"),
      fetch("/api/admin/settings"),
      fetch("/api/admin/messages"),
    ]);

    if (ovRes.status === 401) {
      setAuthenticated(false);
      return;
    }

    if (ovRes.ok) setOverview(await ovRes.json());
    if (ebRes.ok) {
      const d = await ebRes.json();
      setEbooks(d.items || []);
    }
    if (orRes.ok) {
      const d = await orRes.json();
      setOrders(d.items || []);
    }
    if (txRes.ok) {
      const d = await txRes.json();
      setCategories(d.categories || []);
      setLanguages(d.languages || []);
    }
    if (stRes.ok) {
      const d = await stRes.json();
      setSettings(d.settings);
      setSettingsForm(d.settings);
    }
    if (msRes.ok) {
      const d = await msRes.json();
      setMessages(d.items || []);
    }
  }, []);

  useEffect(() => {
    if (authenticated) {
      loadAllData();
    }
  }, [authenticated, loadAllData]);

  async function handleAuthenticated() {
    const res = await fetch("/api/admin/auth/status");
    const data = await res.json();
    setNeedsSetup(data.needsSetup);
    setAuthenticated(data.authenticated);
    setAdmin(data.admin);
  }

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    setAuthenticated(false);
    setAdmin(null);
  }

  async function togglePublish(book: EbookDTO) {
    const res = await fetch(`/api/admin/ebooks/${book.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !book.is_published }),
    });
    if (res.ok) {
      showToast(`${book.title} is now ${!book.is_published ? "Published" : "Unpublished"}.`);
      loadAllData();
    }
  }

  async function toggleFeatured(book: EbookDTO) {
    const res = await fetch(`/api/admin/ebooks/${book.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFeatured: !book.is_featured }),
    });
    if (res.ok) {
      showToast(`${book.title} ${!book.is_featured ? "featured on homepage" : "removed from featured"}.`);
      loadAllData();
    }
  }

  async function deleteBook(book: EbookDTO) {
    if (!window.confirm(`Delete "${book.title}" (${book.book_code}) permanently?`)) return;
    const res = await fetch(`/api/admin/ebooks/${book.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast(`Deleted "${book.title}".`);
      loadAllData();
    }
  }

  async function updateOrderStatus(
    order: OrderDTO,
    nextStatus: "Pending" | "Payment Verified" | "Delivered" | "Cancelled",
    generateDownloadLink = false
  ) {
    const res = await fetch(`/api/admin/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus, generateDownloadLink }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Could not update order.");
      return;
    }
    showToast(`Order ${order.order_code} marked as ${nextStatus}.`);
    if (data.downloadInfo) {
      setGeneratedLinkModal({
        orderCode: order.order_code,
        ...data.downloadInfo,
      });
      setCopiedUrl(false);
    }
    loadAllData();
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!settingsForm) return;
    setSettingsNotice("");
    const fd = new FormData();
    (Object.keys(settingsForm) as (keyof StoreSettings)[]).forEach((k) => {
      if (k !== "default_qr_image_path") {
        fd.set(k, settingsForm[k]);
      }
    });
    if (removeDefaultQr) fd.set("removeDefaultQr", "true");
    if (defaultQrFile) fd.set("defaultQrImage", defaultQrFile);

    const res = await fetch("/api/admin/settings", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      setSettingsNotice(data.error || "Failed to save settings.");
      return;
    }
    setDefaultQrFile(null);
    setRemoveDefaultQr(false);
    setSettingsNotice("Settings saved successfully.");
    loadAllData();
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/taxonomies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "category", name: newCatName, description: newCatDesc }),
    });
    if (res.ok) {
      setNewCatName("");
      setNewCatDesc("");
      showToast("Category added.");
      loadAllData();
    }
  }

  async function addLanguage(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/taxonomies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "language",
        name: newLangName,
        code: newLangCode,
        nativeName: newLangNative || newLangName,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Failed to add language.");
      return;
    }
    setNewLangName("");
    setNewLangCode("");
    setNewLangNative("");
    showToast("Language added.");
    loadAllData();
  }

  async function toggleTaxonomy(type: "category" | "language", id: number, isActive: boolean) {
    await fetch("/api/admin/taxonomies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, id, isActive }),
    });
    loadAllData();
  }

  async function markMessageRead(id: number, isRead: boolean) {
    await fetch("/api/admin/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isRead }),
    });
    loadAllData();
  }

  if (!authenticated) {
    return <AdminAuthGate needsSetup={needsSetup} onAuthenticated={handleAuthenticated} />;
  }

  const filteredBooks = ebooks.filter((b) => {
    if (!bookSearch.trim()) return true;
    const q = bookSearch.toLowerCase();
    return (
      b.title.toLowerCase().includes(q) ||
      b.book_code.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.category_name.toLowerCase().includes(q)
    );
  });

  const filteredOrders = orders.filter((o) =>
    orderStatusFilter === "all" ? true : o.status === orderStatusFilter
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Admin Top Header */}
      <div className="mb-6 flex flex-col gap-4 rounded-3xl border border-[#cbe0d5] bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#0d7a5f]">
            ShriRam Digital • Secure Admin Console
          </span>
          <h1 className="font-display text-2xl font-bold text-[#14231d]">
            Welcome, {admin?.name || "Administrator"}
          </h1>
          <p className="text-xs text-[#4a6157]">{admin?.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setEditingBook(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d7a5f] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#095d48]"
          >
            <Plus className="h-4 w-4" />
            Add eBook
          </button>
          <button
            type="button"
            onClick={loadAllData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-xs font-semibold text-[#14231d] hover:border-[#0d7a5f]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {toast && (
        <div className="mb-5 flex items-center gap-2 rounded-2xl border border-[#0d7a5f]/30 bg-[#e6efea] px-4 py-3 text-xs font-semibold text-[#0d7a5f]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      {/* Generated Secure Download Link Banner */}
      {generatedLinkModal && (
        <div className="mb-6 rounded-3xl border border-[#0d7a5f] bg-[#e6efea] p-5 shadow-md">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0d7a5f]">
                Expiring Secure Download Link Ready ({generatedLinkModal.orderCode})
              </p>
              <p className="break-all rounded-xl border border-[#cbe0d5] bg-white px-3 py-2 font-mono text-xs text-[#14231d]">
                {generatedLinkModal.downloadUrl}
              </p>
              <p className="text-[11px] text-[#4a6157]">
                Expires: {new Date(generatedLinkModal.expiresAt).toLocaleString("en-IN")} • Max
                downloads: {generatedLinkModal.maxDownloads}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(generatedLinkModal.downloadUrl);
                  setCopiedUrl(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[#14231d] border border-[#cbe0d5]"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedUrl ? "Copied!" : "Copy Link"}
              </button>
              <a
                href={generatedLinkModal.whatsappSendUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d7a5f] px-4 py-2 text-xs font-bold text-white hover:bg-[#095d48]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Send to Customer on WhatsApp
              </a>
              <button
                type="button"
                onClick={() => setGeneratedLinkModal(null)}
                className="rounded-xl px-2.5 py-2 text-xs font-semibold text-[#4a6157]"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-[#cbe0d5] pb-3">
        {[
          { id: "overview" as const, label: "Overview", icon: BarChart3 },
          { id: "ebooks" as const, label: `eBooks (${ebooks.length})`, icon: BookOpen },
          {
            id: "orders" as const,
            label: `Orders (${overview?.orders.pending_orders ?? 0} Pending)`,
            icon: ShoppingBag,
          },
          { id: "taxonomies" as const, label: "Categories & Languages", icon: Globe },
          { id: "settings" as const, label: "Settings, QR & Community", icon: Settings },
          {
            id: "messages" as const,
            label: `Inquiries (${overview?.messages.unread_messages ?? 0})`,
            icon: Mail,
          },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                active
                  ? "bg-[#0d7a5f] text-white shadow-sm"
                  : "bg-white text-[#4a6157] border border-[#cbe0d5] hover:border-[#0d7a5f]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB: OVERVIEW */}
      {tab === "overview" && overview && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#cbe0d5] bg-white p-5">
              <p className="text-xs font-semibold text-[#4a6157]">Total eBooks</p>
              <p className="font-display mt-1 text-3xl font-bold text-[#14231d]">
                {overview.books.total_books ?? 0}
              </p>
              <p className="mt-1 text-[11px] text-[#0d7a5f]">
                {overview.books.free_books ?? 0} Free • {overview.books.paid_books ?? 0} Paid
              </p>
            </div>
            <div className="rounded-2xl border border-[#cbe0d5] bg-white p-5">
              <p className="text-xs font-semibold text-[#4a6157]">Pending Verification</p>
              <p className="font-display mt-1 text-3xl font-bold text-[#9b7112]">
                {overview.orders.pending_orders ?? 0}
              </p>
              <p className="mt-1 text-[11px] text-[#4a6157]">
                {overview.orders.total_orders ?? 0} total orders
              </p>
            </div>
            <div className="rounded-2xl border border-[#cbe0d5] bg-white p-5">
              <p className="text-xs font-semibold text-[#4a6157]">Verified Revenue</p>
              <p className="font-display mt-1 text-3xl font-bold text-[#0d7a5f]">
                {formatINR(overview.orders.verified_revenue_inr ?? 0)}
              </p>
              <p className="mt-1 text-[11px] text-[#4a6157]">
                {overview.orders.delivered_orders ?? 0} delivered • {overview.activeTokens} active
                links
              </p>
            </div>
            <div className="rounded-2xl border border-[#cbe0d5] bg-white p-5">
              <p className="text-xs font-semibold text-[#4a6157]">Catalog Views</p>
              <p className="font-display mt-1 text-3xl font-bold text-[#14231d]">
                {overview.books.total_views ?? 0}
              </p>
              <p className="mt-1 text-[11px] text-[#4a6157]">
                {overview.books.published_books ?? 0} published •{" "}
                {overview.books.featured_books ?? 0} featured
              </p>
            </div>
          </div>

          <div className="rounded-3xl border border-[#cbe0d5] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#14231d]">Recent Orders</h2>
            {overview.recentOrders.length === 0 ? (
              <p className="mt-3 text-sm text-[#4a6157]">No manual orders placed yet.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#e6efea] text-[#4a6157]">
                      <th className="py-2 pr-4">Order</th>
                      <th className="py-2 pr-4">Customer</th>
                      <th className="py-2 pr-4">eBook</th>
                      <th className="py-2 pr-4">Amount</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.recentOrders.map((o) => (
                      <tr key={o.id} className="border-b border-[#f3f1ea]">
                        <td className="py-2.5 pr-4 font-mono font-semibold">{o.order_code}</td>
                        <td className="py-2.5 pr-4">{o.customer_name}</td>
                        <td className="py-2.5 pr-4">
                          {o.book_title_snapshot} ({o.book_code_snapshot})
                        </td>
                        <td className="py-2.5 pr-4 font-semibold">{formatINR(o.amount_inr)}</td>
                        <td className="py-2.5">
                          <span className="rounded-full bg-[#e6efea] px-2.5 py-0.5 font-semibold text-[#0d7a5f]">
                            {o.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: EBOOKS */}
      {tab === "ebooks" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4a6157]" />
              <input
                type="search"
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
                placeholder="Search eBooks by title, Book ID, author..."
                className="w-full rounded-xl border border-[#cbe0d5] bg-white py-2 pl-9 pr-3 text-sm focus:border-[#0d7a5f] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingBook(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d7a5f] px-4 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-4 w-4" />
              New eBook
            </button>
          </div>

          {filteredBooks.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#cbe0d5] bg-white p-12 text-center">
              <p className="font-display text-lg font-bold text-[#14231d]">No eBooks yet</p>
              <p className="mt-1 text-xs text-[#4a6157]">
                Click “Add eBook” to publish your first Free or Paid digital book.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-3xl border border-[#cbe0d5] bg-white shadow-sm">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e6efea] bg-[#faf9f5] text-[#4a6157]">
                    <th className="px-4 py-3">Book</th>
                    <th className="px-4 py-3">Lang / Cat</th>
                    <th className="px-4 py-3">Pricing</th>
                    <th className="px-4 py-3">Assets</th>
                    <th className="px-4 py-3">Visibility</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBooks.map((book) => (
                    <tr key={book.id} className="border-b border-[#f3f1ea] hover:bg-[#faf9f5]/60">
                      <td className="px-4 py-3">
                        <div className="font-mono text-[10px] font-bold text-[#0d7a5f]">
                          {book.book_code}
                        </div>
                        <Link
                          href={`/books/${book.slug}`}
                          target="_blank"
                          className="font-semibold text-[#14231d] hover:text-[#0d7a5f] hover:underline"
                        >
                          {book.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-[#4a6157]">
                        <div>{book.language_name}</div>
                        <div className="text-[11px]">{book.category_name}</div>
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        {book.pricing_type === "free" ? (
                          <span className="rounded-full bg-[#e6efea] px-2.5 py-0.5 text-[#0d7a5f]">
                            FREE
                          </span>
                        ) : (
                          <span className="rounded-full bg-[#fbf5e6] px-2.5 py-0.5 text-[#9b7112]">
                            {formatINR(book.price_inr)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-[#4a6157]">
                        <div>PDF: {book.has_pdf ? "✓" : "—"}</div>
                        <div>
                          Posters:{" "}
                          {[
                            book.poster_en_path && "EN",
                            book.poster_hi_path && "HI",
                            book.poster_mr_path && "MR",
                          ]
                            .filter(Boolean)
                            .join(", ") || "—"}
                        </div>
                        {book.pricing_type === "paid" && (
                          <div>
                            QR: {book.qr_image_path ? "Custom ✓" : book.effective_qr_image_path ? "Default" : "None"}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            onClick={() => togglePublish(book)}
                            className={`inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              book.is_published
                                ? "bg-[#e6efea] text-[#0d7a5f]"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {book.is_published ? (
                              <>
                                <Eye className="h-3 w-3" /> Published
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-3 w-3" /> Draft
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleFeatured(book)}
                            className={`inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              book.is_featured
                                ? "bg-[#fbf5e6] text-[#9b7112]"
                                : "bg-gray-50 text-gray-500"
                            }`}
                          >
                            <Sparkles className="h-3 w-3" />
                            {book.is_featured ? "Featured" : "Not Featured"}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBook(book);
                              setModalOpen(true);
                            }}
                            className="rounded-lg border border-[#cbe0d5] bg-white p-1.5 text-[#14231d] hover:border-[#0d7a5f]"
                            title="Edit eBook"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteBook(book)}
                            className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                            title="Delete eBook"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: ORDERS & MANUAL PAYMENT VERIFICATION */}
      {tab === "orders" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {["all", "Pending", "Payment Verified", "Delivered", "Cancelled"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setOrderStatusFilter(st)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                  orderStatusFilter === st
                    ? "bg-[#0d7a5f] text-white"
                    : "border border-[#cbe0d5] bg-white text-[#4a6157]"
                }`}
              >
                {st === "all" ? "All Orders" : st}
              </button>
            ))}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#cbe0d5] bg-white p-10 text-center text-sm text-[#4a6157]">
              No orders match the selected filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-[#cbe0d5] bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#14231d]">
                          {order.order_code}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            order.status === "Delivered"
                              ? "bg-[#e6efea] text-[#0d7a5f]"
                              : order.status === "Payment Verified"
                                ? "bg-blue-50 text-blue-700"
                                : order.status === "Cancelled"
                                  ? "bg-red-50 text-red-700"
                                  : "bg-[#fbf5e6] text-[#9b7112]"
                          }`}
                        >
                          {order.status}
                        </span>
                        <span className="text-xs font-bold text-[#14231d]">
                          {formatINR(order.amount_inr)}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#14231d]">
                        {order.book_title_snapshot}{" "}
                        <span className="font-mono text-xs text-[#4a6157]">
                          ({order.book_code_snapshot})
                        </span>
                      </p>
                      <p className="text-xs text-[#4a6157]">
                        Customer: <strong>{order.customer_name}</strong> • WhatsApp:{" "}
                        <strong>{order.customer_whatsapp}</strong>
                        {order.payment_reference ? ` • Ref: ${order.payment_reference}` : ""}
                      </p>
                      <p className="text-[11px] text-[#4a6157]">
                        Consent accepted: {new Date(order.consent_at).toLocaleString("en-IN")} •
                        Active download links: {order.active_tokens ?? 0}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {order.status === "Pending" && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(order, "Payment Verified", true)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d7a5f] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#095d48]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Verify Payment & Generate Link
                        </button>
                      )}
                      {order.status === "Payment Verified" && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateOrderStatus(order, "Delivered", true)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d7a5f] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#095d48]"
                          >
                            Mark Delivered & Send Link
                          </button>
                          <button
                            type="button"
                            onClick={() => updateOrderStatus(order, "Payment Verified", true)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3 py-2 text-xs font-semibold text-[#14231d]"
                          >
                            <Link2 className="h-3.5 w-3.5" />
                            New Link
                          </button>
                        </>
                      )}
                      {order.status === "Delivered" && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(order, "Delivered", true)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3 py-2 text-xs font-semibold text-[#14231d]"
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          Regenerate Link
                        </button>
                      )}
                      {order.status !== "Pending" && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(order, "Pending", false)}
                          className="rounded-xl border border-[#cbe0d5] px-3 py-2 text-xs font-semibold text-[#4a6157]"
                        >
                          Reset Pending
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: CATEGORIES & LANGUAGES */}
      {tab === "taxonomies" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-[#cbe0d5] bg-white p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#14231d]">Categories</h2>
            <form onSubmit={addCategory} className="space-y-2.5 rounded-2xl bg-[#faf9f5] p-4 border border-[#e6efea]">
              <input
                type="text"
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="New category name"
                className="w-full rounded-xl border border-[#cbe0d5] bg-white px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Short description (optional)"
                className="w-full rounded-xl border border-[#cbe0d5] bg-white px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#0d7a5f] px-4 py-2 text-xs font-bold text-white"
              >
                Add Category
              </button>
            </form>

            <ul className="divide-y divide-[#f3f1ea] text-sm">
              {categories.map((cat) => (
                <li key={cat.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-[#14231d]">{cat.name}</p>
                    <p className="text-[11px] text-[#4a6157]">
                      /{cat.slug} • {cat.book_count ?? 0} books
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleTaxonomy("category", cat.id, !cat.is_active)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                      cat.is_active ? "bg-[#e6efea] text-[#0d7a5f]" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {cat.is_active ? "Active" : "Disabled"}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl border border-[#cbe0d5] bg-white p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#14231d]">Languages</h2>
            <form onSubmit={addLanguage} className="space-y-2.5 rounded-2xl bg-[#faf9f5] p-4 border border-[#e6efea]">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={newLangName}
                  onChange={(e) => setNewLangName(e.target.value)}
                  placeholder="Name (e.g. Gujarati)"
                  className="rounded-xl border border-[#cbe0d5] bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={newLangCode}
                  onChange={(e) => setNewLangCode(e.target.value)}
                  placeholder="Code (e.g. gu)"
                  className="rounded-xl border border-[#cbe0d5] bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={newLangNative}
                  onChange={(e) => setNewLangNative(e.target.value)}
                  placeholder="Native (ગુજરાતી)"
                  className="rounded-xl border border-[#cbe0d5] bg-white px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-[#0d7a5f] px-4 py-2 text-xs font-bold text-white"
              >
                Add Language
              </button>
            </form>

            <ul className="divide-y divide-[#f3f1ea] text-sm">
              {languages.map((lang) => (
                <li key={lang.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-[#14231d]">
                      {lang.name} ({lang.native_name})
                    </p>
                    <p className="text-[11px] text-[#4a6157]">
                      Code: {lang.code} • {lang.book_count ?? 0} books
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleTaxonomy("language", lang.id, !lang.is_active)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                      lang.is_active ? "bg-[#e6efea] text-[#0d7a5f]" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {lang.is_active ? "Active" : "Disabled"}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* TAB: SETTINGS, DEFAULT QR & WHATSAPP COMMUNITY */}
      {tab === "settings" && settingsForm && (
        <form
          onSubmit={saveSettings}
          className="space-y-6 rounded-3xl border border-[#cbe0d5] bg-white p-6 shadow-sm sm:p-8"
        >
          <h2 className="font-display text-xl font-bold text-[#14231d]">
            Store Settings, WhatsApp Community & Global Default QR
          </h2>

          {settingsNotice && (
            <div className="rounded-xl border border-[#0d7a5f]/30 bg-[#e6efea] px-4 py-2.5 text-xs font-semibold text-[#0d7a5f]">
              {settingsNotice}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#14231d]">Brand Name</label>
              <input
                type="text"
                value={settingsForm.brand_name}
                onChange={(e) => setSettingsForm({ ...settingsForm, brand_name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14231d]">Tagline</label>
              <input
                type="text"
                value={settingsForm.tagline}
                onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14231d]">
                Contact / WhatsApp Display Number
              </label>
              <input
                type="text"
                value={settingsForm.contact_whatsapp}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, contact_whatsapp: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14231d]">
                WhatsApp Support URL
              </label>
              <input
                type="url"
                value={settingsForm.whatsapp_url}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, whatsapp_url: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#0d7a5f]">
                WhatsApp Community Link (Used on all Free eBooks)
              </label>
              <input
                type="url"
                value={settingsForm.whatsapp_community_url}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, whatsapp_community_url: e.target.value })
                }
                placeholder="https://chat.whatsapp.com/..."
                className="mt-1 w-full rounded-xl border border-[#0d7a5f]/40 bg-[#e6efea]/30 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14231d]">
                Public Support Email (Optional)
              </label>
              <input
                type="email"
                value={settingsForm.contact_email}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, contact_email: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#14231d]">
                  Download Link Expiry (Hours)
                </label>
                <input
                  type="number"
                  min="1"
                  value={settingsForm.download_token_ttl_hours}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, download_token_ttl_hours: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14231d]">
                  Max Downloads / Link
                </label>
                <input
                  type="number"
                  min="1"
                  value={settingsForm.download_max_uses}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, download_max_uses: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3 py-2.5 text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#14231d]">
              Manual Payment Instructions (Displayed on Paid eBooks)
            </label>
            <textarea
              rows={4}
              value={settingsForm.payment_instructions}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, payment_instructions: e.target.value })
              }
              className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm"
            />
          </div>

          {/* Global Default QR Upload */}
          <div className="rounded-2xl border border-[#d4a843]/50 bg-[#fbf5e6]/50 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8a6513]">
                  <QrCode className="h-4 w-4" />
                  Global Default UPI QR Code
                </span>
                <p className="text-[11px] text-[#4a6157]">
                  Used automatically for any Paid eBook that does not have its own specific QR
                  image.
                </p>
              </div>
              {settings?.default_qr_image_path && !removeDefaultQr && (
                <button
                  type="button"
                  onClick={() => setRemoveDefaultQr(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-600"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove Default QR
                </button>
              )}
            </div>
            {settings?.default_qr_image_path && !removeDefaultQr && !defaultQrFile && (
              <div className="mt-3 flex items-center gap-3">
                <img
                  src={settings.default_qr_image_path}
                  alt="Global default QR"
                  className="h-20 w-20 rounded-xl border border-[#cbe0d5] bg-white object-contain p-1"
                />
                <span className="text-xs font-semibold text-[#0d7a5f]">
                  Global Default QR Active ✓
                </span>
              </div>
            )}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                setDefaultQrFile(e.target.files?.[0] || null);
                setRemoveDefaultQr(false);
              }}
              className="mt-3 block w-full text-xs text-[#4a6157]"
            />
          </div>

          <button
            type="submit"
            className="rounded-2xl bg-[#0d7a5f] px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#095d48]"
          >
            Save Store Settings
          </button>
        </form>
      )}

      {/* TAB: MESSAGES */}
      {tab === "messages" && (
        <div className="space-y-3">
          {messages.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#cbe0d5] bg-white p-10 text-center text-sm text-[#4a6157]">
              No customer inquiries yet.
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-2xl border p-5 ${
                  m.is_read ? "border-[#cbe0d5] bg-white" : "border-[#0d7a5f] bg-[#e6efea]/30"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#14231d]">
                      {m.name} • <span className="text-[#0d7a5f]">{m.whatsapp_or_phone}</span>
                      {m.email ? ` • ${m.email}` : ""}
                    </p>
                    {m.subject && <p className="text-xs font-bold text-[#4a6157]">{m.subject}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => markMessageRead(m.id, !m.is_read)}
                    className="rounded-xl border border-[#cbe0d5] bg-white px-3 py-1 text-xs font-semibold text-[#4a6157]"
                  >
                    {m.is_read ? "Mark Unread" : "Mark Read"}
                  </button>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm text-[#4a6157]">{m.message}</p>
              </div>
            ))
          )}
        </div>
      )}

      {modalOpen && (
        <EbookFormModal
          ebook={editingBook}
          categories={categories}
          languages={languages}
          onClose={() => setModalOpen(false)}
          onSaved={() => {
            setModalOpen(false);
            showToast(editingBook ? "eBook updated." : "New eBook created.");
            loadAllData();
          }}
        />
      )}
    </div>
  );
}
