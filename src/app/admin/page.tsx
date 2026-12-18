import type { Metadata } from "next";
import { AlertTriangle } from "lucide-react";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { getAdminSession, hasAnyAdmin } from "@/lib/auth";
import { isVercelEnvironment } from "@/lib/db";
import { isMongoConfigured } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Dashboard",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const missingEnv: string[] = [];
  if (isVercelEnvironment()) {
    if (!isMongoConfigured()) missingEnv.push("MONGODB_URI");
    if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) missingEnv.push("BLOB_READ_WRITE_TOKEN");
    if (!process.env.SESSION_SECRET?.trim() || process.env.SESSION_SECRET.trim().length < 16) {
      missingEnv.push("SESSION_SECRET (32+ chars)");
    }
  }

  if (missingEnv.length > 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-amber-200 bg-white p-8 shadow-sm space-y-4">
          <div className="flex items-center gap-3 text-amber-700">
            <AlertTriangle className="h-6 w-6 shrink-0" />
            <h1 className="font-display text-xl font-bold text-[#14231d]">
              Vercel Persistent Storage Configuration Required
            </h1>
          </div>
          <p className="text-sm text-[#4a6157]">
            Vercel serverless functions have a read-only filesystem at <code>/var/task</code> and
            ephemeral <code>/tmp</code> storage. Configure the following environment variables in
            your Vercel project settings before using the Admin Dashboard:
          </p>
          <ul className="list-disc space-y-1.5 pl-5 font-mono text-xs text-[#14231d]">
            {missingEnv.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  const needsSetup = !(await hasAnyAdmin());
  const session = await getAdminSession();

  return (
    <AdminDashboardClient
      initialNeedsSetup={needsSetup}
      initialAuthenticated={Boolean(session)}
      initialAdmin={
        session ? { id: session.adminId, email: session.email, name: session.name } : null
      }
    />
  );
}
