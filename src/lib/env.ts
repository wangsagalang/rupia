import { z } from "zod";
import { APP_NAME, DEFAULT_CURRENCY, DEFAULT_TIMEZONE } from "@/lib/constants";

// String kosong di .env dianggap "tidak diisi".
const blankToUndefined = (value: unknown) => (value === "" ? undefined : value);

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_NAME: z.preprocess(
    blankToUndefined,
    z.string().min(1).default(APP_NAME),
  ),
  NEXT_PUBLIC_APP_URL: z.preprocess(
    blankToUndefined,
    z.string().url().default("http://localhost:3000"),
  ),
  NEXT_PUBLIC_DEFAULT_CURRENCY: z.preprocess(
    blankToUndefined,
    z.string().length(3).default(DEFAULT_CURRENCY),
  ),
  NEXT_PUBLIC_DEFAULT_TIMEZONE: z.preprocess(
    blankToUndefined,
    z.string().min(1).default(DEFAULT_TIMEZONE),
  ),
  // Opsional sekarang; menjadi wajib di Topik 3.
  NEXT_PUBLIC_SUPABASE_URL: z.preprocess(
    blankToUndefined,
    z.string().url().optional(),
  ),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.preprocess(
    blankToUndefined,
    z.string().min(1).optional(),
  ),
});

// Variabel NEXT_PUBLIC_* harus dirujuk secara eksplisit agar ikut
// disisipkan oleh Next.js saat build.
const parsed = publicEnvSchema.safeParse({
  NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_DEFAULT_CURRENCY: process.env.NEXT_PUBLIC_DEFAULT_CURRENCY,
  NEXT_PUBLIC_DEFAULT_TIMEZONE: process.env.NEXT_PUBLIC_DEFAULT_TIMEZONE,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
});

if (!parsed.success) {
  throw new Error(
    `Konfigurasi environment tidak valid:\n${z.prettifyError(parsed.error)}`,
  );
}

export const env = {
  appName: parsed.data.NEXT_PUBLIC_APP_NAME,
  appUrl: parsed.data.NEXT_PUBLIC_APP_URL,
  defaultCurrency: parsed.data.NEXT_PUBLIC_DEFAULT_CURRENCY,
  defaultTimezone: parsed.data.NEXT_PUBLIC_DEFAULT_TIMEZONE,
  supabaseUrl: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
  supabaseAnonKey: parsed.data.NEXT_PUBLIC_SUPABASE_ANON_KEY,
} as const;
