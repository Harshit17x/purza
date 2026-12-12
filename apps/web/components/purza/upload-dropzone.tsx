"use client";

import { useId, useRef, useState, type DragEvent } from "react";
import { FileSpreadsheet, ImagePlus, Sparkles, UploadCloud, X } from "lucide-react";
import { cn } from "@/lib/client/cn";

export function UploadDropzone({
  accept = "image/*,.csv,.xlsx",
  label = "Upload register photo or spreadsheet",
  hint = "Paper stock registers (JPG/PNG), CSV, or Excel files",
  scanning = false,
  error,
  onFileSelected,
  onClear,
  className,
}: {
  accept?: string;
  label?: string;
  hint?: string;
  scanning?: boolean;
  error?: string | null;
  onFileSelected: (file: File) => void;
  onClear?: () => void;
  className?: string;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const pickFile = (file: File | undefined) => {
    if (!file) return;
    setSelectedFile(file);
    onFileSelected(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    pickFile(e.dataTransfer.files[0]);
  };

  const clear = () => {
    setSelectedFile(null);
    if (inputRef.current) inputRef.current.value = "";
    onClear?.();
  };

  return (
    <div className={cn("space-y-2", className)}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "relative overflow-hidden rounded-[var(--radius-card)] border border-dashed p-6 text-center transition-colors",
          error
            ? "border-rose-500/70 bg-rose-500/5"
            : dragging
              ? "border-amber-500 bg-amber-500/10"
              : scanning
                ? "border-violet-400/70 bg-violet-400/5"
                : "border-border-subtle bg-surface hover:border-amber-500/50",
        )}
      >
        {scanning && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-violet-400 to-transparent opacity-80"
          />
        )}

        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={accept}
          className="sr-only"
          onChange={(e) => pickFile(e.target.files?.[0])}
        />

        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-elevated text-amber-400">
          {scanning ? (
            <Sparkles className="h-5 w-5 text-violet-400" strokeWidth={1.5} />
          ) : selectedFile?.name.endsWith(".csv") ? (
            <FileSpreadsheet className="h-5 w-5" strokeWidth={1.5} />
          ) : (
            <UploadCloud className="h-5 w-5" strokeWidth={1.5} />
          )}
        </div>

        <p className="mt-3 text-sm font-medium text-fg">
          {scanning ? "Reading your register…" : label}
        </p>
        <p className="mt-1 text-xs text-fg-muted">{hint}</p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <label
            htmlFor={inputId}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-button)] border border-border-subtle bg-elevated px-3.5 py-2 text-xs font-medium text-fg hover:border-amber-500/50"
          >
            <ImagePlus className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>{selectedFile ? "Replace file" : "Choose file"}</span>
          </label>
          {selectedFile && (
            <button
              type="button"
              onClick={clear}
              className="inline-flex items-center gap-1 rounded-[var(--radius-button)] border border-border-subtle bg-surface px-3 py-2 text-xs text-fg-secondary hover:text-fg"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="type-mono">{selectedFile.name}</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-500">
          {error}
        </p>
      )}
    </div>
  );
}
