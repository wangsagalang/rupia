import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { StatBlock } from "@/components/shared/stat-block";
import { Skeleton } from "@/components/ui/skeleton";
import { SettingsClient } from "@/features/settings/components/settings-client";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { getMissingWhatsAppEnvKeys } from "@/lib/whatsapp/env";

export const metadata: Metadata = { title: "Pengaturan" };

async function SettingsContent() {
  await connection();
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (!profile) {
    return null;
  }

  const { data: whatsappLink } = await supabase
    .from("whatsapp_links")
    .select("phone_e164, created_at")
    .eq("user_id", userId)
    .maybeSingle();

  const activeCurrency = profile.currency ?? "IDR";
  const activeTimezone = profile.timezone ?? DEFAULT_TIMEZONE;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatBlock
          label="Mata uang utama"
          value={activeCurrency}
          sublabel="Format angka & mata uang aktif"
          accent="forest"
        />

        <StatBlock
          label="Zona waktu"
          value={activeTimezone}
          sublabel="Acuan tanggal transaksi & kalender"
          accent="sage"
        />

        <StatBlock
          label="Akun profil"
          value={profile.display_name || "Pengguna Rupia"}
          sublabel="Tersinkronisasi dengan Supabase"
          accent="forest"
        />
      </div>

      <SettingsClient
        profile={profile}
        whatsappLink={
          whatsappLink
            ? {
                phone: whatsappLink.phone_e164,
                createdAt: whatsappLink.created_at,
              }
            : null
        }
        whatsappBotNumber={
          process.env.NEXT_PUBLIC_WHATSAPP_BOT_NUMBER?.trim() || null
        }
        whatsappMissingEnv={getMissingWhatsAppEnvKeys()}
      />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Lainnya"
        title="Pengaturan"
        description="Atur profil, mata uang, dan preferensi akun."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-md" />}>
        <SettingsContent />
      </Suspense>
    </div>
  );
}
