"use client";

import { ArrowUpRight, Menu } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { navItems, profile } from "../data";

export function PortfolioHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-6 lg:px-8">
        <Link
          href="/portfolio"
          className="flex min-w-0 items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-primary font-heading text-sm font-semibold text-primary-foreground">
            {profile.initials}
          </span>
          <span className="hidden min-w-0 flex-col leading-tight sm:flex">
            <span className="truncate font-heading text-sm font-semibold">
              {profile.name}
            </span>
            <span className="truncate text-[11px] text-muted-foreground">
              {profile.role}
            </span>
          </span>
        </Link>

        <nav
          aria-label="Navigasi portfolio"
          className="hidden items-center gap-1 md:flex"
        >
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="border-b-2 border-transparent px-2.5 py-2 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase transition-colors hover:border-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <a
            href={`mailto:${profile.email}`}
            className={cn(
              buttonVariants({ size: "sm" }),
              "hidden gap-1.5 sm:inline-flex",
            )}
          >
            Hubungi saya
            <ArrowUpRight className="size-3.5" aria-hidden />
          </a>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              aria-label="Buka menu"
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon" }),
                "border border-border md:hidden",
              )}
            >
              <Menu className="size-5" aria-hidden />
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle className="font-heading">{profile.name}</SheetTitle>
                <SheetDescription>{profile.role}</SheetDescription>
              </SheetHeader>
              <nav
                aria-label="Navigasi portfolio seluler"
                className="flex flex-col gap-0.5"
              >
                {navItems.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="min-h-11 border-l-2 border-transparent px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:border-foreground hover:bg-muted hover:text-foreground"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
              <a
                href={`mailto:${profile.email}`}
                onClick={() => setOpen(false)}
                className={cn(buttonVariants({ className: "w-full gap-1.5" }))}
              >
                Hubungi saya
                <ArrowUpRight className="size-4" aria-hidden />
              </a>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
