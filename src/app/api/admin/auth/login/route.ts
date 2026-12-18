import { NextResponse } from "next/server";
import {
  checkLoginRateLimit,
  clearLoginFailures,
  findAdminByEmail,
  hasAnyAdmin,
  recordLoginFailure,
  setAdminCookie,
  touchAdminLastLogin,
  verifyPassword,
} from "@/lib/auth";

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

    const admin = await findAdminByEmail(email);

    if (!admin || !verifyPassword(password, admin.password_hash, admin.salt)) {
      recordLoginFailure(rateKey);
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    clearLoginFailures(rateKey);
    await touchAdminLastLogin(admin.id);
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
