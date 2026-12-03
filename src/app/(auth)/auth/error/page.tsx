import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/components/auth-ui";

export const metadata: Metadata = { title: "Tautan tidak valid" };

export default function AuthErrorPage() {
  return (
    <AuthCard
      title="Tautan tidak valid"
      description="Tautan konfirmasi atau pemulihan ini tidak valid atau sudah kedaluwarsa."
    >
      <div className="flex flex-col gap-2">
        <Link
          href="/forgot-password"
          className={buttonVariants({ className: "w-full" })}
        >
          Minta tautan pemulihan baru
        </Link>
        <Link
          href="/login"
          className={buttonVariants({
            variant: "outline",
            className: "w-full",
          })}
        >
          Kembali ke halaman masuk
        </Link>
      </div>
    </AuthCard>
  );
}
