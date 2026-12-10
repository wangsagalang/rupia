"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  NAV_GROUPS,
  NAV_ITEMS,
  isNavActive,
} from "@/components/layout/nav-config";
import { Wordmark } from "@/components/shared/wordmark";
import { cn } from "@/lib/utils";

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border bg-card lg:flex">
      <div className="border-b border-border px-5 py-5">
        <Wordmark className="text-2xl" />
        <p className="mt-1.5 text-[10px] font-medium tracking-[0.22em] text-muted-foreground uppercase">
          Buku kas pribadi
        </p>
      </div>

      <nav
        aria-label="Navigasi utama"
        className="flex-1 overflow-y-auto px-3 py-5"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group} className="mb-6 last:mb-0">
            <p className="mb-2 px-3 text-[10px] font-semibold tracking-[0.18em] text-muted-foreground/80 uppercase">
              {group}
            </p>
            <ul>
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                const active = isNavActive(pathname, item.href);
                const Icon = item.icon;
                const index = NAV_ITEMS.indexOf(item) + 1;

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      title={item.description}
                      className={cn(
                        "group flex items-center gap-2.5 border-l-2 py-2 pr-2 pl-2.5 text-sm transition-colors",
                        active
                          ? "border-foreground bg-muted/60 font-medium text-foreground"
                          : "border-transparent text-muted-foreground hover:border-border hover:bg-muted/35 hover:text-foreground",
                      )}
                    >
                      <span className="w-4 shrink-0 text-[10px] text-muted-foreground/60 tabular-nums">
                        {String(index).padStart(2, "0")}
                      </span>
                      <Icon
                        className="size-4 shrink-0"
                        strokeWidth={1.6}
                        aria-hidden
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-border px-5 py-4">
        <p className="text-[10px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
          Dicatat dengan tenang
        </p>
        <p className="mt-1 text-xs text-muted-foreground">Rupia · v0.1</p>
      </div>
    </aside>
  );
}
