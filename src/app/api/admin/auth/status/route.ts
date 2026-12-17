import { NextResponse } from "next/server";
import { getAdminSession, hasAnyAdmin } from "@/lib/auth";

export async function GET() {
  const needsSetup = !hasAnyAdmin();
  const session = await getAdminSession();
  return NextResponse.json({
    needsSetup,
    authenticated: Boolean(session),
    admin: session ? { id: session.adminId, email: session.email, name: session.name } : null,
  });
}
