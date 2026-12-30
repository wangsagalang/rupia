import {
  ArrowLeftRight,
  CalendarDays,
  ChartPie,
  FileText,
  LayoutDashboard,
  MessageSquareText,
  PiggyBank,
  Route,
  Settings,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { AI_COMPANION_ENABLED } from "@/lib/constants";

export type NavGroup = "Buku kas" | "Analitik" | "Lainnya";

export type NavItem = {
  href: string;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  group: NavGroup;
  primary?: boolean;
};

const ALL_NAV_ITEMS: readonly NavItem[] = [
  {
    href: "/overview",
    label: "Ringkasan",
    shortLabel: "Ringkas",
    description: "Kondisi keuanganmu hari ini.",
    icon: LayoutDashboard,
    group: "Buku kas",
    primary: true,
  },
  {
    href: "/transactions",
    label: "Transaksi",
    shortLabel: "Transaksi",
    description: "Pemasukan, pengeluaran, dan transfer.",
    icon: ArrowLeftRight,
    group: "Buku kas",
    primary: true,
  },
  {
    href: "/accounts",
    label: "Rekening",
    shortLabel: "Rekening",
    description: "Tunai, bank, dan e-wallet.",
    icon: Wallet,
    group: "Buku kas",
  },
  {
    href: "/budgets",
    label: "Anggaran",
    shortLabel: "Anggaran",
    description: "Batas pengeluaran per kategori.",
    icon: ChartPie,
    group: "Buku kas",
    primary: true,
  },
  {
    href: "/saving-goals",
    label: "Target Tabungan",
    shortLabel: "Target",
    description: "Target dan progres tabungan.",
    icon: PiggyBank,
    group: "Buku kas",
    primary: true,
  },
  {
    href: "/analytics",
    label: "Analitik",
    shortLabel: "Analitik",
    description: "Pola pengeluaran dan arus kas.",
    icon: TrendingUp,
    group: "Analitik",
  },
  {
    href: "/calendar",
    label: "Kalender Keuangan",
    shortLabel: "Kalender",
    description: "Transaksi dan tagihan per tanggal.",
    icon: CalendarDays,
    group: "Analitik",
  },
  {
    href: "/financial-journey",
    label: "Perjalanan Keuangan",
    shortLabel: "Perjalanan",
    description: "Tonggak keuangan jangka panjang.",
    icon: Route,
    group: "Analitik",
  },
  {
    href: "/reports",
    label: "Laporan",
    shortLabel: "Laporan",
    description: "Rekap berkala dan ekspor.",
    icon: FileText,
    group: "Analitik",
  },
  {
    href: "/ai-companion",
    label: "Asisten",
    shortLabel: "Asisten",
    description: "Tanya jawab soal keuanganmu.",
    icon: MessageSquareText,
    group: "Lainnya",
  },
  {
    href: "/settings",
    label: "Pengaturan",
    shortLabel: "Atur",
    description: "Profil, preferensi, dan tampilan.",
    icon: Settings,
    group: "Lainnya",
  },
];

export const NAV_ITEMS: readonly NavItem[] = ALL_NAV_ITEMS.filter(
  (item) => AI_COMPANION_ENABLED || item.href !== "/ai-companion",
);

export const NAV_GROUPS: readonly NavGroup[] = [
  "Buku kas",
  "Analitik",
  "Lainnya",
];

export function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
