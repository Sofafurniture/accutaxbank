"use client";

import { cn } from "@/lib/utils";
import type { ExportFormat } from "@/lib/types";

const FORMATS: { id: ExportFormat; label: string; ext: string }[] = [
  { id: "xlsx", label: "Excel", ext: ".xlsx" },
  { id: "csv", label: "CSV", ext: ".csv" },
  { id: "json", label: "JSON", ext: ".json" },
  { id: "qbo", label: "QuickBooks", ext: ".qbo" },
  { id: "ofx", label: "Xero", ext: ".ofx" },
];

interface FormatToggleProps {
  value: ExportFormat;
  onChange: (format: ExportFormat) => void;
}

export function FormatToggle({ value, onChange }: FormatToggleProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {FORMATS.map((fmt) => (
        <button
          key={fmt.id}
          type="button"
          onClick={() => onChange(fmt.id)}
          className={cn(
            "rounded-lg border px-4 py-2 text-sm font-medium transition-all duration-200",
            value === fmt.id
              ? "border-primary bg-primary/10 text-primary shadow-sm"
              : "border-border/60 bg-card/50 text-muted-foreground hover:border-primary/30 hover:text-foreground"
          )}
        >
          {fmt.label}
          <span className="ml-1.5 text-xs opacity-60">{fmt.ext}</span>
        </button>
      ))}
    </div>
  );
}
