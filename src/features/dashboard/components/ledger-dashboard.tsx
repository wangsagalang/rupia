"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

export type DashboardSpan = "1B" | "3B" | "6B" | "1T";

export interface DashboardSeries {
  values: number[];
  labels: string[];
}

export interface DashboardGoal {
  name: string;
  saved: number;
  target: number;
}

export interface DashboardRow {
  code: string;
  title: string;
  sub: string;
  amount: number;
  status: "Aktif" | "Hari Ini";
  kind: "schedule" | "account";
}

export interface LedgerDashboardProps {
  userName: string;
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpense: number;
  monthlyNet: number;
  rows: DashboardRow[];
  goals: DashboardGoal[];
  series: Record<DashboardSpan, DashboardSeries>;
  todayLabel: string;
}

const SPANS: DashboardSpan[] = ["1B", "3B", "6B", "1T"];
const SPAN_LABELS: Record<DashboardSpan, string> = {
  "1B": "1 bulan",
  "3B": "3 bulan",
  "6B": "6 bulan",
  "1T": "1 tahun",
};

const QUICK_LINKS = [
  { label: "Catat transaksi", href: "/transactions" },
  { label: "Rekening", href: "/accounts" },
  { label: "Tanya asisten", href: "/ai-companion" },
] as const;

function UnderlineTab({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "min-h-9 border-b-2 px-0.5 pb-1.5 text-[11px] font-semibold tracking-[0.08em] uppercase transition-colors",
        active
          ? "border-foreground text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function TrendChart({ points }: { points: DashboardSeries }) {
  const [active, setActive] = useState<number | null>(null);

  const values =
    points.values.length >= 2
      ? points.values
      : [points.values[0] ?? 0, points.values[0] ?? 0];
  const labels =
    points.labels.length === values.length
      ? points.labels
      : values.map((_, index) => `Titik ${index + 1}`);

  const n = values.length;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = max - min;
  const padding =
    spread === 0 ? Math.max(Math.abs(max) * 0.08, 1) : spread * 0.12;
  const low = min - padding;
  const high = max + padding;
  const range = high - low || 1;

  const xPct = (index: number) => (index / (n - 1)) * 100;
  const yPct = (value: number) => ((high - value) / range) * 100;

  const path = values
    .map((value, index) => {
      const x = (index / (n - 1)) * 640;
      const y = (1 - (value - low) / range) * 200;
      return `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join("");
  const area = `${path}L640 200L0 200Z`;

  const yTicks = [high, low + range * (2 / 3), low + range * (1 / 3), low];
  const xTickIndexes = [...new Set([0, Math.floor((n - 1) / 2), n - 1])];

  const activeLabel = active !== null ? labels[active] : null;
  const activeValue = active !== null ? values[active] : null;
  const lowest = Math.min(...values);
  const highest = Math.max(...values);

  function moveTo(index: number) {
    setActive(Math.max(0, Math.min(n - 1, index)));
  }

  return (
    <div>
      <div className="flex gap-3">
        <div
          aria-hidden
          className="flex h-52 w-16 shrink-0 flex-col justify-between py-0.5 text-right text-[10px] text-muted-foreground tabular-nums"
        >
          {yTicks.map((tick, index) => (
            <span key={index}>{formatCurrency(tick, { compact: true })}</span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div
            role="img"
            tabIndex={0}
            aria-label={`Grafik tren saldo dari ${labels[0]} sampai ${labels[n - 1]}. Terendah ${formatCurrency(lowest)}, tertinggi ${formatCurrency(highest)}.`}
            className="relative h-52 cursor-crosshair rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            onPointerMove={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              if (rect.width <= 0) return;
              const ratio = (event.clientX - rect.left) / rect.width;
              moveTo(Math.round(ratio * (n - 1)));
            }}
            onPointerLeave={() => setActive(null)}
            onFocus={() => moveTo(active ?? n - 1)}
            onBlur={() => setActive(null)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") {
                event.preventDefault();
                moveTo((active ?? -1) + 1);
              } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                moveTo((active ?? n) - 1);
              } else if (event.key === "Home") {
                event.preventDefault();
                moveTo(0);
              } else if (event.key === "End") {
                event.preventDefault();
                moveTo(n - 1);
              } else if (event.key === "Escape") {
                setActive(null);
              }
            }}
          >
            <svg
              viewBox="0 0 640 200"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full"
              aria-hidden
            >
              {[0, 1, 2, 3].map((index) => {
                const y = (index / 3) * 200;
                return (
                  <line
                    key={index}
                    x1="0"
                    x2="640"
                    y1={y}
                    y2={y}
                    stroke="var(--border)"
                    strokeDasharray="2 5"
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
              <path d={area} fill="var(--primary)" opacity="0.07" />
              <path
                d={path}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            {active !== null ? (
              <span
                aria-hidden
                className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-primary"
                style={{
                  left: `${xPct(active)}%`,
                  top: `${yPct(values[active])}%`,
                }}
              />
            ) : null}

            {active !== null && activeLabel && activeValue !== null ? (
              <div
                className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+0.6rem)] border border-border bg-popover px-2.5 py-1.5 whitespace-nowrap shadow-none"
                style={{
                  left: `${Math.min(88, Math.max(12, xPct(active)))}%`,
                  top: `${Math.max(18, yPct(activeValue))}%`,
                }}
              >
                <p className="text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                  {activeLabel}
                </p>
                <p className="mt-0.5 amount text-xs text-foreground">
                  {formatCurrency(activeValue)}
                </p>
              </div>
            ) : null}
          </div>

          <div
            aria-hidden
            className="mt-2 flex justify-between text-[10px] font-medium tracking-[0.06em] text-muted-foreground uppercase"
          >
            {xTickIndexes.map((index) => (
              <span key={index}>{labels[index]}</span>
            ))}
          </div>
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {activeLabel && activeValue !== null
          ? `${activeLabel}: ${formatCurrency(activeValue)}`
          : ""}
      </p>

      <table className="sr-only">
        <caption>Tren saldo</caption>
        <thead>
          <tr>
            <th scope="col">Periode</th>
            <th scope="col">Saldo</th>
          </tr>
        </thead>
        <tbody>
          {values.map((value, index) => (
            <tr key={index}>
              <th scope="row">{labels[index]}</th>
              <td>{formatCurrency(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function LedgerDashboard({
  userName,
  totalBalance,
  monthlyIncome,
  monthlyExpense,
  monthlyNet,
  rows,
  goals,
  series,
  todayLabel,
}: LedgerDashboardProps) {
  const [filter, setFilter] = useState<"Semua" | "Aktif" | "Hari Ini">("Semua");
  const [span, setSpan] = useState<DashboardSpan>("1B");

  const visible = rows.filter(
    (row) =>
      filter === "Semua" ||
      row.status === filter ||
      (filter === "Aktif" && row.status === "Hari Ini"),
  );

  return (
    <div className="space-y-8">
      <section className="grid gap-6 border-b border-border pb-6 xl:grid-cols-12 xl:items-end">
        <div className="xl:col-span-7">
          <p className="eyebrow text-muted-foreground">{todayLabel}</p>
          <p className="mt-3 text-sm text-muted-foreground">
            Halo, {userName}. Ini posisi terakhir yang tercatat.
          </p>
          <p className="mt-1 amount text-5xl leading-none tracking-[-0.03em] text-foreground sm:text-6xl">
            {formatCurrency(totalBalance)}
          </p>
          <p className="mt-3 flex flex-wrap items-baseline gap-2 text-xs text-muted-foreground">
            <span
              className={cn(
                "amount text-sm",
                monthlyNet >= 0
                  ? "text-[var(--income)]"
                  : "text-[var(--expense)]",
              )}
            >
              {monthlyNet >= 0 ? "+" : "−"}
              {formatCurrency(Math.abs(monthlyNet))}
            </span>
            <span>arus kas bersih bulan ini</span>
          </p>
        </div>

        <nav
          aria-label="Pintasan cepat"
          className="flex flex-wrap items-center gap-x-6 gap-y-2 xl:col-span-5 xl:justify-end"
        >
          {QUICK_LINKS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="group inline-flex items-center gap-1 border-b border-transparent pb-0.5 text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase transition-colors hover:border-foreground hover:text-foreground"
            >
              {item.label}
              <ArrowUpRight
                className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden
              />
            </Link>
          ))}
        </nav>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-12">
        <section
          aria-labelledby="jadwal-title"
          className="overflow-hidden rounded-md border border-border bg-card xl:col-span-5"
        >
          <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <p className="eyebrow text-muted-foreground">Jadwal</p>
              <h2 id="jadwal-title" className="mt-1 font-heading text-xl">
                Uang masuk &amp; rekening
              </h2>
            </div>
            <div
              role="tablist"
              aria-label="Filter jadwal"
              className="flex gap-4"
            >
              {(["Semua", "Aktif", "Hari Ini"] as const).map((option) => (
                <UnderlineTab
                  key={option}
                  active={filter === option}
                  onClick={() => setFilter(option)}
                >
                  {option}
                </UnderlineTab>
              ))}
            </div>
          </header>

          {visible.length === 0 ? (
            <p className="px-5 py-10 text-center text-xs text-muted-foreground">
              Belum ada jadwal atau rekening untuk filter ini.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {visible.map((row, index) => (
                <li
                  key={`${row.code}-${row.title}-${index}`}
                  className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-5 py-3.5"
                >
                  <span className="grid size-8 place-items-center rounded-sm border border-border bg-background text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                    {row.code}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{row.title}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {row.sub}
                    </p>
                  </div>
                  <div className="text-right">
                    <AmountText
                      value={row.amount}
                      tone={row.kind === "schedule" ? "income" : "auto"}
                      withSign={row.kind === "schedule"}
                      className="text-sm"
                    />
                    <div className="mt-1">
                      <StatusBadge
                        variant={
                          row.status === "Hari Ini" ? "warning" : "neutral"
                        }
                      >
                        {row.status}
                      </StatusBadge>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6 xl:col-span-3">
          <section
            aria-labelledby="target-title"
            className="overflow-hidden rounded-md border border-border bg-card"
          >
            <header className="border-b border-border px-5 py-4">
              <p className="eyebrow text-muted-foreground">Target</p>
              <h2 id="target-title" className="mt-1 font-heading text-xl">
                Tabungan
              </h2>
            </header>

            {goals.length === 0 ? (
              <div className="px-5 py-8">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Belum ada target aktif. Tentukan satu supaya progresnya bisa
                  diukur.
                </p>
                <Link
                  href="/saving-goals"
                  className="mt-3 inline-flex text-xs font-semibold text-foreground underline underline-offset-4"
                >
                  Buat target
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {goals.map((goal, index) => {
                  const percent =
                    goal.target > 0
                      ? Math.min(
                          100,
                          Math.round((goal.saved / goal.target) * 100),
                        )
                      : 0;

                  return (
                    <li key={`${goal.name}-${index}`} className="px-5 py-4">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="truncate text-xs font-medium">
                          {goal.name}
                        </p>
                        <span className="text-[10px] text-muted-foreground tabular-nums">
                          {percent}%
                        </span>
                      </div>
                      <p className="mt-1 amount text-sm">
                        {formatCurrency(goal.saved)}
                      </p>
                      <div className="mt-2 h-1 w-full bg-muted">
                        <div
                          className="h-full bg-primary"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        dari {formatCurrency(goal.target, { compact: true })}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="bulan-title"
            className="rounded-md border border-border bg-card px-5 py-4"
          >
            <p className="eyebrow text-muted-foreground">Bulan ini</p>
            <h2 id="bulan-title" className="mt-1 font-heading text-xl">
              Ringkasan singkat
            </h2>
            <dl className="mt-3 divide-y divide-border text-xs">
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-muted-foreground">Masuk</dt>
                <dd>
                  <AmountText
                    value={monthlyIncome}
                    tone="income"
                    withSign
                    className="text-xs"
                  />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-muted-foreground">Keluar</dt>
                <dd>
                  <AmountText
                    value={monthlyExpense}
                    tone="expense"
                    withSign
                    className="text-xs"
                  />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-muted-foreground">Bersih</dt>
                <dd>
                  <AmountText
                    value={monthlyNet}
                    tone="auto"
                    withSign
                    className="text-xs"
                  />
                </dd>
              </div>
            </dl>
          </section>

          <aside className="border-l-2 border-[var(--soft-orange)] bg-muted/40 px-4 py-3">
            <p className="eyebrow text-muted-foreground">Asisten</p>
            <p className="mt-2 text-xs leading-relaxed text-foreground">
              Mau tahu ke mana uangmu pergi bulan ini? Asisten membaca catatan
              transaksimu, bukan menebak.
            </p>
            <Link
              href="/ai-companion"
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-foreground underline underline-offset-4"
            >
              Tanya asisten
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </aside>
        </div>

        <div className="xl:col-span-4">
          <section className="rounded-md border border-border bg-card">
            <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <p className="eyebrow text-muted-foreground">Arus kas</p>
                <h2 className="mt-1 font-heading text-xl">Tren saldo</h2>
              </div>
              <div
                role="tablist"
                aria-label="Rentang waktu"
                className="flex gap-3"
              >
                {SPANS.map((option) => (
                  <UnderlineTab
                    key={option}
                    active={span === option}
                    onClick={() => setSpan(option)}
                  >
                    {SPAN_LABELS[option]}
                  </UnderlineTab>
                ))}
              </div>
            </header>
            <div className="px-5 py-5">
              <TrendChart points={series[span]} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
