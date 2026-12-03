import "server-only";

import type { AuthError } from "@supabase/supabase-js";
import { z } from "zod";
import { failure, type ActionFailure } from "@/lib/action-result";

export const MESSAGES = {
  invalidInput: "Periksa kembali isian Anda.",
  invalidCredentials: "Email atau kata sandi salah.",
  emailNotConfirmed:
    "Email Anda belum dikonfirmasi. Periksa kotak masuk atau kirim ulang email konfirmasi.",
  rateLimited:
    "Terlalu banyak percobaan. Silakan coba lagi beberapa menit lagi.",
  weakPassword:
    "Kata sandi terlalu lemah. Gunakan kombinasi yang lebih panjang dan unik.",
  samePassword: "Kata sandi baru harus berbeda dari kata sandi lama.",
  checkEmail:
    "Jika email Anda dapat didaftarkan, kami telah mengirim tautan konfirmasi. Periksa kotak masuk dan folder spam.",
  resendSent:
    "Jika email Anda menunggu konfirmasi, kami telah mengirim ulang tautannya.",
  resetSent:
    "Jika email terdaftar, kami telah mengirim tautan untuk mengatur ulang kata sandi.",
  sessionExpired:
    "Tautan pemulihan tidak valid atau sudah kedaluwarsa. Silakan minta tautan baru.",
  generic: "Terjadi kesalahan. Silakan coba lagi.",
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
