import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = await getDb();
  const items = await db.all("SELECT * FROM contact_messages ORDER BY id DESC LIMIT 200");
  return NextResponse.json({ items });
}

export async function PATCH(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json()) as { id: number; isRead: boolean };
  const db = await getDb();
  await db.run(
    "UPDATE contact_messages SET is_read = ? WHERE id = ?",
    body.isRead ? 1 : 0,
    Number(body.id)
  );
  return NextResponse.json({ ok: true });
}
