"use client";

import { KeyRound, Lock, ShieldCheck, UserPlus } from "lucide-react";
import { useState } from "react";

interface AdminAuthGateProps {
  needsSetup: boolean;
  onAuthenticated: () => void;
}

export function AdminAuthGate({ needsSetup, onAuthenticated }: AdminAuthGateProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [whatsappCommunityUrl, setWhatsappCommunityUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const endpoint = needsSetup ? "/api/admin/auth/setup" : "/api/admin/auth/login";
      const payload = needsSetup
        ? { name, email, password, contactEmail, whatsappCommunityUrl }
        : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string; ok?: boolean };
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }
      onAuthenticated();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-14 sm:px-6">
      <div className="rounded-3xl border border-[#cbe0d5] bg-white p-8 shadow-md">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0d7a5f] text-white">
            {needsSetup ? <UserPlus className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#0d7a5f]">
              ShriRam Digital Admin
            </span>
            <h1 className="font-display text-2xl font-bold text-[#14231d]">
              {needsSetup ? "Initial Secure Admin Setup" : "Administrator Sign In"}
            </h1>
          </div>
        </div>

        <p className="mt-3 text-sm text-[#4a6157]">
          {needsSetup
            ? "Create your store administrator credentials. Passwords are hashed securely with scrypt and never stored in plain text or frontend code."
            : "Sign in with your administrator email and password to manage eBooks, QR codes, and manual order verifications."}
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {needsSetup && (
            <div>
              <label className="block text-xs font-semibold text-[#14231d]">
                Administrator Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Store Owner Name"
                className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#14231d]">Admin Email *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@yourdomain.in"
              className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#14231d]">
              {needsSetup ? "Create Password (min 8 characters) *" : "Password *"}
            </label>
            <input
              type="password"
              required
              minLength={needsSetup ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
            />
          </div>

          {needsSetup && (
            <div className="space-y-4 border-t border-[#e6efea] pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#4a6157]">
                Optional Initial Store Configuration
              </p>
              <div>
                <label className="block text-xs font-semibold text-[#14231d]">
                  Public Contact Email (Optional)
                </label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="support@yourdomain.in"
                  className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14231d]">
                  WhatsApp Community Invite URL (Optional, editable anytime)
                </label>
                <input
                  type="url"
                  value={whatsappCommunityUrl}
                  onChange={(e) => setWhatsappCommunityUrl(e.target.value)}
                  placeholder="https://chat.whatsapp.com/..."
                  className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0d7a5f] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#095d48] disabled:opacity-60"
          >
            {needsSetup ? <ShieldCheck className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}
            {submitting
              ? "Authenticating..."
              : needsSetup
                ? "Create Admin Account & Enter Dashboard"
                : "Sign In to Admin Dashboard"}
          </button>
        </form>
      </div>
    </div>
  );
}
