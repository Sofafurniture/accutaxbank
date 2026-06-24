"use client";

import { useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { LedgerTransaction } from "@/lib/types";

const ROWS_PER_PAGE = 15;

interface PreviewTableProps {
  transactions: LedgerTransaction[];
  filename?: string;
  onDownload?: () => void;
}

export function PreviewTable({ transactions, filename, onDownload }: PreviewTableProps) {
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(transactions.length / ROWS_PER_PAGE));
  const slice = transactions.slice(
    page * ROWS_PER_PAGE,
    (page + 1) * ROWS_PER_PAGE
  );
  const mismatchCount = transactions.filter((t) => t.balanceMismatch).length;

  if (!transactions.length) return null;

  return (
    <Card className="glass-card overflow-hidden">
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle>Live Preview</CardTitle>
          <CardDescription className="mt-1">
            {transactions.length} transactions extracted
            {filename ? ` from ${filename}` : ""}
            {mismatchCount > 0 && (
              <span className="ml-2 text-amber-600 dark:text-amber-400">
                · {mismatchCount} balance warning{mismatchCount > 1 ? "s" : ""}
              </span>
            )}
          </CardDescription>
        </div>
        {onDownload && (
          <Button onClick={onDownload} size="sm" className="shrink-0">
            <Download className="h-4 w-4" />
            Download
          </Button>
        )}
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/60 bg-muted/30">
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Date</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Description</th>
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">Debit</th>
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">Credit</th>
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">Balance</th>
              </tr>
            </thead>
            <tbody>
              {slice.map((tx, i) => (
                <tr
                  key={`${tx.rowIndex}-${i}`}
                  className={cn(
                    "border-b border-border/40 transition-colors hover:bg-muted/20",
                    tx.balanceMismatch && "bg-amber-500/5"
                  )}
                >
                  <td className="px-4 py-2.5 whitespace-nowrap font-mono text-xs">
                    {tx.date}
                  </td>
                  <td className="px-4 py-2.5 max-w-xs truncate" title={tx.description}>
                    <span className="flex items-center gap-1.5">
                      {tx.balanceMismatch && (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500/70" />
                      )}
                      {tx.description}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs text-red-500/80 dark:text-red-400/80">
                    {tx.debit ? formatCurrency(tx.debit) : "—"}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs text-emerald-600/80 dark:text-emerald-400/80">
                    {tx.credit ? formatCurrency(tx.credit) : "—"}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs">
                    {tx.balance !== null ? formatCurrency(tx.balance) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border/60 px-4 py-3">
            <span className="text-xs text-muted-foreground">
              Showing {page * ROWS_PER_PAGE + 1}–
              {Math.min((page + 1) * ROWS_PER_PAGE, transactions.length)} of{" "}
              {transactions.length}
            </span>
            <div className="flex gap-1">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
