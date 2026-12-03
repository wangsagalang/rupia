import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/components/auth-ui";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { getAuthUserState } from "@/features/auth/session";
import { POST_AUTH_PATH } from "@/lib/auth/redirects";
import Link from "next/link";

export const metadata: Metadata = { title: "Mulai Onboarding" };

async function OnboardingContent() {
  const state = await getAuthUserState();

  if (!state.authenticated) {
    redirect("/login");
  }

  if (state.onboarded) {
    redirect(POST_AUTH_PATH);
  }

  return (
    <AuthCard
      title="Lengkapi profil awal"
      description="Akun Anda terdeteksi belum menyelesaikan tahap onboarding (onboarded_at masih kosong)."
      footer={<LogoutButton />}
    >
      <p className="text-sm text-muted-foreground">
        Halaman dashboard dilindungi hingga proses onboarding selesai dan kolom{" "}
        <code className="rounded bg-muted px-1 py-0.5 text-xs">
          onboarded_at
        </code>{" "}
        pada profil terisi.
      </p>
      <Link
        href={POST_AUTH_PATH}
        className={buttonVariants({ variant: "outline", className: "w-full" })}
      >
        Coba buka /overview
      </Link>
    </AuthCard>
  );
}

export default function OnboardingPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <Suspense
        fallback={
          <AuthCard
            title="Memeriksa profil"
            description="Memverifikasi status onboarding…"
          >
            <div className="h-24 animate-pulse rounded-lg bg-muted" />
          </AuthCard>
        }
      >
        <OnboardingContent />
      </Suspense>
    </main>
  );
}
