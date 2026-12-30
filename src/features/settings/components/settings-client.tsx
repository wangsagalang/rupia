"use client";

import { callAction } from "@/lib/call-action";
import { formatDate } from "@/lib/format";
import { zodResolver } from "@hookform/resolvers/zod";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import {
  useEffect,
  useSyncExternalStore,
  useState,
  useTransition,
} from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { cn } from "@/lib/utils";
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
import { WhatsAppLinkCard } from "@/features/settings/components/whatsapp-link-card";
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

const THEME_OPTIONS = [
  { value: "light", label: "Terang", icon: Sun },
  { value: "dark", label: "Gelap", icon: Moon },
  { value: "system", label: "Ikuti sistem", icon: Monitor },
] as const;

const emptySubscribe = () => () => {};

function useMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

interface SettingsClientProps {
  profile: ProfileRow;
  whatsappLink: { phone: string; createdAt: string } | null;
  whatsappBotNumber: string | null;
  whatsappMissingEnv: string[];
}

export function SettingsClient({
  profile,
  whatsappLink,
  whatsappBotNumber,
  whatsappMissingEnv,
}: SettingsClientProps) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isPending, startTransition] = useTransition();
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();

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
    reset,
    formState: { errors, isDirty },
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

  useEffect(() => {
    if (isDirty) return;
    reset({
      displayName: profile.display_name ?? "",
      lifeStage: initialStage,
      currency: initialCurrency,
      timezone: profile.timezone || "Asia/Jakarta",
    });
  }, [
    initialCurrency,
    initialStage,
    isDirty,
    profile.display_name,
    profile.timezone,
    profile.updated_at,
    reset,
  ]);

  const selectedStage = useWatch({ control, name: "lifeStage" });
  const selectedCurrency = useWatch({ control, name: "currency" });

  const onSubmit = (values: UpdateProfileSettingsValues) => {
    setNotice(null);
    startTransition(async () => {
      const result = await callAction(() =>
        updateProfileSettingsAction(values),
      );
      if (!result) return;
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        applyFieldErrors(setError, result.fieldErrors);
        return;
      }
      setNotice({ type: "success", text: result.message });
    });
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <Card className="hidden xl:sticky xl:top-20 xl:col-span-3 xl:block">
        <CardHeader>
          <CardTitle className="font-heading">Bagian pengaturan</CardTitle>
          <CardDescription>Lompat ke bagian yang ingin diubah.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col space-y-2">
          <a
            href="#profil"
            className="text-sm font-medium underline-offset-4 hover:underline"
          >
            Profil & identitas
          </a>
          <a
            href="#regional"
            className="text-sm font-medium underline-offset-4 hover:underline"
          >
            Mata uang & zona waktu
          </a>
        </CardContent>
      </Card>

      <Card className="xl:col-span-6">
        <CardHeader>
          <CardTitle className="font-heading">
            Preferensi profil & mata uang
          </CardTitle>
          <CardDescription>
            Atur nama tampilan, tahap kehidupan, mata uang, dan zona waktumu.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-4"
            noValidate
          >
            <FormNotice notice={notice} />

            <div id="profil" className="scroll-mt-24 space-y-1.5">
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
                <p className="text-xs text-expense">
                  {errors.lifeStage.message}
                </p>
              )}
            </div>

            <div id="regional" className="scroll-mt-24 space-y-1.5">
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
                <p className="text-xs text-expense">
                  {errors.currency.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="timezone">Zona waktu</Label>
              <Input
                id="timezone"
                type="text"
                list="timezone-options"
                placeholder="Asia/Jakarta"
                aria-invalid={Boolean(errors.timezone)}
                {...register("timezone")}
              />
              <datalist id="timezone-options">
                <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
                <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
                <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
              </datalist>
              {errors.timezone && (
                <p className="text-xs text-expense">
                  {errors.timezone.message}
                </p>
              )}
            </div>

            <Button type="submit" disabled={isPending}>
              {isPending ? "Menyimpan…" : "Simpan pengaturan"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-6 xl:col-span-3">
        <Card>
          <CardHeader>
            <CardTitle className="font-heading">Status akun</CardTitle>
            <CardDescription>
              Preferensi yang tersimpan saat ini.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Tahap kehidupan</span>
              <span className="font-medium">
                {LIFE_STAGE_LABELS[initialStage]}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Mata uang</span>
              <span className="font-medium">{initialCurrency}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Zona waktu</span>
              <span className="font-medium">{profile.timezone}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Bergabung sejak</span>
              <span className="font-medium">
                {formatDate(profile.created_at, profile.timezone)}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-heading">Tampilan</CardTitle>
            <CardDescription>
              Pilih kontras yang paling nyaman untuk matamu.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon;
              const active = mounted
                ? theme === option.value
                : option.value === "dark";

              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTheme(option.value)}
                  className={cn(
                    "flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border border-border/60 bg-muted/35 px-3.5 text-sm transition-colors",
                    active
                      ? "border-foreground bg-muted font-medium text-foreground"
                      : "border-border text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="size-4" strokeWidth={1.6} aria-hidden />
                    {option.label}
                  </span>
                  {active ? (
                    <span
                      aria-hidden
                      className="size-1.5 rounded-full bg-foreground"
                    />
                  ) : null}
                </button>
              );
            })}
            <p className="pt-1 text-[11px] leading-relaxed text-muted-foreground">
              Tema gelap memakai kanvas obsidian dan aksen lime-volt; tema
              terang memakai slate terang dengan aksen olive-lime.
            </p>
          </CardContent>
        </Card>
      </div>

      <WhatsAppLinkCard
        link={whatsappLink}
        botNumber={whatsappBotNumber}
        missingEnv={whatsappMissingEnv}
        timeZone={profile.timezone}
        className="xl:col-span-12"
      />
    </div>
  );
}
