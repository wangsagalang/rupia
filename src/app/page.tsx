import { Inbox } from "lucide-react";
import Link from "next/link";
import { ShowcaseInteractive } from "@/app/_components/showcase-interactive";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const SWATCHES = [
  { name: "background", className: "bg-background" },
  { name: "card", className: "bg-card" },
  { name: "primary", className: "bg-primary" },
  { name: "secondary", className: "bg-secondary" },
  { name: "muted", className: "bg-muted" },
  { name: "income", className: "bg-income" },
  { name: "expense", className: "bg-expense" },
  { name: "warning", className: "bg-warning" },
  { name: "destructive", className: "bg-destructive" },
  { name: "sage", className: "bg-sage" },
  { name: "soft-orange", className: "bg-soft-orange" },
  { name: "muted-red", className: "bg-muted-red" },
] as const;

const SAMPLE_AMOUNTS = [12_500_000, -87_500, 1_250_000, -12_345_678] as const;

export default function ShowcasePage() {
  return (
    <main className="mx-auto max-w-4xl space-y-10 px-4 py-10 lg:px-8">
      <PageHeader
        eyebrow="Pratinjau desain · hanya pengembangan"
        title="RUPIA"
        description="Halaman sementara untuk memeriksa token, tipografi, dan komponen. Nominal di halaman ini adalah data contoh, bukan data pengguna."
        actions={
          <Link
            href="/overview"
            className={buttonVariants({ variant: "default" })}
          >
            Buka kerangka aplikasi
          </Link>
        }
      />

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-bold">Warna</h2>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {SWATCHES.map((swatch) => (
            <li key={swatch.name} className="space-y-1">
              <div className={cn("h-12 rounded-md border", swatch.className)} />
              <p className="text-xs text-muted-foreground">{swatch.name}</p>
            </li>
          ))}
        </ul>
      </section>

      <Separator />

      <section className="space-y-4">
        <h2 className="font-heading text-xl font-bold">
          Tipografi dan nominal
        </h2>
        <p className="font-heading text-4xl font-extrabold">
          Manrope untuk judul editorial
        </p>
        <p className="max-w-prose">
          Inter dipakai untuk teks isi: nyaman dibaca di layar kecil dan
          konsisten di seluruh aplikasi.
        </p>
        <Card className="max-w-sm">
          <CardHeader>
            <CardTitle className="font-heading">Angka sejajar</CardTitle>
            <CardDescription>
              Digit tabular menjaga kolom nominal tetap rapi.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            {SAMPLE_AMOUNTS.map((amount) => (
              <div key={amount} className="flex justify-end">
                <CurrencyDisplay amount={amount} tone="auto" signed />
              </div>
            ))}
          </CardContent>
        </Card>
        <div className="flex flex-wrap items-baseline gap-6">
          <CurrencyDisplay amount={12_500_000} size="xl" />
          <CurrencyDisplay amount={12_500_000} size="lg" compact />
          <CurrencyDisplay amount={-87_500} size="md" tone="expense" />
        </div>
      </section>

      <Separator />

      <section className="space-y-4">
        <h2 className="font-heading text-xl font-bold">Komponen dasar</h2>
        <div className="flex flex-wrap gap-2">
          <Badge>Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="outline">Outline</Badge>
          <Badge variant="secondary" className="bg-income-soft text-income">
            Pemasukan
          </Badge>
          <Badge variant="secondary" className="bg-expense-soft text-expense">
            Pengeluaran
          </Badge>
          <Badge variant="secondary" className="bg-warning-soft text-warning">
            Mendekati batas
          </Badge>
        </div>
        <div className="max-w-sm space-y-2">
          <Label htmlFor="nominal">Nominal</Label>
          <Input id="nominal" inputMode="numeric" placeholder="Rp 0" />
        </div>
        <div className="max-w-sm space-y-2">
          <p className="text-sm text-muted-foreground">Progres contoh: 62%</p>
          <Progress value={62} />
        </div>
        <div className="max-w-sm space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-8 w-full" />
        </div>
      </section>

      <Separator />

      <section className="space-y-4">
        <h2 className="font-heading text-xl font-bold">Interaksi</h2>
        <ShowcaseInteractive />
      </section>

      <Separator />

      <section className="space-y-4">
        <h2 className="font-heading text-xl font-bold">Status halaman</h2>
        <EmptyState
          icon={Inbox}
          title="Belum ada data"
          description="Tampilan ini muncul saat sebuah modul belum memiliki isi."
        />
        <ErrorState />
        <LoadingState />
      </section>
    </main>
  );
}
