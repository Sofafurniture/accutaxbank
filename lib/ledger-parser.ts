import type { LedgerTransaction } from "./types";

const DATE_PATTERNS = [
  /(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/,
  /(\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2})/,
  /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4})/i,
];

const AMOUNT_PATTERN = /(-?\$?\s*[\d,]+\.\d{2})/g;
const BALANCE_KEYWORDS = /balance|bal\.|running/i;
const HEADER_KEYWORDS =
  /date|description|details|narration|withdrawal|debit|deposit|credit|amount|balance/i;

export function parseLedgerFromText(rawText: string): {
  transactions: LedgerTransaction[];
  warnings: string[];
} {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const transactions: LedgerTransaction[] = [];
  const warnings: string[] = [];
  let rowIndex = 0;
  let pending: Partial<LedgerTransaction> | null = null;

  for (const line of lines) {
    if (HEADER_KEYWORDS.test(line) && line.split(/\s{2,}|\t/).length >= 3) {
      continue;
    }

    const dateMatch = DATE_PATTERNS.map((p) => line.match(p)).find((m) => m);
    const amounts = [...line.matchAll(AMOUNT_PATTERN)].map((m) =>
      parseAmount(m[1])
    );

    if (dateMatch && amounts.length >= 1) {
      if (pending?.date) {
        transactions.push(finalizeTransaction(pending, rowIndex++));
      }

      const dateStr = dateMatch[1];
      const dateStart = line.indexOf(dateStr);
      const afterDate = line.slice(dateStart + dateStr.length).trim();

      const { description, debit, credit, balance } = extractFields(
        afterDate,
        amounts
      );

      pending = { date: dateStr, description, debit, credit, balance };
    } else if (pending && !looksLikeNewTransaction(line)) {
      pending.description = [pending.description, line].filter(Boolean).join(" ");
    } else if (amounts.length >= 2 && pending) {
      transactions.push(finalizeTransaction(pending, rowIndex++));
      pending = null;
    }
  }

  if (pending?.date) {
    transactions.push(finalizeTransaction(pending, rowIndex++));
  }

  validateBalances(transactions, warnings);

  return { transactions, warnings };
}

function looksLikeNewTransaction(line: string): boolean {
  return DATE_PATTERNS.some((p) => p.test(line));
}

function parseAmount(raw: string): number {
  const cleaned = raw.replace(/[$,\s]/g, "");
  return parseFloat(cleaned);
}

function extractFields(
  text: string,
  amounts: number[]
): {
  description: string;
  debit: number | null;
  credit: number | null;
  balance: number | null;
} {
  let description = text;
  let debit: number | null = null;
  let credit: number | null = null;
  let balance: number | null = null;

  for (const amt of amounts) {
    const amtStr = amt.toFixed(2).replace(/\.00$/, "");
    const idx = description.lastIndexOf(amtStr);
    if (idx !== -1) {
      description = description.slice(0, idx).trim();
    }
  }

  description = description.replace(AMOUNT_PATTERN, "").trim();

  if (amounts.length === 1) {
    const val = amounts[0];
    if (val < 0) debit = Math.abs(val);
    else credit = val;
  } else if (amounts.length === 2) {
    const [a, b] = amounts;
    if (BALANCE_KEYWORDS.test(text)) {
      balance = b;
      if (a < 0) debit = Math.abs(a);
      else credit = a;
    } else {
      debit = a < 0 ? Math.abs(a) : a > 0 ? a : null;
      credit = b > 0 ? b : null;
      balance = null;
    }
  } else if (amounts.length >= 3) {
    debit = amounts[0] > 0 ? amounts[0] : null;
    credit = amounts[1] > 0 ? amounts[1] : null;
    balance = amounts[amounts.length - 1];
  }

  return { description: description || "—", debit, credit, balance };
}

function finalizeTransaction(
  partial: Partial<LedgerTransaction>,
  rowIndex: number
): LedgerTransaction {
  return {
    date: partial.date ?? "",
    description: partial.description ?? "",
    debit: partial.debit ?? null,
    credit: partial.credit ?? null,
    balance: partial.balance ?? null,
    rowIndex,
  };
}

function validateBalances(
  transactions: LedgerTransaction[],
  warnings: string[]
): void {
  let previousBalance: number | null = null;

  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i];
    const debit = tx.debit ?? 0;
    const credit = tx.credit ?? 0;

    if (tx.balance !== null && previousBalance !== null) {
      const expected = previousBalance - debit + credit;
      const diff = Math.abs(expected - tx.balance);
      if (diff > 0.02) {
        tx.balanceMismatch = true;
        warnings.push(
          `Row ${i + 1}: Balance mismatch — expected ${expected.toFixed(2)}, got ${tx.balance.toFixed(2)}`
        );
      }
    }

    if (tx.balance !== null) {
      previousBalance = tx.balance;
    } else if (previousBalance !== null) {
      previousBalance = previousBalance - debit + credit;
      tx.balance = previousBalance;
    }
  }
}

export async function extractTextFromPdf(buffer: Buffer): Promise<{
  text: string;
  pageCount: number;
}> {
  const pdfParse = (await import("pdf-parse")).default as (
    data: Buffer
  ) => Promise<{ text: string; numpages: number }>;
  const result = await pdfParse(buffer);
  return { text: result.text, pageCount: result.numpages };
}

export function extractTextFromImage(): {
  text: string;
  pageCount: number;
} {
  return {
    text: "",
    pageCount: 1,
  };
}
