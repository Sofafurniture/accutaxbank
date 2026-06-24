export type ProcessingState =
  | "Uploading"
  | "Scanning Layers"
  | "Aligning Ledger Columns"
  | "Reconciling Math"
  | "Ready"
  | "Error";

export type ExportFormat = "xlsx" | "csv" | "json" | "qbo" | "ofx";

export interface LedgerTransaction {
  date: string;
  description: string;
  debit: number | null;
  credit: number | null;
  balance: number | null;
  balanceMismatch?: boolean;
  rowIndex: number;
}

export interface ParsedLedger {
  transactions: LedgerTransaction[];
  pageCount: number;
  warnings: string[];
}

export interface FileQueueItem {
  id: string;
  file: File;
  filename: string;
  fileSize: number;
  pageCount: number | null;
  state: ProcessingState;
  error: string | null;
  transactions: LedgerTransaction[];
  warnings: string[];
}

export interface ExtractLedgerResponse {
  success: boolean;
  transactions: LedgerTransaction[];
  pageCount: number;
  warnings: string[];
  error?: string;
  rateLimitExceeded?: boolean;
}

export type UserTier = "guest" | "free_tier" | "premium";
