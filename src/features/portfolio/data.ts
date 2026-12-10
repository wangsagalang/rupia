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
  name: "Rania Putri",
  initials: "RP",
  role: "Full-stack Developer & UI Engineer",
  location: "Jakarta, Indonesia",
  email: "halo@raniaputri.dev",
  availability: "Menerima proyek baru",
  headline:
    "Full-stack developer dan UI engineer. Saya bikin aplikasi web yang cepat, aksesibel, dan enak dipakai.",
  intro:
    "Saya kerja di bagian yang sering diabaikan: merapikan alur, menyusun komponen, lalu memastikan semuanya tetap jalan setelah rilis.",
  bio: [
    "Halo, saya Rania. Lima tahun terakhir saya kerja bareng startup dan tim produk kecil, biasanya dari tahap ide sampai rilis. Sebagian besar waktu saya habis di front-end, design system, dan merapikan kode yang sudah ada.",
    "Saya suka antarmuka yang tidak perlu dijelaskan dua kali. Karena itu saya banyak belajar soal aksesibilitas, performa, dan cara menulis komponen yang gampang dirawat. Di luar jam kerja, saya menulis catatan teknis dan mengajar kelas UI engineering.",
  ],
  stats: [
    { value: "5+", label: "Tahun kerja" },
    { value: "30+", label: "Proyek rilis" },
    { value: "12", label: "Teknologi dipakai" },
    { value: "4", label: "Klien tetap" },
  ] satisfies Stat[],
  facts: [
    { label: "Lokasi", value: "Jakarta, ID · GMT+7" },
    { label: "Fokus", value: "Web apps & design systems" },
    { label: "Bahasa", value: "Indonesia, English" },
    { label: "Status", value: "Freelance / kontrak" },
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
  { label: "GitHub", handle: "@raniaputri", href: "https://github.com" },
  {
    label: "LinkedIn",
    handle: "in/raniaputri",
    href: "https://linkedin.com",
  },
  { label: "X", handle: "@raniaputri", href: "https://x.com" },
];

export const projects: Project[] = [
  {
    slug: "rupia",
    title: "RUPIA",
    subtitle: "Aplikasi keuangan pribadi",
    description:
      "Tempat mencatat transaksi, menyusun anggaran, dan memantau target tabungan. Dibuat sebagai PWA supaya tetap enak dipakai di ponsel.",
    year: "2025",
    role: "Product & Full-stack",
    tags: ["Next.js", "TypeScript", "Supabase", "Tailwind"],
    href: "#",
    repo: "#",
    featured: true,
  },
  {
    slug: "nusa-tour",
    title: "Nusa Tour",
    subtitle: "Pemesanan paket wisata",
    description:
      "Katalog paket wisata dengan pencarian langsung, pembayaran terintegrasi, dan dashboard untuk mitra mengatur ketersediaan.",
    year: "2024",
    role: "Front-end lead",
    tags: ["Next.js", "Stripe", "PostgreSQL"],
    href: "#",
    repo: "#",
  },
  {
    slug: "kopi-kode",
    title: "Kopi Kode",
    subtitle: "Catatan & kelas developer",
    description:
      "Blog teknis dan kelas UI engineering. Artikel ditulis dengan MDX, pencarian jalan di browser, dan pembaca bisa berlangganan lewat email.",
    year: "2024",
    role: "Design & build",
    tags: ["Astro", "MDX", "Search"],
    href: "#",
    repo: "#",
  },
  {
    slug: "warungku",
    title: "Warungku",
    subtitle: "Kasir untuk UMKM",
    description:
      "Aplikasi kasir sederhana untuk warung: katalog produk, transaksi cepat, laporan harian, dan tetap jalan saat internet mati.",
    year: "2023",
    role: "Full-stack",
    tags: ["React", "Node.js", "SQLite"],
    href: "#",
    repo: "#",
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
    period: "2023 — Sekarang",
    role: "Senior Front-end Engineer",
    company: "Nusantara Digital",
    description:
      "Memimpin pembangunan design system dan dashboard yang dipakai tim produk setiap hari.",
    highlights: [
      "Menyusun design system dengan 60+ komponen lintas produk",
      "Memangkas waktu muat halaman awal 38% lewat code splitting",
      "Mereview kerja tiga engineer junior dan menyusun panduan review",
    ],
  },
  {
    period: "2021 — 2023",
    role: "Full-stack Developer",
    company: "Kopi Kode Studio",
    description:
      "Mengerjakan produk web dari desain sampai deploy untuk klien fintech dan e-commerce.",
    highlights: [
      "Merilis lima produk dari nol sampai produksi",
      "Mendesain ulang alur pembayaran, konversi naik 21%",
      "Menyiapkan pipeline CI untuk tes dan deploy otomatis",
    ],
  },
  {
    period: "2019 — 2021",
    role: "Front-end Developer",
    company: "Ruang Ide",
    description:
      "Mengubah desain menjadi halaman responsif untuk portal berita dan katalog produk.",
    highlights: [
      "Merapikan aksesibilitas sampai level WCAG 2.1 AA",
      "Membuat komponen UI yang dipakai di empat situs",
      "Bekerja harian dengan desainer dan tim konten",
    ],
  },
];
