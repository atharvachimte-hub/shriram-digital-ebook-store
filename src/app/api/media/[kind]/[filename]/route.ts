import { NextResponse } from "next/server";
import { readPublicMediaBytes } from "@/lib/storage";

export async function GET(
  _req: Request,
  context: { params: Promise<{ kind: string; filename: string }> }
) {
  const { kind, filename } = await context.params;
  const resolved = await readPublicMediaBytes(kind, filename);
  if (!resolved) {
    return NextResponse.json({ error: "Media not found" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(resolved.buffer), {
    status: 200,
    headers: {
      "Content-Type": resolved.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
