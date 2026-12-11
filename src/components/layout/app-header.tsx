"use client";

import { usePathname } from "next/navigation";
import { NAV_ITEMS, isNavActive } from "@/components/layout/nav-config";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Wordmark } from "@/components/shared/wordmark";
import { LogoutButton } from "@/features/auth/components/logout-button";

export function AppHeader() {
  const pathname = usePathname();
  const current = NAV_ITEMS.find((item) => isNavActive(pathname, item.href));

  return (
    <header
      data-slot="app-header"
      className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/40 bg-background/70 px-4 backdrop-blur-2xl backdrop-saturate-150 lg:px-8"
    >
      <Wordmark className="text-2xl lg:hidden" />

      <div className="hidden items-center gap-2.5 lg:flex">
        <span className="text-[11px] font-medium tracking-[0.02em] text-muted-foreground">
          {current?.group ?? "Rupia"}
        </span>
        <span
          aria-hidden
          className="size-1 rounded-full bg-muted-foreground/40"
        />
        <p className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">
          {current?.label ?? ""}
        </p>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <ThemeToggle />
        <LogoutButton />
      </div>
    </header>
  );
}
