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
  "relative flex min-h-16 flex-col items-center justify-center gap-1.5 text-[11px] font-medium transition-colors";

export function BottomNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const primaryItems = NAV_ITEMS.filter((item) => item.primary);
  const current = NAV_ITEMS.find((item) => isNavActive(pathname, item.href));
  const moreActive = current !== undefined && !current.primary;

  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-5">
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
                  active ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {active ? (
                  <span
                    aria-hidden
                    className="absolute inset-x-4 top-0 h-0.5 bg-foreground"
                  />
                ) : null}
                <Icon
                  className="size-5"
                  strokeWidth={active ? 2 : 1.6}
                  aria-hidden
                />
                <span className="max-w-full truncate px-1">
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
                moreActive ? "text-foreground" : "text-muted-foreground",
              )}
            >
              <Ellipsis className="size-5" strokeWidth={1.8} aria-hidden />
              <span>Lainnya</span>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              className="max-h-[85dvh] overflow-y-auto rounded-t-sm"
            >
              <SheetHeader>
                <SheetTitle className="font-heading">Menu</SheetTitle>
                <SheetDescription className="sr-only">
                  Semua halaman RUPIA
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-5 px-4 pb-6">
                {NAV_GROUPS.map((group) => (
                  <div key={group}>
                    <p className="mb-2 text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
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
                                  "flex min-h-11 items-center gap-3 border-l-2 px-3 text-sm font-medium transition-colors",
                                  active
                                    ? "border-foreground bg-muted text-foreground"
                                    : "border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                                )}
                              >
                                <Icon
                                  className="size-4"
                                  strokeWidth={1.6}
                                  aria-hidden
                                />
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
