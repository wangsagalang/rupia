import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RUPIA — Keuangan Pribadi",
    short_name: "RUPIA",
    description: "Catat transaksi, atur anggaran, dan kejar target tabunganmu.",
    start_url: "/overview",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#eef3ea",
    theme_color: "#0f2218",
    lang: "id",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
