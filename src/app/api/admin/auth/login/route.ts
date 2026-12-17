import { NextResponse } from "next/server";
import {
  checkLoginRateLimit,
  clearLoginFailures,
  hasAnyAdmin,
  recordLoginFailure,
  setAdminCookie,
  verifyPassword,
} from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function POST(req: Request) {
  try {
    if (!(await hasAnyAdmin())) {
      return NextResponse.json(
        { error: "No admin account exists yet. Complete initial setup first.", needsSetup: true },
        { status: 400 }
      );
    }

    const body = (await req.json()) as { email?: string; password?: string };
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    const rateKey = email || "global";
    if (!checkLoginRateLimit(rateKey)) {
      return NextResponse.json(
        { error: "Too many failed login attempts. Please wait 15 minutes." },
        { status: 429 }
      );
    }

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const db = await getDb();
    const admin = await db.get<{
      id: number;
      email: string;
      name: string;
      password_hash: string;
      salt: string;
    }>("SELECT id, email, name, password_hash, salt FROM admins WHERE email = ? LIMIT 1", email);

    if (!admin || !verifyPassword(password, admin.password_hash, admin.salt)) {
      recordLoginFailure(rateKey);
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    clearLoginFailures(rateKey);
    await db.run("UPDATE admins SET last_login_at = datetime('now') WHERE id = ?", admin.id);
    await setAdminCookie({ adminId: Number(admin.id), email: admin.email, name: admin.name });

    return NextResponse.json({
      ok: true,
      admin: { id: Number(admin.id), email: admin.email, name: admin.name },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Login failed.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
