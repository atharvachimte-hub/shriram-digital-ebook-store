import { NextResponse } from "next/server";
import { getAdminSession, hasAnyAdmin } from "@/lib/auth";

export async function GET() {
  try {
    const needsSetup = !(await hasAnyAdmin());
    const session = await getAdminSession();
    return NextResponse.json({
      needsSetup,
      authenticated: Boolean(session),
      admin: session ? { id: session.adminId, email: session.email, name: session.name } : null,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Database unavailable.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
