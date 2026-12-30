import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { POST_AUTH_PATH, safeNextPath } from "@/lib/auth/redirects";
import { env } from "@/lib/env";

const GUEST_ONLY_PATHS = new Set(["/login", "/register"]);

const PUBLIC_PATHS = new Set([
  "/",
  "/portfolio",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/auth/confirm",
  "/auth/error",
]);

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.has(pathname)) return true;
  // Webhook WhatsApp dan cron memverifikasi secret sendiri, bukan sesi pengguna.
  if (pathname.startsWith("/api/whatsapp/")) return true;
  if (pathname.startsWith("/api/cron/")) return true;
  if (pathname.startsWith("/auth/")) return true;
  return false;
}

/**
 * Menyegarkan token sesi pada setiap permintaan dan meneruskan cookie baru
 * ke Server Component dan ke browser, sekaligus menerapkan redirect rute dasar.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    env.supabaseUrl,
    env.supabasePublishableKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value),
          );
        },
      },
    },
  );

  // Memverifikasi token dan menyegarkannya bila hampir kedaluwarsa.
  // Jangan memakai getSession() di sini: isinya tidak divalidasi ulang.
  const { data } = await supabase.auth.getClaims();
  const isAuthenticated = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  function buildRedirect(targetUrl: URL) {
    const redirectResponse = NextResponse.redirect(targetUrl);
    for (const cookie of supabaseResponse.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    for (const [key, value] of supabaseResponse.headers.entries()) {
      if (key.toLowerCase() === "set-cookie") continue;
      redirectResponse.headers.set(key, value);
    }
    return redirectResponse;
  }

  // Server action memeriksa sesinya sendiri dan membalas "sesi habis". Jangan
  // dialihkan ke login, dan jangan ikut menghapus cookie lama di balasannya:
  // keduanya membuat halaman dimuat ulang sehingga isian form hilang.
  const isServerAction =
    request.method === "POST" && request.headers.has("next-action");
  if (!isAuthenticated && isServerAction) {
    return NextResponse.next({ request });
  }

  if (!isAuthenticated && !isPublicPath(pathname)) {
    const loginUrl = new URL("/login", request.url);
    const nextCandidate = safeNextPath(`${pathname}${search}`, POST_AUTH_PATH);
    if (nextCandidate !== POST_AUTH_PATH) {
      loginUrl.searchParams.set("next", nextCandidate);
    }
    return buildRedirect(loginUrl);
  }

  if (isAuthenticated && GUEST_ONLY_PATHS.has(pathname)) {
    return buildRedirect(new URL(POST_AUTH_PATH, request.url));
  }

  if (isAuthenticated) {
    // Data keuangan tidak boleh masuk cache browser/CDN bersama.
    supabaseResponse.headers.set("Cache-Control", "private, no-store");
  }

  return supabaseResponse;
}
