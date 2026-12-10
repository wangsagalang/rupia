import type { ReactNode } from "react";
import { Wordmark } from "@/components/shared/wordmark";
import { APP_TAGLINE } from "@/lib/constants";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-7 px-4 py-12">
      <div className="space-y-2 border-b border-border pb-6 text-center">
        <Wordmark href="/login" className="text-3xl" />
        <p className="eyebrow text-muted-foreground">Buku kas pribadi</p>
        <p className="text-sm text-muted-foreground">{APP_TAGLINE}</p>
      </div>
      {children}
    </main>
  );
}
