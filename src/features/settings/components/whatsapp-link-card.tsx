"use client";

import {
  Check,
  Copy,
  Link2,
  MessageCircle,
  RefreshCw,
  Unlink,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useState, useTransition } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  createWhatsAppLinkCodeAction,
  unlinkWhatsAppAction,
} from "@/features/settings/whatsapp-actions";
import { callAction } from "@/lib/call-action";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type WhatsAppLink = {
  phone: string;
  createdAt: string;
};

interface WhatsAppLinkCardProps {
  link: WhatsAppLink | null;
  botNumber: string | null;
  missingEnv: string[];
  timeZone: string;
  className?: string;
}

export function WhatsAppLinkCard({
  link,
  botNumber,
  missingEnv,
  timeZone,
  className,
}: WhatsAppLinkCardProps) {
  const router = useRouter();
  const isConfigured = missingEnv.length === 0;
  const [isPending, startTransition] = useTransition();
  const [code, setCode] = useState<{ code: string; expiresAt: string } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const botDigits = botNumber?.replace(/\D/g, "") ?? "";
  const chatCommand = code ? `/link ${code.code}` : link ? "/saldo" : "/help";
  const chatUrl = botDigits
    ? `https://wa.me/${botDigits}?text=${encodeURIComponent(chatCommand)}`
    : null;

  function createCode() {
    setError(null);
    setCopied(false);
    startTransition(async () => {
      const result = await callAction(() => createWhatsAppLinkCodeAction());
      if (!result) return;
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setCode({ code: result.code, expiresAt: result.expiresAt });
    });
  }

  function unlink() {
    setError(null);
    startTransition(async () => {
      const result = await callAction(() => unlinkWhatsAppAction());
      if (!result) return;
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setCode(null);
      router.refresh();
    });
  }

  async function copyCode() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(`/link ${code.code}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Gagal menyalin. Salin kodenya manual, ya.");
    }
  }

  return (
    <Card className={cn("xl:col-span-12", className)}>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex size-10 items-center justify-center rounded-xl border border-border/60 bg-background text-foreground">
            <MessageCircle className="size-4" strokeWidth={1.6} aria-hidden />
          </span>
          <CardTitle className="font-heading">WhatsApp</CardTitle>
          <StatusBadge variant={link ? "income" : "neutral"}>
            {link ? "Terhubung" : "Belum terhubung"}
          </StatusBadge>
          <StatusBadge variant={isConfigured ? "sage" : "warning"}>
            {isConfigured ? "Bot siap" : "Server belum siap"}
          </StatusBadge>
        </div>
        <CardDescription>
          Catat pemasukan dan pengeluaran lewat chat, lalu lihat hasilnya di
          dashboard.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {error ? (
          <p role="alert" className="text-xs text-[var(--expense)]">
            {error}
          </p>
        ) : null}

        {!isConfigured ? (
          <div className="space-y-2 rounded-2xl border border-[var(--warning)]/30 bg-[var(--warning-soft)] p-3.5">
            <p className="text-xs font-semibold text-[var(--warning)]">
              Bot belum bisa membalas pesan
            </p>
            <p className="text-[11px] leading-relaxed text-foreground/80">
              Lengkapi environment berikut di{" "}
              <code className="font-mono">.env.local</code> dan Vercel, lalu
              redeploy. Tanpa ini webhook menolak pesan dengan status 503.
            </p>
            <ul className="flex flex-wrap gap-1.5">
              {missingEnv.map((key) => (
                <li
                  key={key}
                  className="rounded-full border border-[var(--warning)]/30 bg-background px-2 py-0.5 font-mono text-[10px]"
                >
                  {key}
                </li>
              ))}
            </ul>
            <p className="text-[11px] leading-relaxed text-foreground/80">
              Cara setup lengkap ada di{" "}
              <code className="font-mono">docs/whatsapp-bot.md</code>, lalu cek
              dengan <code className="font-mono">npm run wa:check</code>.
            </p>
          </div>
        ) : null}

        {link ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                Nomor terhubung
              </p>
              <p className="font-mono text-lg">{link.phone}</p>
              <p className="text-xs text-muted-foreground">
                Terhubung sejak {formatDate(link.createdAt, timeZone)}. Coba
                kirim <code className="font-mono">/saldo</code> atau{" "}
                <code className="font-mono">makan 25rb</code>.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={unlink}
            >
              <Unlink className="size-4" aria-hidden />
              {isPending ? "Memproses…" : "Putuskan tautan"}
            </Button>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
            <div className="space-y-3">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Hubungkan nomor WhatsApp-mu sekali, lalu bot bisa mencatat
                transaksi dari chat. Nomor bot:{" "}
                <span className="font-mono text-foreground">
                  {botNumber || "belum diatur"}
                </span>
                .
              </p>

              <Button
                type="button"
                disabled={isPending || !isConfigured}
                onClick={createCode}
              >
                {isPending ? (
                  <RefreshCw className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Link2 className="size-4" aria-hidden />
                )}
                {code ? "Buat kode baru" : "Buat kode tautan"}
              </Button>

              {!isConfigured ? (
                <p className="text-xs text-[var(--warning)]">
                  Tombol aktif lagi setelah environment WhatsApp lengkap.
                </p>
              ) : null}

              {!botNumber ? (
                <p className="text-xs text-[var(--warning)]">
                  Isi{" "}
                  <code className="font-mono">
                    NEXT_PUBLIC_WHATSAPP_BOT_NUMBER
                  </code>{" "}
                  dulu supaya tombol WhatsApp muncul.
                </p>
              ) : null}
            </div>

            {code ? (
              <div className="space-y-3 rounded-2xl border border-border/60 bg-background p-4">
                <p className="text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                  Kode tautan
                </p>
                <p className="font-mono text-3xl tracking-[0.18em] break-all">
                  {code.code}
                </p>
                <p className="text-xs text-muted-foreground">
                  Berlaku sampai{" "}
                  {new Date(code.expiresAt).toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                  . Kirim ke bot dengan format{" "}
                  <code className="font-mono">/link {code.code}</code>.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={copyCode}
                  >
                    {copied ? (
                      <Check
                        className="size-4 text-[var(--income)]"
                        aria-hidden
                      />
                    ) : (
                      <Copy className="size-4" aria-hidden />
                    )}
                    {copied ? "Tersalin" : "Salin perintah"}
                  </Button>
                  {isConfigured && chatUrl ? (
                    <a
                      href={chatUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={buttonVariants({ size: "sm" })}
                    >
                      <MessageCircle className="size-4" aria-hidden />
                      Buka WhatsApp
                    </a>
                  ) : null}
                </div>
              </div>
            ) : (
              <ol className="list-decimal space-y-2 pl-4 text-xs leading-relaxed text-muted-foreground">
                <li>Buat kode tautan di sini.</li>
                <li>
                  Kirim <code className="font-mono">/link KODE</code> ke nomor
                  bot.
                </li>
                <li>Setelah terhubung, catat transaksi langsung dari chat.</li>
              </ol>
            )}
          </div>
        )}

        {isConfigured && chatUrl ? (
          <div className="flex flex-col gap-4 border-t border-border pt-4 sm:flex-row sm:items-center">
            <div
              role="img"
              aria-label="QR untuk membuka chat bot WhatsApp Rupia"
              className="w-fit rounded-2xl border border-border/60 bg-white p-2"
            >
              <QRCodeSVG
                value={chatUrl}
                size={132}
                level="M"
                marginSize={2}
                bgColor="#ffffff"
                fgColor="#080a0e"
              />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold">
                Scan untuk membuka chat bot
              </p>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Scan dengan kamera HP, <strong>bukan</strong> dari menu{" "}
                <em>Perangkat tertaut</em> di WhatsApp. QR ini hanya membuka
                chat ke bot, bukan QR pairing perangkat — di menu tertaut akan
                muncul &quot;QR tidak valid&quot;.
                {code
                  ? " Pesan /link dengan kode tautanmu sudah terisi otomatis."
                  : link
                    ? " QR ini membuka perintah /saldo."
                    : " QR ini membuka perintah /help."}
              </p>
              <a
                href={chatUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex text-xs font-semibold text-foreground underline underline-offset-4"
              >
                Buka di WhatsApp Web
              </a>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
