import type { Handler, HandlerEvent } from "@netlify/functions";
import {
  extractTextFromPdf,
  parseLedgerFromText,
} from "../../lib/ledger-parser";
import {
  checkGuestRateLimit,
  checkUserCredits,
  deductUserCredits,
  hashIp,
  incrementGuestRateLimit,
  logConversion,
} from "../../lib/rate-limit";
import type { UserTier } from "../../lib/types";

const PROCESSING_STATES = [
  "Uploading",
  "Scanning Layers",
  "Aligning Ledger Columns",
  "Reconciling Math",
  "Ready",
] as const;

function getClientIp(event: HandlerEvent): string {
  return (
    event.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    event.headers["client-ip"] ||
    "127.0.0.1"
  );
}

function parseMultipart(
  body: string,
  boundary: string
): { filename: string; contentType: string; data: Buffer } | null {
  const parts = body.split(`--${boundary}`);
  for (const part of parts) {
    if (!part.includes("Content-Disposition")) continue;
    const nameMatch = part.match(/filename="([^"]+)"/);
    const typeMatch = part.match(/Content-Type:\s*([^\r\n]+)/);
    const dataStart = part.indexOf("\r\n\r\n");
    if (dataStart === -1) continue;
    let data = part.slice(dataStart + 4);
    if (data.endsWith("\r\n")) data = data.slice(0, -2);
    if (data.endsWith("--")) data = data.slice(0, -2);
    if (!nameMatch) continue;
    return {
      filename: nameMatch[1],
      contentType: typeMatch?.[1]?.trim() ?? "application/octet-stream",
      data: Buffer.from(data, "binary"),
    };
  }
  return null;
}

const handler: Handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 200,
      headers: corsHeaders(),
      body: "",
    };
  }

  if (event.httpMethod !== "POST") {
    return jsonResponse(405, { success: false, error: "Method not allowed" });
  }

  try {
    const contentType = event.headers["content-type"] ?? "";
    const userId = event.headers["x-user-id"] ?? null;
    const userTier = (event.headers["x-user-tier"] ?? "guest") as UserTier;
    const exportFormat = event.headers["x-export-format"] ?? "xlsx";

    let fileBuffer: Buffer;
    let filename: string;
    let mimeType: string;

    if (contentType.includes("application/json")) {
      const body = JSON.parse(event.body ?? "{}");
      if (!body.fileBase64 || !body.filename) {
        return jsonResponse(400, {
          success: false,
          error: "Missing fileBase64 or filename",
        });
      }
      fileBuffer = Buffer.from(body.fileBase64, "base64");
      filename = body.filename;
      mimeType = body.mimeType ?? "application/pdf";
    } else if (contentType.includes("multipart/form-data")) {
      const boundary = contentType.split("boundary=")[1];
      if (!boundary || !event.body) {
        return jsonResponse(400, {
          success: false,
          error: "Invalid multipart request",
        });
      }
      const isBase64 = event.isBase64Encoded;
      const rawBody = isBase64
        ? Buffer.from(event.body, "base64").toString("binary")
        : event.body;
      const parsed = parseMultipart(rawBody, boundary);
      if (!parsed) {
        return jsonResponse(400, {
          success: false,
          error: "Could not parse uploaded file",
        });
      }
      fileBuffer = parsed.data;
      filename = parsed.filename;
      mimeType = parsed.contentType;
    } else {
      return jsonResponse(400, {
        success: false,
        error: "Unsupported content type",
      });
    }

    const ext = filename.split(".").pop()?.toLowerCase();
    if (!["pdf", "png", "jpeg", "jpg"].includes(ext ?? "")) {
      return jsonResponse(400, {
        success: false,
        error: "Unsupported file type. Accept .pdf, .png, .jpeg",
      });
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

    const ip = getClientIp(event);
    const ipHash = hashIp(ip);

    if (!userId || userTier === "guest") {
      const guestCheck = await checkGuestRateLimit(ipHash);
      if (!guestCheck.allowed || pageCount > 1) {
        return jsonResponse(429, {
          success: false,
          rateLimitExceeded: true,
          error:
            pageCount > 1
              ? "Guest tier limited to 1 page per 24 hours."
              : "Daily guest conversion limit reached. Sign up for more.",
        });
      }
    } else {
      const creditCheck = await checkUserCredits(userId, pageCount, userTier);
      if (!creditCheck.allowed) {
        return jsonResponse(429, {
          success: false,
          rateLimitExceeded: true,
          error: creditCheck.message ?? "Insufficient page credits.",
        });
      }
    }

    const { transactions, warnings } = parseLedgerFromText(text);

    if (!userId || userTier === "guest") {
      await incrementGuestRateLimit(ipHash);
    } else {
      await deductUserCredits(userId, pageCount);
    }

    await logConversion(userId, filename, pageCount, exportFormat);

    return jsonResponse(200, {
      success: true,
      transactions,
      pageCount,
      warnings,
      processingStates: PROCESSING_STATES,
      filename,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return jsonResponse(500, { success: false, error: message });
  }
};

function corsHeaders(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers":
      "Content-Type, x-user-id, x-user-tier, x-export-format",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

function jsonResponse(status: number, body: unknown) {
  return {
    statusCode: status,
    headers: { ...corsHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export { handler };
