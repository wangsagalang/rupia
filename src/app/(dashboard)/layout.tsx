import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { LoadingState } from "@/components/shared/loading-state";
import { getAuthUserState } from "@/features/auth/session";

async function GuardedDashboardContent({ children }: { children: ReactNode }) {
  const state = await getAuthUserState();

  if (!state.authenticated) {
    redirect("/login");
  }

  if (!state.onboarded) {
    redirect("/onboarding");
  }

  return <AppShell>{children}</AppShell>;
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-4xl px-4 py-10 lg:px-8">
          <LoadingState label="Memeriksa sesi…" />
        </main>
      }
    >
      <GuardedDashboardContent>{children}</GuardedDashboardContent>
    </Suspense>
  );
}
