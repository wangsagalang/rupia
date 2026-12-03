"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormNotice, type Notice } from "@/features/auth/components/auth-ui";
import { updateProfileSettingsAction } from "@/features/settings/actions";
import { applyFieldErrors } from "@/lib/forms";
import { LIFE_STAGE_VALUES } from "@/lib/validations/onboarding";
import {
  SETTINGS_CURRENCIES,
  updateProfileSettingsSchema,
  type UpdateProfileSettingsValues,
} from "@/lib/validations/settings";
import type { Tables } from "@/types/db";

type ProfileRow = Tables<"profiles">;

const LIFE_STAGE_LABELS: Record<ProfileRow["life_stage"], string> = {
  high_school: "Pelajar SMA / Sederajat",
  university: "Mahasiswa",
  working: "Pekerja / Profesional",
  other: "Lainnya",
};

interface SettingsClientProps {
  profile: ProfileRow;
}

export function SettingsClient({ profile }: SettingsClientProps) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isPending, startTransition] = useTransition();

  const initialStage: ProfileRow["life_stage"] = LIFE_STAGE_VALUES.includes(
    profile.life_stage,
  )
    ? profile.life_stage
    : "other";

  const initialCurrency: UpdateProfileSettingsValues["currency"] = (
    SETTINGS_CURRENCIES as readonly string[]
  ).includes(profile.currency)
    ? (profile.currency as UpdateProfileSettingsValues["currency"])
    : "IDR";

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<UpdateProfileSettingsValues>({
    resolver: zodResolver(
      updateProfileSettingsSchema,
    ) as Resolver<UpdateProfileSettingsValues>,
    defaultValues: {
      displayName: profile.display_name ?? "",
      lifeStage: initialStage,
      currency: initialCurrency,
      timezone: profile.timezone || "Asia/Jakarta",
    },
  });

  const selectedStage = useWatch({ control, name: "lifeStage" });
  const selectedCurrency = useWatch({ control, name: "currency" });

  const onSubmit = (values: UpdateProfileSettingsValues) => {
    setNotice(null);
    startTransition(async () => {
      const result = await updateProfileSettingsAction(values);
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        applyFieldErrors(setError, result.fieldErrors);
        return;
      }
      setNotice({ type: "success", text: result.message });
    });
  };

  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle className="font-heading">
          Preferensi profil & mata uang
        </CardTitle>
        <CardDescription>
          Sesuaikan identitas tampilan, tahap kehidupan, mata uang utama, dan
          zona waktu akun Anda.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4"
          noValidate
        >
          <FormNotice notice={notice} />

          <div className="space-y-1.5">
            <Label htmlFor="displayName">Nama tampilan</Label>
            <Input
              id="displayName"
              type="text"
              aria-invalid={Boolean(errors.displayName)}
              {...register("displayName")}
            />
            {errors.displayName && (
              <p className="text-xs text-expense">
                {errors.displayName.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="lifeStage">Tahap kehidupan</Label>
            <Select
              value={selectedStage}
              onValueChange={(val) =>
                setValue(
                  "lifeStage",
                  val as UpdateProfileSettingsValues["lifeStage"],
                  { shouldValidate: true },
                )
              }
            >
              <SelectTrigger id="lifeStage" className="w-full">
                <SelectValue placeholder="Pilih tahap kehidupan">
                  {LIFE_STAGE_LABELS[selectedStage]}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {LIFE_STAGE_VALUES.map((stage) => (
                  <SelectItem key={stage} value={stage}>
                    {LIFE_STAGE_LABELS[stage]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.lifeStage && (
              <p className="text-xs text-expense">{errors.lifeStage.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="currency">Mata uang utama</Label>
            <Select
              value={selectedCurrency}
              onValueChange={(val) =>
                setValue(
                  "currency",
                  val as UpdateProfileSettingsValues["currency"],
                  { shouldValidate: true },
                )
              }
            >
              <SelectTrigger id="currency" className="w-full">
                <SelectValue placeholder="Pilih mata uang">
                  {selectedCurrency}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {SETTINGS_CURRENCIES.map((curr) => (
                  <SelectItem key={curr} value={curr}>
                    {curr}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.currency && (
              <p className="text-xs text-expense">{errors.currency.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="timezone">Zona waktu</Label>
            <Input
              id="timezone"
              type="text"
              placeholder="Asia/Jakarta"
              aria-invalid={Boolean(errors.timezone)}
              {...register("timezone")}
            />
            {errors.timezone && (
              <p className="text-xs text-expense">{errors.timezone.message}</p>
            )}
          </div>

          <Button type="submit" disabled={isPending}>
            {isPending ? "Menyimpan…" : "Simpan pengaturan"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
