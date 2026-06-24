import { NextRequest, NextResponse } from "next/server";
import {
  extractTextFromPdf,
  parseLedgerFromText,
} from "@/lib/ledger-parser";
import {
  checkGuestRateLimit,
  checkUserCredits,
  deductUserCredits,
  hashIp,
  incrementGuestRateLimit,
  logConversion,
} from "@/lib/rate-limit";
import type { UserTier } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { fileBase64, filename, mimeType } = body;

    if (!fileBase64 || !filename) {
      return NextResponse.json(
        { success: false, error: "Missing fileBase64 or filename" },
        { status: 400 }
      );
    }

    const userId = request.headers.get("x-user-id");
    const userTier = (request.headers.get("x-user-tier") ?? "guest") as UserTier;
    const exportFormat = request.headers.get("x-export-format") ?? "xlsx";

    const fileBuffer = Buffer.from(fileBase64, "base64");
    const ext = filename.split(".").pop()?.toLowerCase();

    if (!["pdf", "png", "jpeg", "jpg"].includes(ext ?? "")) {
      return NextResponse.json(
        { success: false, error: "Unsupported file type" },
        { status: 400 }
      );
    }

    let text = "";
    let pageCount = 1;

    if (ext === "pdf") {
      const pdfResult = await extractTextFromPdf(fileBuffer);
      text = pdfResult.text;
      pageCount = pdfResult.pageCount;
    } else {
      text = `[Image OCR placeholder for ${filename}]`;
      pageCount = 1;
    }

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      "127.0.0.1";
    const ipHash = hashIp(ip);

    if (!userId || userTier === "guest") {
      const guestCheck = await checkGuestRateLimit(ipHash);
      if (!guestCheck.allowed || pageCount > 1) {
        return NextResponse.json(
          {
            success: false,
            rateLimitExceeded: true,
            error:
              pageCount > 1
                ? "Guest tier limited to 1 page per 24 hours."
                : "Daily guest conversion limit reached.",
          },
          { status: 429 }
        );
      }
    } else {
      const creditCheck = await checkUserCredits(userId, pageCount, userTier);
      if (!creditCheck.allowed) {
        return NextResponse.json(
          {
            success: false,
            rateLimitExceeded: true,
            error: creditCheck.message,
          },
          { status: 429 }
        );
      }
    }

    const { transactions, warnings } = parseLedgerFromText(text);

    if (!userId || userTier === "guest") {
      await incrementGuestRateLimit(ipHash);
    } else {
      await deductUserCredits(userId, pageCount);
    }

    await logConversion(userId, filename, pageCount, exportFormat);

    return NextResponse.json({
      success: true,
      transactions,
      pageCount,
      warnings,
      filename,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
