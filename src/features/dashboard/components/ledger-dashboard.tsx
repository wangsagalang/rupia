"use client";

import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CircleDollarSign,
  CreditCard,
  Landmark,
  LineChart,
  PiggyBank,
  Smartphone,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { StatusBadge } from "@/components/shared/status-badge";
import { AI_COMPANION_ENABLED } from "@/lib/constants";
import { formatCurrency, formatShortDate } from "@/lib/format";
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

export interface DashboardAccount {
  id: string;
  name: string;
  type: string;
  balance: number;
  currency: string;
}

export interface DashboardActivity {
  id: string;
  title: string;
  type: string;
  amount: number;
  categoryName: string | null;
  accountName: string | null;
  occurredOn: string;
}

export interface LedgerDashboardProps {
  userName: string;
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpense: number;
  monthlyNet: number;
  currency: string;
  rows: DashboardRow[];
  goals: DashboardGoal[];
  accounts: DashboardAccount[];
  activities: DashboardActivity[];
  series: Record<DashboardSpan, DashboardSeries>;
  todayLabel: string;
}

const SPANS: DashboardSpan[] = ["1B", "3B", "6B", "1T"];
const SPAN_LABELS: Record<DashboardSpan, string> = {
  "1B": "1 bln",
  "3B": "3 bln",
  "6B": "6 bln",
  "1T": "1 thn",
};

const QUICK_LINKS = [
  { label: "Catat transaksi", href: "/transactions" },
  { label: "Rekening", href: "/accounts" },
  ...(AI_COMPANION_ENABLED
    ? [{ label: "Tanya asisten", href: "/ai-companion" }]
    : []),
];

const ACCOUNT_META: Record<string, { label: string; icon: LucideIcon }> = {
  cash: { label: "Tunai", icon: Wallet },
  bank: { label: "Bank", icon: Landmark },
  e_wallet: { label: "E-wallet", icon: Smartphone },
  savings: { label: "Tabungan", icon: PiggyBank },
  investment: { label: "Investasi", icon: LineChart },
  credit_card: { label: "Kartu kredit", icon: CreditCard },
  other: { label: "Lainnya", icon: CircleDollarSign },
};

function accountInitials(name: string): string {
  return name.trim().slice(0, 3).toUpperCase() || "RK";
}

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
        "min-h-11 border-b-2 px-0.5 pb-1.5 text-[11px] font-semibold tracking-[0.08em] uppercase transition-colors sm:min-h-9",
        active
          ? "border-foreground text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function TrendChart({
  points,
  currency,
}: {
  points: DashboardSeries;
  currency: string;
}) {
  const [active, setActive] = useState<number | null>(null);

  const values =
    points.values.length >= 2
      ? points.values
      : [points.values[0] ?? 0, points.values[0] ?? 0];
  const labels =
    points.labels.length === values.length
      ? points.labels
      : values.map((_, index) => `Titik ${index + 1}`);

  const money = (value: number, compact = false) =>
    formatCurrency(value, { currency, compact });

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

  // Saldo datar: cukup satu label tepat di garisnya, tanpa skala buatan.
  const isFlat = spread === 0;
  const yTicks = isFlat
    ? [max]
    : [high, low + range * (2 / 3), low + range * (1 / 3), low];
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
          className={cn(
            "flex h-52 w-16 shrink-0 flex-col py-0.5 text-right text-[10px] text-muted-foreground tabular-nums",
            isFlat ? "justify-center" : "justify-between",
          )}
        >
          {yTicks.map((tick, index) => (
            <span key={index}>{money(tick, true)}</span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div
            role="img"
            tabIndex={0}
            aria-label={`Grafik tren saldo dari ${labels[0]} sampai ${labels[n - 1]}. Terendah ${money(lowest)}, tertinggi ${money(highest)}.`}
            className="relative h-52 cursor-crosshair rounded-2xl outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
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
              {(isFlat ? [] : [0, 1, 2, 3]).map((index) => {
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
                  {money(activeValue)}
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
          ? `${activeLabel}: ${money(activeValue)}`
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
              <td>{money(value)}</td>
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
  currency,
  rows,
  goals,
  accounts,
  activities,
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

  const activeSeries = series[span];
  const activeValues =
    activeSeries.values.length > 0 ? activeSeries.values : [0];
  const highest = Math.max(...activeValues);
  const lowest = Math.min(...activeValues);
  const savingsRate =
    monthlyIncome > 0 ? Math.round((monthlyNet / monthlyIncome) * 100) : 0;
  const savingsWidth = Math.max(0, Math.min(100, savingsRate));
  const visibleAccounts = accounts.slice(0, 4);

  return (
    <div className="space-y-6">
      <section className="grid gap-6 border-b border-border/50 pb-6 xl:grid-cols-12 xl:items-end">
        <div className="xl:col-span-6">
          <p className="eyebrow text-muted-foreground">{todayLabel}</p>
          <p className="mt-3 text-sm text-muted-foreground">
            Halo, {userName}. Ini posisi terakhir yang tercatat.
          </p>
          <p className="mt-1 max-w-full amount text-[clamp(2rem,8vw,3.75rem)] leading-none tracking-[-0.03em] break-words text-foreground">
            {formatCurrency(totalBalance, { currency })}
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
              {formatCurrency(Math.abs(monthlyNet), { currency })}
            </span>
            <span>arus kas bersih bulan ini</span>
          </p>
        </div>

        <div className="space-y-4 xl:col-span-6">
          <nav
            aria-label="Pintasan cepat"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 xl:justify-end"
          >
            {QUICK_LINKS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="group inline-flex min-h-11 items-center gap-1 border-b border-transparent pb-0.5 text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase transition-colors hover:border-foreground hover:text-foreground sm:min-h-0"
              >
                {item.label}
                <ArrowUpRight
                  className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden
                />
              </Link>
            ))}
          </nav>

          <dl className="grid grid-cols-3 divide-x divide-border overflow-hidden rounded-[1.5rem] border border-border/70 bg-card shadow-[var(--shadow-card)]">
            <div className="px-4 py-3">
              <dt className="text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Masuk
              </dt>
              <dd className="mt-1 amount text-xs break-words text-[var(--income)] sm:text-sm">
                +{formatCurrency(monthlyIncome, { currency })}
              </dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Keluar
              </dt>
              <dd className="mt-1 amount text-xs break-words text-[var(--expense)] sm:text-sm">
                −{formatCurrency(monthlyExpense, { currency })}
              </dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Bersih
              </dt>
              <dd
                className={cn(
                  "mt-1 amount text-xs break-words sm:text-sm",
                  monthlyNet >= 0
                    ? "text-[var(--income)]"
                    : "text-[var(--expense)]",
                )}
              >
                {monthlyNet >= 0 ? "+" : "−"}
                {formatCurrency(Math.abs(monthlyNet), { currency })}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-4">
          <section
            aria-labelledby="activity-title"
            className="overflow-hidden rounded-[1.5rem] border border-border/70 bg-card shadow-[var(--shadow-card)]"
          >
            <header className="flex items-end justify-between gap-3 border-b border-border/60 px-5 py-4">
              <div>
                <p className="eyebrow text-muted-foreground">Catatan</p>
                <h2 id="activity-title" className="mt-1 font-heading text-xl">
                  Aktivitas terbaru
                </h2>
              </div>
              <Link
                href="/transactions"
                className="text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase underline-offset-4 hover:text-foreground hover:underline"
              >
                Semua
              </Link>
            </header>

            {activities.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-xs text-muted-foreground">
                  Belum ada transaksi tercatat.
                </p>
                <Link
                  href="/transactions"
                  className="mt-2 inline-flex text-xs font-semibold text-foreground underline underline-offset-4"
                >
                  Catat yang pertama
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {activities.map((activity) => {
                  const isIncome = activity.type === "income";
                  const isTransfer = activity.type === "transfer";
                  const Icon = isIncome
                    ? ArrowDownLeft
                    : isTransfer
                      ? ArrowLeftRight
                      : ArrowUpRight;
                  const signedAmount = isTransfer
                    ? activity.amount
                    : isIncome
                      ? activity.amount
                      : -Math.abs(activity.amount);
                  const meta = [
                    activity.categoryName &&
                    activity.categoryName !== activity.title
                      ? activity.categoryName
                      : null,
                    activity.accountName,
                    formatShortDate(activity.occurredOn),
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <li
                      key={activity.id}
                      className="flex items-center gap-3 px-5 py-3"
                    >
                      <span
                        className={cn(
                          "grid size-9 shrink-0 place-items-center rounded-xl border",
                          isIncome
                            ? "border-[var(--income)]/25 bg-[var(--income-soft)] text-[var(--income)]"
                            : isTransfer
                              ? "border-border bg-muted text-muted-foreground"
                              : "border-[var(--expense)]/25 bg-[var(--expense-soft)] text-[var(--expense)]",
                        )}
                      >
                        <Icon
                          className="size-3.5"
                          strokeWidth={1.8}
                          aria-hidden
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium">
                          {activity.title}
                        </p>
                        <p className="truncate text-[10px] text-muted-foreground">
                          {meta || "Rekening"}
                        </p>
                      </div>
                      <AmountText
                        value={signedAmount}
                        currency={currency}
                        tone={
                          isIncome
                            ? "income"
                            : isTransfer
                              ? "neutral"
                              : "expense"
                        }
                        withSign={!isTransfer}
                        className="text-xs"
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="accounts-title"
            className="overflow-hidden rounded-[1.5rem] border border-border/70 bg-card shadow-[var(--shadow-card)]"
          >
            <header className="flex items-end justify-between gap-3 border-b border-border/60 px-5 py-4">
              <div>
                <p className="eyebrow text-muted-foreground">Tertaut</p>
                <h2 id="accounts-title" className="mt-1 font-heading text-xl">
                  Akun
                </h2>
              </div>
              <Link
                href="/accounts"
                className="text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase underline-offset-4 hover:text-foreground hover:underline"
              >
                Kelola
              </Link>
            </header>

            {accounts.length === 0 ? (
              <div className="px-5 py-8">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Belum ada rekening terhubung. Tambahkan satu supaya saldo bisa
                  dipantau dari sini.
                </p>
                <Link
                  href="/accounts"
                  className="mt-3 inline-flex text-xs font-semibold text-foreground underline underline-offset-4"
                >
                  Tambah rekening
                </Link>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-px bg-border">
                  {visibleAccounts.map((account) => {
                    const meta =
                      ACCOUNT_META[account.type] ?? ACCOUNT_META.other;
                    const Icon = meta.icon;

                    return (
                      <Link
                        key={account.id}
                        href="/accounts"
                        className="group bg-card p-4 transition-colors hover:bg-muted/40"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-background font-heading text-[11px] font-semibold tracking-[0.06em] text-foreground">
                            {accountInitials(account.name)}
                          </span>
                          <div className="min-w-0">
                            <p
                              className="truncate text-xs font-medium"
                              title={account.name}
                            >
                              {account.name}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1 text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
                              <Icon
                                className="size-3"
                                strokeWidth={1.6}
                                aria-hidden
                              />
                              {meta.label}
                            </p>
                          </div>
                        </div>
                        <p className="mt-3 amount text-base leading-snug break-words sm:text-lg">
                          {formatCurrency(account.balance, {
                            currency: account.currency,
                          })}
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
                          <span
                            aria-hidden
                            className="size-1 rounded-full bg-[var(--income)]"
                          />
                          Tertaut
                        </p>
                      </Link>
                    );
                  })}
                </div>
                {accounts.length > visibleAccounts.length ? (
                  <p className="border-t border-border px-5 py-3 text-[11px] text-muted-foreground">
                    +{accounts.length - visibleAccounts.length} akun lain di
                    halaman Rekening.
                  </p>
                ) : null}
              </>
            )}
          </section>
        </div>

        <div className="space-y-6 xl:col-span-5">
          <section className="overflow-hidden rounded-[1.5rem] border border-border/70 bg-card shadow-[var(--shadow-card)]">
            <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border/60 px-5 py-4">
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
              <TrendChart points={activeSeries} currency={currency} />
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-border px-5 py-3 text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
              <span>
                Tertinggi{" "}
                <span className="ml-1 amount text-xs font-medium tracking-normal text-foreground normal-case">
                  {formatCurrency(highest, { currency })}
                </span>
              </span>
              <span>
                Terendah{" "}
                <span className="ml-1 amount text-xs font-medium tracking-normal text-foreground normal-case">
                  {formatCurrency(lowest, { currency })}
                </span>
              </span>
            </div>
          </section>

          <section
            aria-labelledby="jadwal-title"
            className="overflow-hidden rounded-[1.5rem] border border-border/70 bg-card shadow-[var(--shadow-card)]"
          >
            <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border/60 px-5 py-4">
              <div>
                <p className="eyebrow text-muted-foreground">Jadwal</p>
                <h2 id="jadwal-title" className="mt-1 font-heading text-xl">
                  Pemasukan tetap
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
              <div className="px-5 py-10 text-center">
                <p className="text-xs text-muted-foreground">
                  Belum ada jadwal pemasukan untuk filter ini.
                </p>
                <Link
                  href="/transactions"
                  className="mt-2 inline-flex text-xs font-semibold text-foreground underline underline-offset-4"
                >
                  Atur pemasukan otomatis
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {visible.map((row, index) => (
                  <li
                    key={`${row.code}-${row.title}-${index}`}
                    className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-5 py-3.5"
                  >
                    <span className="grid size-9 place-items-center rounded-xl border border-border bg-background text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                      {row.code}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {row.title}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {row.sub}
                      </p>
                    </div>
                    <div className="text-right">
                      <AmountText
                        value={row.amount}
                        currency={currency}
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
        </div>

        <div className="space-y-6 xl:col-span-3">
          <section
            aria-labelledby="target-title"
            className="overflow-hidden rounded-[1.5rem] border border-border/70 bg-card shadow-[var(--shadow-card)]"
          >
            <header className="flex items-end justify-between gap-3 border-b border-border/60 px-5 py-4">
              <div>
                <p className="eyebrow text-muted-foreground">Target</p>
                <h2 id="target-title" className="mt-1 font-heading text-xl">
                  Tabungan
                </h2>
              </div>
              <Link
                href="/saving-goals"
                className="text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase underline-offset-4 hover:text-foreground hover:underline"
              >
                Kelola
              </Link>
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
                        {formatCurrency(goal.saved, { currency })}
                      </p>
                      <div className="mt-2 h-1 w-full bg-muted">
                        <div
                          className="h-full bg-primary"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        dari{" "}
                        {formatCurrency(goal.target, {
                          currency,
                          compact: true,
                        })}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-[1.5rem] border border-border/70 bg-card px-5 py-4 shadow-[var(--shadow-card)]">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <p className="eyebrow text-muted-foreground">Rasio</p>
                <h2 className="mt-1 font-heading text-xl">Tabungan</h2>
              </div>
              <span
                className={cn(
                  "amount text-2xl",
                  savingsRate >= 0
                    ? "text-[var(--income)]"
                    : "text-[var(--expense)]",
                )}
              >
                {savingsRate}%
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full bg-muted">
              <div
                className="h-full bg-primary"
                style={{ width: `${savingsWidth}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
              {monthlyIncome > 0
                ? savingsRate >= 0
                  ? `Kamu menyisihkan ${formatCurrency(monthlyNet, {
                      currency,
                    })} dari pemasukan bulan ini.`
                  : "Pengeluaran bulan ini lebih besar dari pemasukan."
                : "Belum ada pemasukan bulan ini."}
            </p>
          </section>

          {AI_COMPANION_ENABLED ? (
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
          ) : null}
        </div>
      </div>
    </div>
  );
}
