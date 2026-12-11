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
    <aside
      data-slot="app-sidebar"
      className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col border-r border-border/40 bg-card/55 backdrop-blur-2xl backdrop-saturate-150 lg:flex"
    >
      <div className="px-6 pt-7 pb-6">
        <Wordmark className="text-[1.75rem]" />
        <p className="mt-2 text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
          Buku kas pribadi
        </p>
      </div>

      <nav
        aria-label="Navigasi utama"
        className="flex-1 overflow-y-auto px-3.5 py-2"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group} className="mb-7 last:mb-0">
            <p className="mb-2 px-3 text-[11px] font-semibold tracking-[0.06em] text-muted-foreground/80">
              {group}
            </p>
            <ul className="space-y-0.5">
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                const active = isNavActive(pathname, item.href);
                const Icon = item.icon;

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      title={item.description}
                      className={cn(
                        "group flex min-h-10 items-center gap-3 rounded-xl px-3 text-[14px] transition-[background-color,color,transform] duration-[var(--duration-press)] ease-[var(--ease-press)] active:scale-[0.99]",
                        active
                          ? "bg-primary/10 font-semibold text-primary shadow-[var(--shadow-material)]"
                          : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors",
                          active
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted/70 text-muted-foreground group-hover:text-foreground",
                        )}
                      >
                        <Icon
                          className="size-4 shrink-0"
                          strokeWidth={active ? 2.1 : 1.7}
                          aria-hidden
                        />
                      </span>
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="px-6 pb-7">
        <div className="rounded-2xl border border-border/50 bg-background/40 px-4 py-3.5">
          <p className="text-[11px] font-medium tracking-[0.02em] text-muted-foreground">
            Dicatat dengan tenang
          </p>
          <p className="mt-1 text-xs text-muted-foreground/80">Rupia v0.1</p>
        </div>
      </div>
    </aside>
  );
}
