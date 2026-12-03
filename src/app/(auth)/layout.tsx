import type { ReactNode } from "react";
import { Wordmark } from "@/components/shared/wordmark";
import { APP_TAGLINE } from "@/lib/constants";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-8 px-4 py-10">
      <div className="space-y-1 text-center">
        <Wordmark href="/login" className="text-3xl" />
        <p className="text-sm text-muted-foreground">{APP_TAGLINE}</p>
      </div>
      {children}
    </main>
  );
}
