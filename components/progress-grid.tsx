"use client";

import { motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatFileSize } from "@/lib/utils";
import type { FileQueueItem, ProcessingState } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATE_ORDER: ProcessingState[] = [
  "Uploading",
  "Scanning Layers",
  "Aligning Ledger Columns",
  "Reconciling Math",
  "Ready",
];

function stateProgress(state: ProcessingState): number {
  if (state === "Error") return 0;
  const idx = STATE_ORDER.indexOf(state);
  if (idx === -1) return 0;
  return ((idx + 1) / STATE_ORDER.length) * 100;
}

function StateBadge({ state }: { state: ProcessingState }) {
  if (state === "Error") {
    return <Badge variant="destructive">Error</Badge>;
  }
  if (state === "Ready") {
    return <Badge variant="success">Ready</Badge>;
  }
  return (
    <Badge variant="default" className="gap-1">
      <Loader2 className="h-3 w-3 animate-spin" />
      {state}
    </Badge>
  );
}

interface ProgressGridProps {
  items: FileQueueItem[];
}

export function ProgressGrid({ items }: ProgressGridProps) {
  if (!items.length) return null;

  return (
    <div className="space-y-3">
      <div className="hidden grid-cols-[1fr_80px_80px_180px_1fr] gap-4 px-4 text-xs font-medium uppercase tracking-wider text-muted-foreground md:grid">
        <span>Filename</span>
        <span>Size</span>
        <span>Pages</span>
        <span>Status</span>
        <span>Progress</span>
      </div>
      {items.map((item, i) => (
        <motion.div
          key={item.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05 }}
          className="glass-card rounded-lg p-4"
        >
          <div className="grid gap-3 md:grid-cols-[1fr_80px_80px_180px_1fr] md:items-center md:gap-4">
            <div className="flex items-center gap-2 min-w-0">
              {item.state === "Ready" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              ) : item.state === "Error" ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
              ) : (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
              )}
              <span className="truncate text-sm font-medium">{item.filename}</span>
            </div>
            <span className="text-sm text-muted-foreground md:text-foreground">
              {formatFileSize(item.fileSize)}
            </span>
            <span className="text-sm text-muted-foreground md:text-foreground">
              {item.pageCount ?? "—"}
            </span>
            <StateBadge state={item.state} />
            <Progress value={stateProgress(item.state)} className="h-1.5" />
          </div>
          {item.error && (
            <p className="mt-2 text-sm text-destructive">{item.error}</p>
          )}
        </motion.div>
      ))}
    </div>
  );
}
