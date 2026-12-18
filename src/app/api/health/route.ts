import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/lib/admin-repo";
import { isVercelEnvironment } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const vercel = isVercelEnvironment();
  const hasBlobToken = Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
  const hasSessionSecret = Boolean(
    process.env.SESSION_SECRET?.trim() && process.env.SESSION_SECRET.trim().length >= 16
  );

  const dbHealth = await checkDatabaseHealth();
  const ok =
    dbHealth.connected && (!vercel || (dbHealth.mode === "mongodb" && hasBlobToken && hasSessionSecret));

  return NextResponse.json(
    {
      ok,
      environment: vercel ? "vercel" : "local",
      database: dbHealth,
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
