"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { completeOnboardingAction } from "@/features/onboarding/actions";
import {
  AuthCard,
  FormNotice,
  type Notice,
} from "@/features/auth/components/auth-ui";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { applyFieldErrors } from "@/lib/forms";
import {
  onboardingSchema,
  type OnboardingValues,
} from "@/lib/validations/onboarding";

const LIFE_STAGE_OPTIONS: ReadonlyArray<{
  value: OnboardingValues["lifeStage"];
  label: string;
  hint: string;
}> = [
  {
    value: "high_school",
    label: "Pelajar / SMA",
    hint: "Mengatur uang saku, tabungan target, dan pengeluaran harian.",
  },
  {
    value: "university",
    label: "Mahasiswa",
    hint: "Mengelola biaya kuliah, kost, anggaran bulanan, dan tabungan.",
  },
  {
    value: "working",
    label: "Karyawan / Pekerja",
    hint: "Mengatur gaji, pos anggaran, dana darurat, dan tujuan finansial.",
  },
  {
    value: "other",
    label: "Lainnya",
    hint: "Pengaturan finansial fleksibel sesuai kebutuhan Anda.",
  },
];

interface OnboardingFormProps {
  defaultValues: OnboardingValues;
}

export function OnboardingForm({ defaultValues }: OnboardingFormProps) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    setError,
    formState: { errors },
  } = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues,
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const selectedLifeStage = watch("lifeStage");

  const onSubmit = (values: OnboardingValues) => {
    setNotice(null);
    startTransition(async () => {
      const result = await completeOnboardingAction(values);
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        applyFieldErrors(setError, result.fieldErrors);
      }
    });
  };

  return (
    <AuthCard
      title="Lengkapi profil awal"
      description="Sesuaikan identitas dan tahap aktivitas agar RUPIA dapat menyusun pengalaman finansial Anda."
      footer={<LogoutButton />}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormNotice notice={notice} />

        <div className="space-y-1.5">
          <Label htmlFor="displayName">Nama panggilan</Label>
          <Input
            id="displayName"
            type="text"
            autoComplete="name"
            placeholder="Contoh: Galang"
            aria-invalid={Boolean(errors.displayName)}
            {...register("displayName")}
          />
          {errors.displayName && (
            <p className="text-xs text-destructive">
              {errors.displayName.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="lifeStage">Tahap aktivitas</Label>
          <Select
            value={selectedLifeStage}
            onValueChange={(val) =>
              setValue("lifeStage", val as OnboardingValues["lifeStage"], {
                shouldValidate: true,
              })
            }
          >
            <SelectTrigger id="lifeStage" className="w-full">
              <SelectValue placeholder="Pilih tahap aktivitas" />
            </SelectTrigger>
            <SelectContent>
              {LIFE_STAGE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {LIFE_STAGE_OPTIONS.find((item) => item.value === selectedLifeStage)
              ?.hint ?? ""}
          </p>
          {errors.lifeStage && (
            <p className="text-xs text-destructive">
              {errors.lifeStage.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="currency">Mata uang</Label>
            <Input
              id="currency"
              type="text"
              maxLength={6}
              aria-invalid={Boolean(errors.currency)}
              {...register("currency")}
            />
            {errors.currency && (
              <p className="text-xs text-destructive">
                {errors.currency.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="timezone">Zona waktu</Label>
            <Input
              id="timezone"
              type="text"
              aria-invalid={Boolean(errors.timezone)}
              {...register("timezone")}
            />
            {errors.timezone && (
              <p className="text-xs text-destructive">
                {errors.timezone.message}
              </p>
            )}
          </div>
        </div>

        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? "Menyimpan profil…" : "Simpan dan lanjut ke dashboard"}
        </Button>
      </form>
    </AuthCard>
  );
}
