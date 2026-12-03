"use client";

import { usePathname } from "next/navigation";
import { NAV_ITEMS, isNavActive } from "@/components/layout/nav-config";
import { Wordmark } from "@/components/shared/wordmark";
import { LogoutButton } from "@/features/auth/components/logout-button";

export function AppHeader() {
  const pathname = usePathname();
  const current = NAV_ITEMS.find((item) => isNavActive(pathname, item.href));

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center border-b bg-background px-4 lg:px-8">
      <Wordmark className="lg:hidden" />
      <p className="hidden font-heading text-base font-semibold lg:block">
        {current?.label ?? ""}
      </p>
      <div className="ml-auto">
        <LogoutButton />
      </div>
    </header>
  );
}
