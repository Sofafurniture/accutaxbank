"use client";

import { useCallback, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, FileText, ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ACCEPTED = {
  "application/pdf": [".pdf"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
};

interface DropzoneProps {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
}

export function Dropzone({ onFiles, disabled }: DropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = useCallback(
    (fileList: FileList | null) => {
      if (!fileList || disabled) return;
      const valid = Array.from(fileList).filter((f) => {
        const ext = f.name.split(".").pop()?.toLowerCase();
        return ["pdf", "png", "jpeg", "jpg"].includes(ext ?? "");
      });
      if (valid.length) onFiles(valid);
    },
    [onFiles, disabled]
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={cn(
        "relative rounded-xl border-2 border-dashed transition-all duration-300",
        isDragging
          ? "border-primary bg-primary/5 scale-[1.01]"
          : "border-border/80 hover:border-primary/40 hover:bg-accent/30",
        disabled && "opacity-50 pointer-events-none"
      )}
    >
      <label className="flex cursor-pointer flex-col items-center justify-center gap-4 px-6 py-14">
        <motion.div
          animate={isDragging ? { scale: 1.1, y: -4 } : { scale: 1, y: 0 }}
          className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"
        >
          <Upload className="h-6 w-6" />
        </motion.div>
        <div className="text-center">
          <p className="text-base font-medium">
            Drop bank statements here
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            PDF, PNG, or JPEG — batch upload supported
          </p>
        </div>
        <div className="flex gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <FileText className="h-3.5 w-3.5" /> PDF
          </span>
          <span className="flex items-center gap-1">
            <ImageIcon className="h-3.5 w-3.5" /> PNG / JPEG
          </span>
        </div>
        <input
          type="file"
          multiple
          accept={Object.values(ACCEPTED).flat().join(",")}
          className="sr-only"
          disabled={disabled}
          onChange={(e) => handleFiles(e.target.files)}
        />
      </label>
      <AnimatePresence>
        {isDragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-primary/30"
          />
        )}
      </AnimatePresence>
    </div>
  );
}
