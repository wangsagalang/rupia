import type { ReactNode } from "react";
import { Wordmark } from "@/components/shared/wordmark";
import { APP_TAGLINE } from "@/lib/constants";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-8 px-4 py-14">
      <div className="space-y-2.5 text-center">
        <Wordmark href="/login" className="text-4xl" />
        <p className="eyebrow text-muted-foreground/90">Buku kas pribadi</p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          {APP_TAGLINE}
        </p>
      </div>
      {children}
    </main>
  );
}
