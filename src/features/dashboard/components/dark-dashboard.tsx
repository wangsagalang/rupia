"use client";

import Link from "next/link";
import { useState } from "react";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

type Span = "1B" | "3B" | "6B" | "1T";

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
  income?: boolean;
}

export interface DarkDashboardProps {
  userName: string;
  totalBalance: number;
  balanceDelta: number;
  rows: DashboardRow[];
  goals: DashboardGoal[];
  /** Nilai saldo dalam rupiah, urut dari lama ke baru. */
  series: Record<Span, number[]>;
}

const SPANS: Span[] = ["1B", "3B", "6B", "1T"];
const CARD =
  "rounded-2xl border border-[#1F2937] bg-gradient-to-b from-[#131C2E] to-[#111827] p-5";
const PILL =
  "rounded-full border px-3.5 py-1.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[#2DD4BF]";

const QUICK_LINKS = [
  { label: "Transaksi", href: "/transactions" },
  { label: "Rekening", href: "/accounts" },
  { label: "Pemasukan Otomatis", href: "/transactions" },
] as const;

function Pill({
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
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        PILL,
        active
          ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#2DD4BF]"
          : "border-[#243247] bg-[#0B0F19] text-[#94A3B8] hover:text-slate-100",
      )}
    >
      {children}
    </button>
  );
}

function TrendChart({ values }: { values: number[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const safeValues =
    values.length >= 2
      ? values
      : values.length === 1
        ? [values[0], values[0]]
        : [0, 0];

  const W = 900;
  const H = 260;
  const L = 52;
  const B = 26;
  const T = 10;

  const rawMax = Math.max(...safeValues);
  const rawMin = Math.min(...safeValues);
  const spread = rawMax - rawMin;
  const max = spread === 0 ? rawMax + 10000 : rawMax + spread * 0.08;
  const min =
    spread === 0 ? Math.max(0, rawMin - 10000) : rawMin - spread * 0.08;
  const denom = max - min || 1;

  const x = (i: number) =>
    L + (i * (W - L - 12)) / Math.max(1, safeValues.length - 1);
  const y = (v: number) => T + (H - T - B) * (1 - (v - min) / denom);

  const pts = safeValues.map((v, i) => [x(i), y(v)] as const);
  const line = pts.map(([px, py], i) => `${i ? "L" : "M"}${px} ${py}`).join("");
  const last = pts[pts.length - 1];
  const active =
    hover === null || hover < 0 || hover >= pts.length ? null : pts[hover];

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="Grafik tren saldo"
        className="block h-64 w-full"
        onPointerLeave={() => setHover(null)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          if (r.width <= 0) return;
          const px = ((e.clientX - r.left) / r.width) * W;
          let best = 0;
          pts.forEach(([qx], i) => {
            if (Math.abs(qx - px) < Math.abs(pts[best][0] - px)) best = i;
          });
          setHover(best);
        }}
      >
        <defs>
          <linearGradient id="rupia-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#10B981" stopOpacity=".35" />
            <stop offset="1" stopColor="#10B981" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3].map((k) => {
          const v = min + ((max - min) * k) / 3;
          return (
            <g key={k}>
              <line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="#1F2937" />
              <text
                x={L - 8}
                y={y(v) + 4}
                fill="#64748B"
                fontSize="11"
                textAnchor="end"
              >
                {formatCurrency(v, { compact: true })}
              </text>
            </g>
          );
        })}
        <path
          d={`${line}L${last[0]} ${H - B}L${L} ${H - B}Z`}
          fill="url(#rupia-area)"
        />
        <path
          d={line}
          fill="none"
          stroke="#2DD4BF"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {active ? (
          <>
            <line
              x1={active[0]}
              x2={active[0]}
              y1={T}
              y2={H - B}
              stroke="#243247"
              strokeDasharray="4"
            />
            <circle
              cx={active[0]}
              cy={active[1]}
              r="5"
              fill="#2DD4BF"
              stroke="#0B0F19"
              strokeWidth="2"
            />
          </>
        ) : null}
      </svg>
      {active && hover !== null ? (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-[115%] rounded-xl border border-[#243247] bg-[#0B0F19] px-2.5 py-2 text-xs whitespace-nowrap"
          style={{
            left: `${(active[0] / W) * 100}%`,
            top: `${(active[1] / H) * 100}%`,
          }}
        >
          <span className="text-[#94A3B8]">Titik {hover + 1}</span>
          <div className="amount text-slate-100">
            {formatCurrency(safeValues[hover])}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function DarkDashboard({
  userName,
  totalBalance,
  balanceDelta,
  rows,
  goals,
  series,
}: DarkDashboardProps) {
  const [filter, setFilter] = useState<"Semua" | "Aktif" | "Hari Ini">("Semua");
  const [span, setSpan] = useState<Span>("1B");

  const visible = rows.filter(
    (r) =>
      filter === "Semua" ||
      r.status === filter ||
      (filter === "Aktif" && r.status === "Hari Ini"),
  );

  return (
    <div className="space-y-4 text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">
            Selamat datang, {userName}
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Ringkasan keuangan Anda per hari ini
          </p>
        </div>
        <nav aria-label="Pintasan cepat" className="flex flex-wrap gap-2">
          {QUICK_LINKS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={cn(
                PILL,
                "border-[#243247] bg-[#0B0F19] text-[#94A3B8] hover:text-slate-100",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>

      <section className="grid gap-4 lg:grid-cols-[1fr_1.15fr_1.25fr]">
        <div className="flex flex-col gap-4">
          <article className={CARD}>
            <h2 className="text-sm font-semibold text-[#94A3B8]">
              Total saldo
            </h2>
            <p className="mt-2 amount text-3xl font-extrabold">
              {formatCurrency(totalBalance)}
            </p>
            <p
              className={cn(
                "amount text-xs",
                balanceDelta >= 0 ? "text-[#10B981]" : "text-[#F59E0B]",
              )}
            >
              {balanceDelta >= 0 ? "▲" : "▼"}{" "}
              {formatCurrency(Math.abs(balanceDelta))} dari bulan lalu
            </p>
          </article>
          <article
            className={cn(
              CARD,
              "flex flex-1 flex-col items-center justify-center gap-3 bg-[#0B0F19] text-center",
            )}
          >
            <h3 className="font-heading text-[15px] font-semibold">
              Bantu atur uang saku bulan ini
            </h3>
            <p className="max-w-[30ch] text-[13px] text-[#94A3B8]">
              AI Companion membaca transaksi dan anggaran Anda, lalu menyarankan
              langkah berikutnya.
            </p>
            <Link
              href="/ai-companion"
              className="rounded-full bg-gradient-to-r from-[#10B981] to-[#2DD4BF] px-5 py-2 text-sm font-semibold text-[#052e22]"
            >
              Tanya AI Companion
            </Link>
          </article>
        </div>

        <article className={CARD}>
          <h2 className="mb-3 text-sm font-semibold text-[#94A3B8]">
            Jadwal uang saku &amp; rekening
          </h2>
          <div className="mb-2 flex flex-wrap gap-2">
            {(["Semua", "Aktif", "Hari Ini"] as const).map((f) => (
              <Pill key={f} active={filter === f} onClick={() => setFilter(f)}>
                {f}
              </Pill>
            ))}
          </div>
          {visible.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#64748B]">
              Belum ada jadwal atau rekening untuk filter ini.
            </p>
          ) : (
            <ul className="divide-y divide-[#1F2937]">
              {visible.map((r, idx) => (
                <li
                  key={`${r.code}-${r.title}-${idx}`}
                  className="flex items-center gap-3 py-3"
                >
                  <span className="grid size-9 flex-none place-items-center rounded-xl border border-[#243247] bg-[#0B0F19] text-[11px] font-bold text-[#2DD4BF]">
                    {r.code}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{r.title}</p>
                    <p className="text-xs text-[#64748B]">{r.sub}</p>
                  </div>
                  <div className="text-right">
                    <p
                      className={cn(
                        "amount text-sm",
                        r.income && "text-[#10B981]",
                      )}
                    >
                      {r.income ? "+ " : ""}
                      {formatCurrency(r.amount)}
                    </p>
                    <span className="rounded-full bg-[#10B981]/15 px-2 py-0.5 text-[11px] text-[#2DD4BF]">
                      {r.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className={CARD}>
          <h2 className="mb-3 text-sm font-semibold text-[#94A3B8]">
            Target tabungan
          </h2>
          {goals.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#64748B]">
              Belum ada target tabungan aktif.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {goals.map((g, idx) => {
                const pct =
                  g.target > 0
                    ? Math.min(100, Math.round((g.saved / g.target) * 100))
                    : 0;
                return (
                  <div
                    key={`${g.name}-${idx}`}
                    className="rounded-2xl border border-[#243247] bg-[#0B0F19] p-3"
                  >
                    <p className="truncate text-xs text-[#64748B]">{g.name}</p>
                    <p className="mb-2 amount text-[15px] font-bold">
                      {formatCurrency(g.saved)}
                    </p>
                    <div className="h-1.5 rounded-full bg-[#1F2937]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#2DD4BF]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between text-xs text-[#94A3B8]">
                      <span>{pct}%</span>
                      <span>{formatCurrency(g.target, { compact: true })}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>
      </section>

      <article className={CARD}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#94A3B8]">
            Arus kas &amp; tren saldo
          </h2>
          <div className="flex gap-2">
            {SPANS.map((s) => (
              <Pill key={s} active={span === s} onClick={() => setSpan(s)}>
                {s}
              </Pill>
            ))}
          </div>
        </div>
        <TrendChart values={series[span]} />
      </article>
    </div>
  );
}
