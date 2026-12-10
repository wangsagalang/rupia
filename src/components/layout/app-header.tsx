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
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background px-4 lg:px-8">
      <Wordmark className="text-xl lg:hidden" />

      <div className="hidden items-center gap-2 lg:flex">
        <span className="text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
          {current?.group ?? "Rupia"}
        </span>
        <span aria-hidden className="h-3 w-px bg-border" />
        <p className="font-heading text-base text-foreground">
          {current?.label ?? ""}
        </p>
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <ThemeToggle />
        <LogoutButton />
      </div>
    </header>
  );
}
