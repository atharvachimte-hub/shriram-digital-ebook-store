import { NextResponse } from "next/server";
import { getDb, getRemoteDbConfig, isVercelEnvironment } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const vercel = isVercelEnvironment();
  const remoteDb = Boolean(getRemoteDbConfig());
  const hasBlobToken = Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
  const hasSessionSecret = Boolean(
    process.env.SESSION_SECRET?.trim() && process.env.SESSION_SECRET.trim().length >= 16
  );

  let dbConnected = false;
  let dbError = "";
  try {
    const db = await getDb();
    await db.get("SELECT 1 as ok");
    dbConnected = true;
  } catch (err) {
    dbError = err instanceof Error ? err.message : "Database connection failed";
  }

  const ok = dbConnected && (!vercel || (remoteDb && hasBlobToken && hasSessionSecret));

  return NextResponse.json(
    {
      ok,
      environment: vercel ? "vercel" : "local",
      database: {
        mode: remoteDb ? "turso-libsql" : vercel ? "unconfigured" : "local-sqlite",
        connected: dbConnected,
        ...(dbError ? { error: dbError } : {}),
      },
      storage: {
        mode: hasBlobToken ? "vercel-blob" : vercel ? "unconfigured" : "local-fs",
      },
      auth: {
        sessionSecretConfigured: hasSessionSecret || !vercel,
      },
    },
    { status: ok ? 200 : 503 }
  );
}
