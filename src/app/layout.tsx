import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Rupia — Catatan & Perencanaan Keuangan",
    template: "%s · Rupia",
  },
  description:
    "Kelola arus kas, rekening, anggaran, dan target tabungan harian dengan Rupia.",
};

export const viewport: Viewport = {
  themeColor: "#192B26",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased selection:bg-accent selection:text-primary">
        {children}
      </body>
    </html>
  );
}
