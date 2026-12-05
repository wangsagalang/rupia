import type { ReactNode } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { BottomNav } from "@/components/layout/bottom-nav";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <AppSidebar />
      <div className="flex min-h-dvh flex-col lg:pl-64">
        <AppHeader />
        <main className="w-full flex-1 px-4 py-6 pb-28 lg:px-8 lg:py-8 lg:pb-8 2xl:px-10">
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
