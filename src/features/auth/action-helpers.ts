import "server-only";

import type { AuthError } from "@supabase/supabase-js";
import { z } from "zod";
import { failure, type ActionFailure } from "@/lib/action-result";

export const MESSAGES = {
  invalidInput: "Ada isian yang perlu dicek lagi.",
  invalidCredentials: "Email atau kata sandi tidak cocok.",
  emailNotConfirmed:
    "Emailmu belum dikonfirmasi. Cek kotak masuk, atau kirim ulang email konfirmasinya.",
  rateLimited: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.",
  weakPassword:
    "Kata sandi masih terlalu lemah. Pakai kombinasi yang lebih panjang dan unik.",
  samePassword: "Kata sandi baru harus beda dari yang lama.",
  checkEmail:
    "Kalau email itu bisa didaftarkan, tautan konfirmasi sudah kami kirim. Cek kotak masuk dan folder spam.",
  resendSent:
    "Kalau emailmu masih menunggu konfirmasi, tautannya sudah kami kirim ulang.",
  resetSent:
    "Kalau email terdaftar, tautan untuk membuat kata sandi baru sudah dikirim.",
  sessionExpired:
    "Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru, ya.",
  generic: "Ada yang salah. Coba lagi.",
} as const;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isRateLimited(error: AuthError): boolean {
  return (
    error.status === 429 ||
    error.code === "over_request_rate_limit" ||
    error.code === "over_email_send_rate_limit"
  );
}

export function invalidInput(error: z.ZodError): ActionFailure {
  return failure(MESSAGES.invalidInput, {
    fieldErrors: z.flattenError(error).fieldErrors,
  });
}
