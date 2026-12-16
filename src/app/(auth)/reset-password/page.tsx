import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/components/auth-ui";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Atur ulang kata sandi" };

async function ResetPasswordContent() {
  await connection();
  const supabase = await createClient();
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

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <AuthCard
          title="Atur ulang kata sandi"
          description="Memeriksa sesi pemulihan…"
        >
          <div className="h-32 animate-pulse rounded-[1.25rem] bg-muted" />
        </AuthCard>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
