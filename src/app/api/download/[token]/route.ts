import fs from "node:fs";
import { NextResponse } from "next/server";
import { validateAndConsumeDownloadToken } from "@/lib/payments";
import { resolveProtectedPdfFile } from "@/lib/storage";

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json({ error: "Invalid download token." }, { status: 400 });
  }

  const result = validateAndConsumeDownloadToken(token);
  if (!result.ok) {
    return NextResponse.json({ error: result.reason }, { status: result.statusCode });
  }

  const pdfPath = resolveProtectedPdfFile(result.pdfStorageKey);
  if (!pdfPath) {
    return NextResponse.json({ error: "Protected PDF file missing on server." }, { status: 404 });
  }

  const buffer = fs.readFileSync(pdfPath);
  const safeFilename = result.originalName.replace(/[^a-zA-Z0-9._-]/g, "_");

  return new NextResponse(buffer, {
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
