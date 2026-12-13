export type NavItem = {
  label: string;
  href: string;
};

export type Stat = {
  value: string;
  label: string;
};

export type Fact = {
  label: string;
  value: string;
};

export type Social = {
  label: string;
  handle: string;
  href: string;
};

export type Project = {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  year: string;
  role: string;
  tags: string[];
  href: string;
  repo?: string;
  featured?: boolean;
};

export type SkillGroup = {
  title: string;
  icon: "code" | "server" | "wand";
  blurb: string;
  items: string[];
};

export type Experience = {
  period: string;
  role: string;
  company: string;
  description: string;
  highlights: string[];
};

export const profile = {
  name: "Galang Satrio Wicaksono",
  initials: "GS",
  role: "Full-stack Developer",
  location: "Jakarta, Indonesia",
  email: "wangsagalang@gmail.com",
  availability: "Terbuka untuk proyek",
  headline:
    "Full-stack developer. Saya bikin aplikasi web yang cepat, aksesibel, dan enak dipakai.",
  intro:
    "Saya kerja di bagian yang sering diabaikan: merapikan alur, menyusun komponen, lalu memastikan semuanya tetap jalan setelah rilis.",
  bio: [
    "Halo, saya Galang. Saya mengerjakan produk web dari tahap ide sampai rilis. Sebagian besar waktu saya habis di front-end, design system, dan merapikan kode yang sudah ada.",
    "Saya suka antarmuka yang tidak perlu dijelaskan dua kali. Karena itu saya banyak belajar soal aksesibilitas, performa, dan cara menulis komponen yang gampang dirawat.",
  ],
  stats: [
    { value: "Rupia", label: "Proyek utama" },
    { value: "Next.js", label: "Stack" },
    { value: "Supabase", label: "Backend" },
    { value: "2026", label: "Rilis" },
  ] satisfies Stat[],
  facts: [
    { label: "Lokasi", value: "Jakarta, ID · GMT+7" },
    { label: "Fokus", value: "Web apps & design systems" },
    { label: "Bahasa", value: "Indonesia, English" },
    { label: "Status", value: "Terbuka untuk proyek" },
  ] satisfies Fact[],
};

export const navItems: NavItem[] = [
  { label: "Tentang", href: "#tentang" },
  { label: "Proyek", href: "#proyek" },
  { label: "Keahlian", href: "#keahlian" },
  { label: "Perjalanan", href: "#perjalanan" },
  { label: "Kontak", href: "#kontak" },
];

export const socials: Social[] = [
  {
    label: "GitHub",
    handle: "@wangsagalang",
    href: "https://github.com/wangsagalang",
  },
];

export const projects: Project[] = [
  {
    slug: "rupia",
    title: "RUPIA",
    subtitle: "Aplikasi keuangan pribadi",
    description:
      "Tempat mencatat transaksi, menyusun anggaran, dan memantau target tabungan. Dibuat sebagai PWA supaya tetap enak dipakai di ponsel.",
    year: "2026",
    role: "Product & Full-stack",
    tags: ["Next.js", "TypeScript", "Supabase", "Tailwind"],
    href: "https://rupia-galer1.vercel.app",
    repo: "https://github.com/wangsagalang/rupia",
    featured: true,
  },
];

export const skillGroups: SkillGroup[] = [
  {
    title: "Frontend",
    icon: "code",
    blurb: "Antarmuka yang cepat dan gampang dipakai.",
    items: [
      "React",
      "Next.js",
      "TypeScript",
      "Tailwind CSS",
      "Framer Motion",
      "Radix UI",
    ],
  },
  {
    title: "Backend & Data",
    icon: "server",
    blurb: "API dan database yang aman dan tidak rewel.",
    items: ["Node.js", "PostgreSQL", "Supabase", "Prisma", "REST", "tRPC"],
  },
  {
    title: "Tooling & Desain",
    icon: "wand",
    blurb: "Alur kerja dari Figma sampai deploy.",
    items: ["Figma", "Git", "Vitest", "Playwright", "Docker", "Vercel"],
  },
];

export const experience: Experience[] = [
  {
    period: "2026 — Sekarang",
    role: "Full-stack Developer",
    company: "Rupia",
    description:
      "Membangun aplikasi keuangan pribadi dari desain, database, sampai bot WhatsApp.",
    highlights: [
      "Menyusun design system dan antarmuka yang aksesibel",
      "Membangun backend Supabase dengan RLS dan migrasi SQL",
      "Menambahkan bot WhatsApp untuk mencatat transaksi dari chat",
    ],
  },
];
