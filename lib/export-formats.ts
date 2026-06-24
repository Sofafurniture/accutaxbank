import type { ExportFormat, LedgerTransaction } from "./types";

function escapeCsv(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportToCsv(transactions: LedgerTransaction[]): string {
  const headers = ["Date", "Description", "Debit", "Credit", "Balance"];
  const rows = transactions.map((tx) =>
    [
      tx.date,
      tx.description,
      tx.debit?.toFixed(2) ?? "",
      tx.credit?.toFixed(2) ?? "",
      tx.balance?.toFixed(2) ?? "",
    ]
      .map(escapeCsv)
      .join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}

export function exportToJson(transactions: LedgerTransaction[]): string {
  return JSON.stringify(
    transactions.map(({ rowIndex: _, balanceMismatch: __, ...tx }) => tx),
    null,
    2
  );
}

export function exportToQbo(transactions: LedgerTransaction[]): string {
  const lines = [
    "!Type:Bank",
    "!Account:Bank Statement",
    "!Date:MM/DD/YYYY",
    "!Description:Memo",
    "!Amount:Amount",
  ];
  for (const tx of transactions) {
    const amount = (tx.credit ?? 0) - (tx.debit ?? 0);
    lines.push(
      `D\t${normalizeDate(tx.date)}\t${tx.description.replace(/\t/g, " ")}\t${amount.toFixed(2)}`
    );
  }
  return lines.join("\n");
}

export function exportToOfx(transactions: LedgerTransaction[]): string {
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, "");
  const stmtTrn = transactions
    .map((tx) => {
      const amount = (tx.credit ?? 0) - (tx.debit ?? 0);
      return `<STMTTRN>
<TRNTYPE>${amount >= 0 ? "CREDIT" : "DEBIT"}</TRNTYPE>
<DTPOSTED>${ofxDate(tx.date)}</DTPOSTED>
<TRNAMT>${amount.toFixed(2)}</TRNAMT>
<NAME>${escapeXml(tx.description)}</NAME>
</STMTTRN>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<OFX>
<SIGNONMSGSRSV1>
<SONRS>
<STATUS><CODE>0</CODE></STATUS>
<DTSERVER>${now}</DTSERVER>
</SONRS>
</SIGNONMSGSRSV1>
<BANKMSGSRSV1>
<STMTTRNRS>
<STMTRS>
<CURDEF>USD</CURDEF>
<BANKACCTFROM>
<BANKID>000000000</BANKID>
<ACCTID>0000000000</ACCTID>
<ACCTTYPE>CHECKING</ACCTTYPE>
</BANKACCTFROM>
<BANKTRANLIST>
${stmtTrn}
</BANKTRANLIST>
</STMTRS>
</STMTTRNRS>
</BANKMSGSRSV1>
</OFX>`;
}

export function exportToXlsx(transactions: LedgerTransaction[]): string {
  return exportToCsv(transactions);
}

export function exportLedger(
  transactions: LedgerTransaction[],
  format: ExportFormat
): { content: string; mimeType: string; extension: string } {
  switch (format) {
    case "csv":
      return {
        content: exportToCsv(transactions),
        mimeType: "text/csv",
        extension: "csv",
      };
    case "json":
      return {
        content: exportToJson(transactions),
        mimeType: "application/json",
        extension: "json",
      };
    case "qbo":
      return {
        content: exportToQbo(transactions),
        mimeType: "application/octet-stream",
        extension: "qbo",
      };
    case "ofx":
      return {
        content: exportToOfx(transactions),
        mimeType: "application/x-ofx",
        extension: "ofx",
      };
    case "xlsx":
    default:
      return {
        content: exportToXlsx(transactions),
        mimeType: "text/csv",
        extension: "xlsx",
      };
  }
}

function normalizeDate(date: string): string {
  const d = new Date(date);
  if (!isNaN(d.getTime())) {
    return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
  }
  return date;
}

function ofxDate(date: string): string {
  const d = new Date(date);
  if (!isNaN(d.getTime())) {
    return d.toISOString().slice(0, 10).replace(/-/g, "");
  }
  return date.replace(/[\/\-\.]/g, "").slice(0, 8);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function downloadFile(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
