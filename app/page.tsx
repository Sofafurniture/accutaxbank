"use client";

import { useCallback, useState } from "react";
import { motion } from "framer-motion";
import { Layers, Sparkles, Shield, Zap } from "lucide-react";
import { Dropzone } from "@/components/dropzone";
import { ProgressGrid } from "@/components/progress-grid";
import { FormatToggle } from "@/components/format-toggle";
import { PreviewTable } from "@/components/preview-table";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { exportLedger, downloadFile } from "@/lib/export-formats";
import type {
  ExportFormat,
  FileQueueItem,
  LedgerTransaction,
  ProcessingState,
} from "@/lib/types";

const PROCESSING_STATES: ProcessingState[] = [
  "Uploading",
  "Scanning Layers",
  "Aligning Ledger Columns",
  "Reconciling Math",
  "Ready",
];

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(",")[1]);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function HomePage() {
  const [queue, setQueue] = useState<FileQueueItem[]>([]);
  const [format, setFormat] = useState<ExportFormat>("xlsx");
  const [previewTx, setPreviewTx] = useState<LedgerTransaction[]>([]);
  const [previewFile, setPreviewFile] = useState<string>("");
  const [isProcessing, setIsProcessing] = useState(false);

  const updateItem = useCallback(
    (id: string, patch: Partial<FileQueueItem>) => {
      setQueue((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const processFile = useCallback(
    async (item: FileQueueItem) => {
      for (const state of PROCESSING_STATES.slice(0, -1)) {
        updateItem(item.id, { state });
        await sleep(state === "Uploading" ? 400 : 600);
      }

      try {
        const base64 = await fileToBase64(item.file);
        const res = await fetch("/api/extract-ledger", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-user-tier": "guest",
            "x-export-format": format,
          },
          body: JSON.stringify({
            fileBase64: base64,
            filename: item.filename,
            mimeType: item.file.type,
          }),
        });

        const data = await res.json();

        if (!res.ok || !data.success) {
          updateItem(item.id, {
            state: "Error",
            error: data.error ?? "Processing failed",
          });
          return;
        }

        updateItem(item.id, {
          state: "Ready",
          pageCount: data.pageCount,
          transactions: data.transactions,
          warnings: data.warnings ?? [],
          error: null,
        });

        setPreviewTx(data.transactions);
        setPreviewFile(item.filename);
      } catch (err) {
        updateItem(item.id, {
          state: "Error",
          error: err instanceof Error ? err.message : "Network error",
        });
      }
    },
    [format, updateItem]
  );

  const handleFiles = useCallback(
    async (files: File[]) => {
      const newItems: FileQueueItem[] = files.map((file) => ({
        id: crypto.randomUUID(),
        file,
        filename: file.name,
        fileSize: file.size,
        pageCount: null,
        state: "Uploading" as ProcessingState,
        error: null,
        transactions: [],
        warnings: [],
      }));

      setQueue((prev) => [...prev, ...newItems]);
      setIsProcessing(true);

      for (const item of newItems) {
        await processFile(item);
      }

      setIsProcessing(false);
    },
    [processFile]
  );

  const handleDownload = useCallback(() => {
    if (!previewTx.length) return;
    const { content, mimeType, extension } = exportLedger(previewTx, format);
    const baseName = previewFile.replace(/\.[^.]+$/, "") || "statement";
    downloadFile(content, `${baseName}.${extension}`, mimeType);
  }, [previewTx, format, previewFile]);

  return (
    <div className="min-h-screen gradient-mesh">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Layers className="h-4 w-4" />
            </div>
            <span className="font-semibold tracking-tight">LedgerFlow</span>
          </div>
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            <a href="#workspace" className="hover:text-foreground transition-colors">Workspace</a>
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a>
          </nav>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm">Sign in</Button>
            <Button size="sm">Upgrade</Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12">
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-12 text-center"
        >
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            Premium bank statement conversion
          </div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Transform statements into
            <span className="block bg-gradient-to-r from-primary to-violet-400 bg-clip-text text-transparent">
              structured ledger data
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            Upload PDF or photo snapshots. Extract transactions with balance validation.
            Export to Excel, CSV, JSON, QuickBooks, or Xero.
          </p>
        </motion.section>

        <section id="workspace" className="space-y-6">
          <Card className="glass-card">
            <CardHeader>
              <CardTitle>Output Format</CardTitle>
              <CardDescription>
                Choose your export format — applies to all conversions
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FormatToggle value={format} onChange={setFormat} />
            </CardContent>
          </Card>

          <Card className="glass-card">
            <CardHeader>
              <CardTitle>Upload Workspace</CardTitle>
              <CardDescription>
                Drop one or more bank statements to begin parsing
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <Dropzone onFiles={handleFiles} disabled={isProcessing} />
              <ProgressGrid items={queue} />
            </CardContent>
          </Card>

          {previewTx.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <PreviewTable
                transactions={previewTx}
                filename={previewFile}
                onDownload={handleDownload}
              />
            </motion.div>
          )}
        </section>

        <section id="features" className="mt-20 grid gap-6 sm:grid-cols-3">
          {[
            {
              icon: Zap,
              title: "Multi-bank parsing",
              desc: "Fuzzy layout detection for global banking formats with wrapped-line merging.",
            },
            {
              icon: Shield,
              title: "Balance validation",
              desc: "Every row checked: Previous Balance − Debit + Credit = Current Balance.",
            },
            {
              icon: Layers,
              title: "Batch processing",
              desc: "Upload multiple statements at once with per-file progress tracking.",
            },
          ].map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
            >
              <Card className="glass-card h-full">
                <CardContent className="pt-6">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <f.icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold">{f.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{f.desc}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </section>

        <section id="pricing" className="mt-20 mb-12">
          <h2 className="mb-6 text-center text-2xl font-bold">Simple pricing</h2>
          <div className="grid gap-6 sm:grid-cols-3">
            {[
              { tier: "Guest", pages: "1 page / day", price: "Free" },
              { tier: "Free", pages: "5 pages / month", price: "Free" },
              { tier: "Premium", pages: "500 pages / month", price: "$19/mo" },
            ].map((p) => (
              <Card key={p.tier} className="glass-card text-center">
                <CardContent className="pt-6">
                  <p className="text-sm font-medium text-primary">{p.tier}</p>
                  <p className="mt-2 text-3xl font-bold">{p.price}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{p.pages}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border/60 py-6 text-center text-sm text-muted-foreground">
        LedgerFlow — Bank Statement Converter
      </footer>
    </div>
  );
}
