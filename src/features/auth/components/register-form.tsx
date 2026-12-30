"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { signUpAction } from "@/features/auth/actions";
import {
  AuthCard,
  AuthField,
  FormNotice,
  LINK_CLASS,
  type Notice,
} from "@/features/auth/components/auth-ui";
import { callAction } from "@/lib/call-action";
import { applyFieldErrors } from "@/lib/forms";
import { registerSchema, type RegisterInput } from "@/lib/validations/auth";

export function RegisterForm() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: "", password: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setNotice(null);
    startTransition(async () => {
      const result = await callAction(() => signUpAction(values));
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
      title="Buat akun"
      description="Buat akun untuk mulai mencatat."
      footer={
        <span>
          Sudah punya akun?{" "}
          <Link href="/login" className={LINK_CLASS}>
            Masuk
          </Link>
        </span>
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
        <AuthField
          id="password"
          label="Kata sandi"
          type="password"
          autoComplete="new-password"
          hint="Minimal 8 karakter, kombinasi huruf dan angka."
          error={errors.password}
          {...register("password")}
        />
        <AuthField
          id="confirmPassword"
          label="Ulangi kata sandi"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword}
          {...register("confirmPassword")}
        />
        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? "Memproses…" : "Daftar"}
        </Button>
      </form>
    </AuthCard>
  );
}
