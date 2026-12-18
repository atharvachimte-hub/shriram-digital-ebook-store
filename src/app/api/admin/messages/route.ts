import { NextResponse } from "next/server";
import { listContactMessages, markContactMessageRead } from "@/lib/admin-repo";
import { getAdminSession } from "@/lib/auth";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const items = await listContactMessages();
  return NextResponse.json({ items });
}

export async function PATCH(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json()) as { id: number; isRead: boolean };
  await markContactMessageRead(Number(body.id), Boolean(body.isRead));
  return NextResponse.json({ ok: true });
}
