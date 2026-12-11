"use client";

import { Ellipsis } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  NAV_GROUPS,
  NAV_ITEMS,
  isNavActive,
} from "@/components/layout/nav-config";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const ITEM_CLASS =
  "relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[10px] font-medium transition-[color,background-color,transform] duration-[var(--duration-press)] ease-[var(--ease-press)] active:scale-[0.96]";

export function BottomNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const primaryItems = NAV_ITEMS.filter((item) => item.primary);
  const current = NAV_ITEMS.find((item) => isNavActive(pathname, item.href));
  const moreActive = current !== undefined && !current.primary;

  return (
    <nav
      aria-label="Navigasi bawah"
      data-slot="app-bottom-nav"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-[1.75rem] border border-border/50 bg-card/80 p-1.5 shadow-[var(--shadow-float)] backdrop-blur-2xl backdrop-saturate-150 lg:hidden"
    >
      <ul className="grid grid-cols-5 gap-0.5">
        {primaryItems.map((item) => {
          const active = isNavActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  ITEM_CLASS,
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted/70",
                )}
              >
                <Icon
                  className="size-5"
                  strokeWidth={active ? 2.2 : 1.7}
                  aria-hidden
                />
                <span className="max-w-full truncate px-0.5">
                  {item.shortLabel}
                </span>
              </Link>
            </li>
          );
        })}
        <li>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              className={cn(
                ITEM_CLASS,
                "w-full",
                moreActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted/70",
              )}
            >
              <Ellipsis className="size-5" strokeWidth={1.9} aria-hidden />
              <span>Lainnya</span>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              className="max-h-[85dvh] rounded-t-[2rem]"
              onDismiss={() => setOpen(false)}
            >
              <SheetHeader>
                <SheetTitle className="font-heading">Menu</SheetTitle>
                <SheetDescription className="sr-only">
                  Semua halaman RUPIA
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-6 px-1 pb-4">
                {NAV_GROUPS.map((group) => (
                  <div key={group}>
                    <p className="mb-2 px-2 text-[11px] font-semibold tracking-[0.04em] text-muted-foreground">
                      {group}
                    </p>
                    <ul className="space-y-0.5">
                      {NAV_ITEMS.filter((item) => item.group === group).map(
                        (item) => {
                          const active = isNavActive(pathname, item.href);
                          const Icon = item.icon;
                          return (
                            <li key={item.href}>
                              <Link
                                href={item.href}
                                onClick={() => setOpen(false)}
                                aria-current={active ? "page" : undefined}
                                className={cn(
                                  "flex min-h-12 items-center gap-3 rounded-2xl px-3 text-[15px] transition-colors",
                                  active
                                    ? "bg-primary/10 font-semibold text-primary"
                                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                                )}
                              >
                                <span
                                  className={cn(
                                    "flex size-8 items-center justify-center rounded-xl",
                                    active
                                      ? "bg-primary text-primary-foreground"
                                      : "bg-muted text-muted-foreground",
                                  )}
                                >
                                  <Icon
                                    className="size-4"
                                    strokeWidth={active ? 2.1 : 1.7}
                                    aria-hidden
                                  />
                                </span>
                                {item.label}
                              </Link>
                            </li>
                          );
                        },
                      )}
                    </ul>
                  </div>
                ))}
              </div>
            </SheetContent>
          </Sheet>
        </li>
      </ul>
    </nav>
  );
}
