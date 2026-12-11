"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface AiPromptBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (prompt: string) => void | Promise<void>;
  suggestions?: string[];
  disabled?: boolean;
  loading?: boolean;
  placeholder?: string;
  className?: string;
}

const DEFAULT_SUGGESTIONS = [
  "Ringkas pengeluaran bulan ini",
  "Anggaran mana yang hampir habis?",
  "Bandingkan uang masuk dan keluar",
];

export function AiPromptBar({
  value,
  onChange,
  onSubmit,
  suggestions = DEFAULT_SUGGESTIONS,
  disabled = false,
  loading = false,
  placeholder = "Tanya soal arus kas, anggaran, atau target tabunganmu…",
  className,
}: AiPromptBarProps) {
  function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || disabled || loading) return;
    void onSubmit(trimmed);
  }

  return (
    <div
      className={cn(
        "space-y-3 rounded-[1.5rem] border border-border/70 bg-card/85 p-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-float)] backdrop-blur-2xl",
        className,
      )}
    >
      {suggestions.length > 0 ? (
        <div
          className="flex flex-wrap gap-1.5"
          aria-label="Contoh pertanyaan cepat"
        >
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={disabled || loading}
              onClick={() => onChange(suggestion)}
              className="min-h-9 rounded-full border border-border/60 bg-secondary px-3 py-1.5 text-left text-xs font-medium text-secondary-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
            >
              {suggestion}
            </button>
          ))}
        </div>
      ) : null}

      <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
        <label htmlFor="ai-companion-input" className="sr-only">
          Pesan untuk Asisten AI
        </label>
        <Input
          id="ai-companion-input"
          name="prompt"
          type="text"
          value={value}
          disabled={disabled || loading}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          className="min-h-11 flex-1"
        />
        <Button
          type="submit"
          disabled={disabled || loading || !value.trim()}
          className="min-h-11 shrink-0 px-4 text-sm"
        >
          {loading ? "Mengirim…" : "Kirim"}
        </Button>
      </form>

      <p className="text-[11px] text-muted-foreground">
        Jawabannya pakai data keuanganmu sendiri.
      </p>
    </div>
  );
}
