"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[rupia] unhandled error:", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold">Halaman gagal dimuat</h2>
        <p className="text-sm text-muted-foreground">
          Coba muat ulang bagian ini atau kembali ke ringkasan.
        </p>
      </div>
      <div className="flex items-center gap-3">
        <Button type="button" onClick={() => reset()}>
          Coba Lagi
        </Button>
        <a
          href="/overview"
          className="inline-flex h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground shadow-[var(--shadow-card)] transition-colors hover:bg-secondary"
        >
          Ke Ringkasan
        </a>
      </div>
    </div>
  );
}
