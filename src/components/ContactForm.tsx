"use client";

import { CheckCircle2, Send } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export function ContactForm() {
  const [name, setName] = useState("");
  const [whatsappOrPhone, setWhatsappOrPhone] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          whatsappOrPhone,
          email,
          subject,
          message,
          consentAccepted,
        }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setError(data.error || "Could not send message.");
        return;
      }
      setSuccess(data.message || "Thank you! Your message has been received.");
      setName("");
      setWhatsappOrPhone("");
      setEmail("");
      setSubject("");
      setMessage("");
      setConsentAccepted(false);
    } catch {
      setError("Network error while sending message.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {success && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#0d7a5f]/30 bg-[#e6efea] p-4 text-sm font-medium text-[#0d7a5f]">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{success}</span>
        </div>
      )}
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-[#14231d]">Full Name *</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#14231d]">
            WhatsApp / Phone Number *
          </label>
          <input
            type="tel"
            required
            value={whatsappOrPhone}
            onChange={(e) => setWhatsappOrPhone(e.target.value)}
            placeholder="+91 98XXXXXXXX"
            className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-[#14231d]">Email (Optional)</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#14231d]">Subject (Optional)</label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Order inquiry, bulk license, etc."
            className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#14231d]">Message *</label>
        <textarea
          rows={4}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="How can ShriRam Digital help you?"
          className="mt-1 w-full rounded-xl border border-[#cbe0d5] bg-[#faf9f5] px-3.5 py-2.5 text-sm focus:border-[#0d7a5f] focus:bg-white focus:outline-none"
        />
      </div>

      <label className="flex items-start gap-2.5 rounded-xl border border-[#cbe0d5] bg-[#faf9f5] p-3 text-xs text-[#4a6157] cursor-pointer">
        <input
          type="checkbox"
          required
          checked={consentAccepted}
          onChange={(e) => setConsentAccepted(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-[#cbe0d5] text-[#0d7a5f]"
        />
        <span>
          I explicitly consent to ShriRam Digital storing my contact details solely to respond to
          this inquiry, as described in our{" "}
          <Link href="/privacy-policy" className="font-semibold text-[#0d7a5f] underline">
            Privacy Policy
          </Link>
          .
        </span>
      </label>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center gap-2 rounded-2xl bg-[#0d7a5f] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#095d48] disabled:opacity-60"
      >
        <Send className="h-4 w-4" />
        {submitting ? "Sending..." : "Send Message"}
      </button>
    </form>
  );
}
