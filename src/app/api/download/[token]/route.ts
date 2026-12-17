import { NextResponse } from "next/server";
import { validateAndConsumeDownloadToken } from "@/lib/payments";
import { readProtectedPdfBytes } from "@/lib/storage";

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json({ error: "Invalid download token." }, { status: 400 });
  }

  const result = await validateAndConsumeDownloadToken(token);
  if (!result.ok) {
    return NextResponse.json({ error: result.reason }, { status: result.statusCode });
  }

  const buffer = await readProtectedPdfBytes(result.pdfStorageKey);
  if (!buffer) {
    return NextResponse.json({ error: "Protected PDF file missing on storage." }, { status: 404 });
  }

  const safeFilename = result.originalName.replace(/[^a-zA-Z0-9._-]/g, "_");

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${safeFilename}"`,
      "Content-Length": String(buffer.length),
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
