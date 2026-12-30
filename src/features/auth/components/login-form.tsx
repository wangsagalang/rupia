"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  resendConfirmationAction,
  signInAction,
} from "@/features/auth/actions";
import {
  AuthCard,
  AuthField,
  FormNotice,
  LINK_CLASS,
  type Notice,
} from "@/features/auth/components/auth-ui";
import { callAction } from "@/lib/call-action";
import { applyFieldErrors } from "@/lib/forms";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";

export function LoginForm({ next }: { next?: string }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setNotice(null);
    setNeedsConfirmation(false);
    startTransition(async () => {
      // Jika berhasil, server mengarahkan pengguna; hasil hanya berisi kegagalan.
      const result = await callAction(() => signInAction(values, next));
      if (!result) return;
      setNotice({ type: "error", text: result.error });
      setNeedsConfirmation(result.code === "email_not_confirmed");
      applyFieldErrors(setError, result.fieldErrors);
    });
  });

  function resendConfirmation() {
    setNotice(null);
    startTransition(async () => {
      const result = await callAction(() =>
        resendConfirmationAction({
          email: getValues("email"),
        }),
      );
      if (!result) return;
      setNotice(
        result.ok
          ? { type: "success", text: result.message }
          : { type: "error", text: result.error },
      );
    });
  }

  return (
    <AuthCard
      title="Masuk"
      description="Masuk untuk lanjut mencatat."
      footer={
        <span>
          Belum punya akun?{" "}
          <Link href="/register" className={LINK_CLASS}>
            Daftar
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
          autoComplete="current-password"
          error={errors.password}
          {...register("password")}
        />
        <div className="text-right text-sm">
          <Link href="/forgot-password" className={LINK_CLASS}>
            Lupa kata sandi?
          </Link>
        </div>
        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? "Memproses…" : "Masuk"}
        </Button>
        {needsConfirmation ? (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={isPending}
            onClick={resendConfirmation}
          >
            Kirim ulang email konfirmasi
          </Button>
        ) : null}
      </form>
    </AuthCard>
  );
}
