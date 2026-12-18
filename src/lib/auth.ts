import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { getLocalSqliteDb, isDatabaseConfigured, isVercelEnvironment } from "./db";
import { getMongoDb, getNextSequence, isMongoConfigured } from "./mongodb";

const SESSION_COOKIE_NAME = "srd_admin_session";
const SECRET_FILE = path.join(process.cwd(), "data", ".session_secret");
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

export interface AdminSession {
  adminId: number;
  email: string;
  name: string;
  exp: number;
}

export interface AdminRecord {
  id: number;
  email: string;
  name: string;
  password_hash: string;
  salt: string;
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
  if (!isDatabaseConfigured()) {
    throw new Error("MONGODB_URI environment variable is not configured.");
  }
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const count = await db.collection("admins").countDocuments({}, { limit: 1 });
    return count > 0;
  }
  const db = await getLocalSqliteDb();
  const row = await db.get<{ c: number }>("SELECT COUNT(*) as c FROM admins");
  return Number(row?.c ?? 0) > 0;
}

export async function findAdminByEmail(email: string): Promise<AdminRecord | null> {
  const normalized = email.trim().toLowerCase();
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const doc = await db.collection("admins").findOne({ email: normalized });
    if (!doc) return null;
    return {
      id: Number(doc.id),
      email: String(doc.email),
      name: String(doc.name),
      password_hash: String(doc.password_hash),
      salt: String(doc.salt),
    };
  }
  const db = await getLocalSqliteDb();
  const row = await db.get<AdminRecord>(
    "SELECT id, email, name, password_hash, salt FROM admins WHERE email = ? LIMIT 1",
    normalized
  );
  return row ?? null;
}

export async function createAdminUser(params: {
  email: string;
  name: string;
  passwordHash: string;
  salt: string;
}): Promise<number> {
  const now = new Date().toISOString();
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const id = await getNextSequence(db, "admins");
    await db.collection("admins").insertOne({
      id,
      email: params.email,
      name: params.name,
      password_hash: params.passwordHash,
      salt: params.salt,
      created_at: now,
      last_login_at: now,
    });
    return id;
  }
  const db = await getLocalSqliteDb();
  const result = await db.run(
    `INSERT INTO admins (email, name, password_hash, salt, last_login_at)
     VALUES (?, ?, ?, ?, datetime('now'))`,
    params.email,
    params.name,
    params.passwordHash,
    params.salt
  );
  return Number(result.lastInsertRowid);
}

export async function touchAdminLastLogin(adminId: number): Promise<void> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    await db
      .collection("admins")
      .updateOne({ id: adminId }, { $set: { last_login_at: new Date().toISOString() } });
    return;
  }
  const db = await getLocalSqliteDb();
  await db.run("UPDATE admins SET last_login_at = datetime('now') WHERE id = ?", adminId);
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
