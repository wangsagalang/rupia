"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Tab yang lama tidak aktif sering menampilkan saldo basi.
 * Refresh RSC saat tab kembali terlihat/fokus, dengan throttle.
 */
export function RefreshOnFocus() {
  const router = useRouter();
  const lastRefresh = useRef(0);

  useEffect(() => {
    lastRefresh.current = Date.now();

    const refresh = () => {
      if (document.visibilityState === "hidden") return;
      const now = Date.now();
      if (now - lastRefresh.current < 10_000) return;
      lastRefresh.current = now;
      router.refresh();
    };

    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);

    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  return null;
}
