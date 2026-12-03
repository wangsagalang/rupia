import { z } from "zod";

const MAX_PASSWORD_BYTES = 72; // batas bcrypt pada Supabase Auth

const emailSchema = z
  .string()
  .trim()
  .min(1, "Email wajib diisi")
  .max(254, "Email terlalu panjang")
  .pipe(z.email("Format email tidak valid"));

const passwordSchema = z
  .string()
  .min(8, "Kata sandi minimal 8 karakter")
  .refine(
    (value) => new TextEncoder().encode(value).length <= MAX_PASSWORD_BYTES,
    "Kata sandi terlalu panjang (maksimal 72 byte)",
  )
  .refine(
    (value) => /[A-Za-z]/.test(value) && /\d/.test(value),
    "Gunakan kombinasi huruf dan angka",
  );

const confirmPasswordSchema = z
  .string()
  .min(1, "Konfirmasi kata sandi wajib diisi");

export const loginSchema = z.object({
  email: emailSchema,
  // Tanpa aturan kekuatan di sini agar kebijakan sandi tidak terbuka.
  password: z.string().min(1, "Kata sandi wajib diisi"),
});

export const registerSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: confirmPasswordSchema,
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi kata sandi tidak cocok",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: confirmPasswordSchema,
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi kata sandi tidak cocok",
    path: ["confirmPassword"],
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
