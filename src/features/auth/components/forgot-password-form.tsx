"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  AuthCard,
  AuthField,
  FormNotice,
  LINK_CLASS,
  type Notice,
} from "@/features/auth/components/auth-ui";
import { requestPasswordResetAction } from "@/features/auth/password-actions";
import { callAction } from "@/lib/call-action";
import { applyFieldErrors } from "@/lib/forms";
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "@/lib/validations/auth";

export function ForgotPasswordForm() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setNotice(null);
    startTransition(async () => {
      const result = await callAction(() => requestPasswordResetAction(values));
      if (!result) return;
      if (result.ok) {
        setNotice({ type: "success", text: result.message });
        reset();
        return;
      }
      setNotice({ type: "error", text: result.error });
      applyFieldErrors(setError, result.fieldErrors);
    });
  });

  return (
    <AuthCard
      title="Lupa kata sandi"
      description="Masukkan emailmu. Kami kirim tautan untuk membuat kata sandi baru."
      footer={
        <Link href="/login" className={LINK_CLASS}>
          Kembali ke halaman masuk
        </Link>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormNotice notice={notice} />
        <AuthField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          error={errors.email}
          {...register("email")}
        />
        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? "Mengirim…" : "Kirim tautan"}
        </Button>
      </form>
    </AuthCard>
  );
}
