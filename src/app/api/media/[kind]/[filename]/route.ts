import fs from "node:fs";
import { NextResponse } from "next/server";
import { resolvePublicMediaFile } from "@/lib/storage";

export async function GET(
  _req: Request,
  context: { params: Promise<{ kind: string; filename: string }> }
) {
  const { kind, filename } = await context.params;
  const resolved = resolvePublicMediaFile(kind, filename);
  if (!resolved) {
    return NextResponse.json({ error: "Media not found" }, { status: 404 });
  }

  const buffer = fs.readFileSync(resolved.fullPath);
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": resolved.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
