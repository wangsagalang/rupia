"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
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
import { callAction } from "@/lib/call-action";
import { applyFieldErrors } from "@/lib/forms";
import {
  onboardingSchema,
  type OnboardingValues,
} from "@/lib/validations/onboarding";
import { SETTINGS_CURRENCIES } from "@/lib/validations/settings";

const LIFE_STAGE_OPTIONS: ReadonlyArray<{
  value: OnboardingValues["lifeStage"];
  label: string;
  hint: string;
}> = [
  {
    value: "high_school",
    label: "Pelajar / SMA",
    hint: "Mengatur uang saku, jajan, dan tabungan mingguan.",
  },
  {
    value: "university",
    label: "Mahasiswa",
    hint: "Mengatur uang kos, biaya kuliah, dan sisa buat jajan.",
  },
  {
    value: "working",
    label: "Karyawan / Pekerja",
    hint: "Mengatur gaji, pos bulanan, dana darurat, dan target.",
  },
  {
    value: "other",
    label: "Lainnya",
    hint: "Atur sendiri sesuai kondisi keuanganmu.",
  },
];

const TIMEZONE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "Asia/Jakarta", label: "WIB (Asia/Jakarta)" },
  { value: "Asia/Makassar", label: "WITA (Asia/Makassar)" },
  { value: "Asia/Jayapura", label: "WIT (Asia/Jayapura)" },
];

interface OnboardingFormProps {
  defaultValues: OnboardingValues;
}

export function OnboardingForm({ defaultValues }: OnboardingFormProps) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues,
  });

  const selectedLifeStage = useWatch({ control, name: "lifeStage" });
  const selectedCurrency = useWatch({ control, name: "currency" });
  const selectedTimezone = useWatch({ control, name: "timezone" });

  const selectedStageOption = LIFE_STAGE_OPTIONS.find(
    (item) => item.value === selectedLifeStage,
  );
  const selectedTimezoneLabel =
    TIMEZONE_OPTIONS.find((item) => item.value === selectedTimezone)?.label ??
    selectedTimezone;

  const onSubmit = (values: OnboardingValues) => {
    setNotice(null);
    startTransition(async () => {
      const result = await callAction(() => completeOnboardingAction(values));
      if (!result) return;
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        applyFieldErrors(setError, result.fieldErrors);
      }
    });
  };

  return (
    <AuthCard
      title="Lengkapi profil awal"
      description="Isi sedikit data dulu, biar RUPIA tahu harus mulai dari mana."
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
            placeholder="Contoh: Budi"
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
              <SelectValue placeholder="Pilih tahap aktivitas">
                {selectedStageOption?.label}
              </SelectValue>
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
            {selectedStageOption?.hint ?? ""}
          </p>
          {errors.lifeStage && (
            <p className="text-xs text-destructive">
              {errors.lifeStage.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="currency">Mata uang</Label>
          <Select
            value={selectedCurrency}
            onValueChange={(val) =>
              setValue("currency", val ?? "", { shouldValidate: true })
            }
          >
            <SelectTrigger id="currency" className="w-full">
              <SelectValue placeholder="Pilih mata uang">
                {selectedCurrency}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {SETTINGS_CURRENCIES.map((currency) => (
                <SelectItem key={currency} value={currency}>
                  {currency}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.currency && (
            <p className="text-xs text-destructive">
              {errors.currency.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="timezone">Zona waktu</Label>
          <Select
            value={selectedTimezone}
            onValueChange={(val) =>
              setValue("timezone", val ?? "", { shouldValidate: true })
            }
          >
            <SelectTrigger id="timezone" className="w-full">
              <SelectValue placeholder="Pilih zona waktu">
                {selectedTimezoneLabel}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {TIMEZONE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.timezone && (
            <p className="text-xs text-destructive">
              {errors.timezone.message}
            </p>
          )}
        </div>

        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? "Menyimpan profil…" : "Simpan dan lanjut ke dashboard"}
        </Button>
      </form>
    </AuthCard>
  );
}
