import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoadingState } from "@/components/shared/loading-state";
import { getAuthUserState } from "@/features/auth/session";
import { POST_AUTH_PATH } from "@/lib/auth/redirects";

async function RootRedirect() {
  const state = await getAuthUserState();
  if (!state.authenticated) {
    redirect("/login");
  }
  if (!state.onboarded) {
    redirect("/onboarding");
  }
  redirect(POST_AUTH_PATH);
  return null;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-4xl px-4 py-10 lg:px-8">
          <LoadingState label="Mengalihkan…" />
        </main>
      }
    >
      <RootRedirect />
    </Suspense>
  );
}
