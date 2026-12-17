import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const items = db.prepare("SELECT * FROM contact_messages ORDER BY id DESC LIMIT 200").all();
  return NextResponse.json({ items });
}

export async function PATCH(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json()) as { id: number; isRead: boolean };
  const db = getDb();
  db.prepare("UPDATE contact_messages SET is_read = ? WHERE id = ?").run(
    body.isRead ? 1 : 0,
    Number(body.id)
  );
  return NextResponse.json({ ok: true });
}
