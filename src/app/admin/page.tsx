import type { Metadata } from "next";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { getAdminSession, hasAnyAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Dashboard",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const needsSetup = !hasAnyAdmin();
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
