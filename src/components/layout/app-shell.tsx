import type { ReactNode } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { BottomNav } from "@/components/layout/bottom-nav";
import { RefreshOnFocus } from "@/components/shared/refresh-on-focus";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <AppSidebar />
      <div className="flex min-h-dvh flex-col lg:pl-72">
        <AppHeader />
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-7 pb-32 sm:px-6 lg:px-10 lg:py-10 lg:pb-14">
          {children}
        </main>
      </div>
      <BottomNav />
      <RefreshOnFocus />
    </div>
  );
}
