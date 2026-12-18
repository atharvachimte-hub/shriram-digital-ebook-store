import { NextResponse } from "next/server";
import { getAdminOverviewStats } from "@/lib/admin-repo";
import { getAdminSession } from "@/lib/auth";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const overview = await getAdminOverviewStats();
  return NextResponse.json(overview);
}
