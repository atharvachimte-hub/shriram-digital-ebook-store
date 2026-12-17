import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { getDb, isVercelEnvironment } from "./db";

const SESSION_COOKIE_NAME = "srd_admin_session";
const SECRET_FILE = path.join(process.cwd(), "data", ".session_secret");
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

export interface AdminSession {
  adminId: number;
  email: string;
  name: string;
  exp: number;
}

declare global {
  var __srdSessionSecret: string | undefined;
  var __srdLoginAttempts: Map<string, { count: number; resetAt: number }> | undefined;
}

export function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (globalThis.__srdSessionSecret) {
    return globalThis.__srdSessionSecret;
  }

  if (isVercelEnvironment()) {
    throw new Error(
      "SESSION_SECRET environment variable (minimum 16 characters, recommended 32+) is required on Vercel so admin sessions remain valid across serverless invocations."
    );
  }

  // Local development only: persist a stable dev secret in data/.session_secret
  fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(SECRET_FILE), { recursive: true });
  if (fs.existsSync(/*turbopackIgnore: true*/ SECRET_FILE)) {
    const existing = fs.readFileSync(/*turbopackIgnore: true*/ SECRET_FILE, "utf8").trim();
    if (existing.length >= 32) {
      globalThis.__srdSessionSecret = existing;
      return existing;
    }
  }
  const generated = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(/*turbopackIgnore: true*/ SECRET_FILE, generated, {
    encoding: "utf8",
    mode: 0o600,
  });
  globalThis.__srdSessionSecret = generated;
  return generated;
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { hash, salt };
}

export function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signSessionToken(payload: AdminSession): string {
  const secret = getSessionSecret();
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string | undefined): AdminSession | null {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  let secret: string;
  try {
    secret = getSessionSecret();
  } catch {
    return null;
  }
  const expectedSig = crypto.createHmac("sha256", secret).update(data).digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as AdminSession;
    if (!parsed.adminId || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function requireAdminSession(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}

export async function setAdminCookie(session: Omit<AdminSession, "exp">) {
  const full: AdminSession = {
    ...session,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const token = signSessionToken(full);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function clearAdminCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function hasAnyAdmin(): Promise<boolean> {
  const db = await getDb();
  const row = await db.get<{ c: number }>("SELECT COUNT(*) as c FROM admins");
  return Number(row?.c ?? 0) > 0;
}

export function checkLoginRateLimit(key: string): boolean {
  if (!globalThis.__srdLoginAttempts) {
    globalThis.__srdLoginAttempts = new Map();
  }
  const now = Date.now();
  const entry = globalThis.__srdLoginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    return true;
  }
  return entry.count < 10;
}

export function recordLoginFailure(key: string) {
  if (!globalThis.__srdLoginAttempts) {
    globalThis.__srdLoginAttempts = new Map();
  }
  const now = Date.now();
  const entry = globalThis.__srdLoginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    globalThis.__srdLoginAttempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

export function clearLoginFailures(key: string) {
  globalThis.__srdLoginAttempts?.delete(key);
}
