import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/components/auth-ui";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Atur ulang kata sandi" };

type ResetPasswordPageProps = {
  searchParams: Promise<{ code?: string }>;
};

async function ResetPasswordContent({
  searchParams,
}: ResetPasswordPageProps) {
  const { code } = await searchParams;
  const supabase = await createClient();

  if (code) {
    await supabase.auth.exchangeCodeForSession(code);
  }

  const { data } = await supabase.auth.getClaims();

  if (!data?.claims) {
    return (
      <AuthCard
        title="Tautan tidak valid"
        description="Sesi pemulihan tidak ditemukan atau sudah kedaluwarsa."
      >
        <Link
          href="/forgot-password"
          className={buttonVariants({ className: "w-full" })}
        >
          Minta tautan baru
        </Link>
      </AuthCard>
    );
  }

  return <ResetPasswordForm />;
}

export default function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  return (
    <Suspense
      fallback={
        <AuthCard
          title="Atur ulang kata sandi"
          description="Memeriksa sesi pemulihan…"
        >
          <div className="h-32 animate-pulse rounded-lg bg-muted" />
        </AuthCard>
      }
    >
      <ResetPasswordContent searchParams={searchParams} />
    </Suspense>
  );
}