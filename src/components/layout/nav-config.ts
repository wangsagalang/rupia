import {
  CalendarDays,
  ArrowLeftRight,
  ChartPie,
  FileText,
  LayoutDashboard,
  PiggyBank,
  Route,
  Settings,
  Sparkles,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  primary?: boolean;
};

export const NAV_ITEMS: readonly NavItem[] = [
  {
    href: "/overview",
    label: "Ringkasan",
    description: "Gambaran kondisi keuangan Anda.",
    icon: LayoutDashboard,
    primary: true,
  },
  {
    href: "/transactions",
    label: "Transaksi",
    description: "Catat dan tinjau pemasukan serta pengeluaran.",
    icon: ArrowLeftRight,
    primary: true,
  },
  {
    href: "/accounts",
    label: "Akun",
    description: "Kelola rekening, dompet, dan e-wallet.",
    icon: Wallet,
  },
  {
    href: "/budgets",
    label: "Anggaran",
    description: "Atur batas pengeluaran per kategori.",
    icon: ChartPie,
    primary: true,
  },
  {
    href: "/saving-goals",
    label: "Target Tabungan",
    description: "Pantau progres target tabungan Anda.",
    icon: PiggyBank,
    primary: true,
  },
  {
    href: "/analytics",
    label: "Analitik",
    description: "Pahami pola keuangan Anda dari waktu ke waktu.",
    icon: TrendingUp,
  },
  {
    href: "/calendar",
    label: "Kalender",
    description: "Lihat transaksi dan tagihan berdasarkan tanggal.",
    icon: CalendarDays,
  },
  {
    href: "/financial-journey",
    label: "Perjalanan Finansial",
    description: "Rekam tonggak keuangan jangka panjang Anda.",
    icon: Route,
  },
  {
    href: "/reports",
    label: "Laporan",
    description: "Ringkasan periodik keuangan Anda.",
    icon: FileText,
  },
  {
    href: "/ai-companion",
    label: "Pendamping AI",
    description: "Pendamping keuangan berbasis AI.",
    icon: Sparkles,
  },
  {
    href: "/settings",
    label: "Pengaturan",
    description: "Profil, preferensi, dan keamanan akun.",
    icon: Settings,
  },
];

export function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
