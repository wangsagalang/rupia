"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  AuthCard,
  AuthField,
  FormNotice,
  type Notice,
} from "@/features/auth/components/auth-ui";
import { updatePasswordAction } from "@/features/auth/password-actions";
import { callAction } from "@/lib/call-action";
import { applyFieldErrors } from "@/lib/forms";
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from "@/lib/validations/auth";

export function ResetPasswordForm() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setNotice(null);
    startTransition(async () => {
      // Jika berhasil, server mengarahkan pengguna; hasil hanya berisi kegagalan.
      const result = await callAction(() => updatePasswordAction(values));
      if (!result) return;
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        applyFieldErrors(setError, result.fieldErrors);
        return;
      }
    });
  });

  return (
    <AuthCard
      title="Atur ulang kata sandi"
      description="Buat kata sandi baru untuk akunmu."
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormNotice notice={notice} />
        <AuthField
          id="password"
          label="Kata sandi baru"
          type="password"
          autoComplete="new-password"
          hint="Minimal 8 karakter, kombinasi huruf dan angka."
          error={errors.password}
          {...register("password")}
        />
        <AuthField
          id="confirmPassword"
          label="Ulangi kata sandi baru"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword}
          {...register("confirmPassword")}
        />
        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? "Menyimpan…" : "Simpan kata sandi"}
        </Button>
      </form>
    </AuthCard>
  );
}
