/** Tujuan default setelah autentikasi berhasil. */
export const POST_AUTH_PATH = "/overview";

/**
- Menyaring parameter "next" agar hanya path internal yang diterima
- (mencegah open redirect). Selain itu kembali ke fallback.
 */
export function safeNextPath(
  value: unknown,
  fallback: string = POST_AUTH_PATH,
): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;

  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code < 32 || code === 127 || char === "\\") return fallback;
  }

  try {
    const url = new URL(value, "http://localhost");
    if (url.origin !== "http://localhost") return fallback;
  } catch {
    return fallback;
  }

  return value;
}
