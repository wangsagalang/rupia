import { ArrowRight, ArrowUp, Mail, MapPin } from "lucide-react";
import type { Metadata } from "next";
import { buttonVariants } from "@/components/ui/button";
import { CopyEmailButton } from "@/features/portfolio/components/copy-email-button";
import { ExperienceTimeline } from "@/features/portfolio/components/experience-timeline";
import { HeroVisual } from "@/features/portfolio/components/hero-visual";
import { PortfolioHeader } from "@/features/portfolio/components/portfolio-header";
import { ProjectCard } from "@/features/portfolio/components/project-card";
import { SectionHeading } from "@/features/portfolio/components/section-heading";
import { SkillCard } from "@/features/portfolio/components/skill-card";
import {
  GithubLogo,
  socialIcons,
} from "@/features/portfolio/components/brand-icons";
import {
  profile,
  projects,
  skillGroups,
  socials,
} from "@/features/portfolio/data";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "Rania Putri — Full-stack Developer & UI Engineer" },
  description: profile.intro,
};

type SocialIcon = keyof typeof socialIcons;

export default function PortfolioPage() {
  return (
    <div id="top" className="min-h-dvh">
      <PortfolioHeader />

      <main className="mx-auto w-full max-w-6xl px-5 sm:px-6 lg:px-8">
        {/* Hero */}
        <section
          aria-labelledby="hero-title"
          className="pt-12 pb-16 sm:pt-16 lg:pt-24 lg:pb-24"
        >
          <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="space-y-7">
              <span className="inline-flex items-center gap-2 rounded-sm border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-semibold tracking-[0.06em] text-primary uppercase">
                <span aria-hidden className="size-1.5 bg-primary" />
                {profile.availability}
              </span>

              <div className="space-y-5">
                <p className="font-mono text-sm text-muted-foreground">
                  Halo, saya {profile.name}
                </p>
                <h1
                  id="hero-title"
                  className="font-heading text-4xl leading-[1.05] font-semibold tracking-[-0.03em] text-balance sm:text-5xl lg:text-6xl"
                >
                  Full-stack developer &{" "}
                  <span className="text-[var(--soft-orange)] italic">
                    UI engineer.
                  </span>
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                  {profile.intro}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="#proyek"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "gap-2 rounded-sm",
                  )}
                >
                  Lihat proyek
                  <ArrowRight className="size-4" aria-hidden />
                </a>
                <a
                  href="#kontak"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "gap-2 rounded-sm",
                  )}
                >
                  <Mail className="size-4" aria-hidden />
                  Hubungi saya
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">
                  Temukan saya
                </span>
                <span aria-hidden className="h-px w-6 bg-border" />
                <ul className="flex items-center gap-2">
                  {socials.map((social) => {
                    const Icon = socialIcons[social.label as SocialIcon];
                    return (
                      <li key={social.label}>
                        <a
                          href={social.href}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={social.label}
                          className="flex size-9 items-center justify-center rounded-sm border border-border/80 bg-card text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          <Icon className="size-4" />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border/80 bg-border/70 sm:grid-cols-4">
                {profile.stats.map((stat) => (
                  <div key={stat.label} className="bg-background px-4 py-4">
                    <p className="font-heading text-2xl font-semibold tracking-tight">
                      {stat.value}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <HeroVisual />
          </div>
        </section>

        {/* About */}
        <section
          id="tentang"
          aria-labelledby="tentang-title"
          className="scroll-mt-24 border-t border-border/60 py-16 lg:py-24"
        >
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div className="space-y-6">
              <SectionHeading
                id="tentang-title"
                eyebrow="Tentang"
                title="Kerja di antara desain dan kode."
              />
              <div className="space-y-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
                {profile.bio.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {socials.map((social) => {
                  const Icon = socialIcons[social.label as SocialIcon];
                  return (
                    <a
                      key={social.label}
                      href={social.href}
                      target="_blank"
                      rel="noreferrer"
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "gap-2 rounded-sm",
                      )}
                    >
                      <Icon className="size-3.5" />
                      {social.label}
                    </a>
                  );
                })}
              </div>
            </div>

            <div className="grid content-start gap-3 sm:grid-cols-2">
              {profile.facts.map((fact) => (
                <div
                  key={fact.label}
                  className="rounded-md border border-border/80 bg-card p-5"
                >
                  <p className="text-[11px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
                    {fact.label}
                  </p>
                  <p className="mt-1.5 text-sm font-medium">{fact.value}</p>
                </div>
              ))}
              <div className="rounded-md border border-primary/25 bg-primary/5 p-5 sm:col-span-2">
                <div className="flex items-center gap-2 text-primary">
                  <MapPin className="size-4" aria-hidden />
                  <p className="text-[11px] font-semibold tracking-[0.16em] uppercase">
                    Saat ini
                  </p>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Tinggal di Jakarta, kerja remote dengan tim di zona waktu
                  lain. Terbuka untuk proyek produk, design system, dan kontrak
                  jangka panjang.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Projects */}
        <section
          id="proyek"
          aria-labelledby="proyek-title"
          className="scroll-mt-24 border-t border-border/60 py-16 lg:py-24"
        >
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading
              id="proyek-title"
              eyebrow="Proyek pilihan"
              title="Beberapa proyek terakhir."
              description="Dikerjakan dari riset, desain antarmuka, sampai rilis."
            />
            <a
              href={socials[0]?.href}
              target="_blank"
              rel="noreferrer"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "gap-2 self-start rounded-sm sm:self-auto",
              )}
            >
              <GithubLogo className="size-4" />
              Lihat GitHub
            </a>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {projects.map((project) => (
              <ProjectCard key={project.slug} project={project} />
            ))}
          </div>
        </section>

        {/* Skills */}
        <section
          id="keahlian"
          aria-labelledby="keahlian-title"
          className="scroll-mt-24 border-t border-border/60 py-16 lg:py-24"
        >
          <SectionHeading
            id="keahlian-title"
            eyebrow="Keahlian"
            title="Perangkat kerja sehari-hari."
            description="Alat yang paling sering saya pakai, dari Figma sampai Vercel."
          />
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {skillGroups.map((group) => (
              <SkillCard key={group.title} group={group} />
            ))}
          </div>
        </section>

        {/* Experience */}
        <section
          id="perjalanan"
          aria-labelledby="perjalanan-title"
          className="scroll-mt-24 border-t border-border/60 py-16 lg:py-24"
        >
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
              <SectionHeading
                id="perjalanan-title"
                eyebrow="Perjalanan"
                title="Jejak pekerjaan."
                description="Lima tahun terakhir saya habiskan di tim produk dan studio kecil."
              />
              <a
                href={`mailto:${profile.email}?subject=Permintaan%20CV`}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "gap-2 rounded-sm",
                )}
              >
                <Mail className="size-4" aria-hidden />
                Minta CV lengkap
              </a>
            </div>
            <ExperienceTimeline />
          </div>
        </section>

        {/* Contact */}
        <section
          id="kontak"
          aria-labelledby="kontak-title"
          className="scroll-mt-24 border-t border-border/60 py-16 lg:py-24"
        >
          <div className="relative overflow-hidden rounded-md border border-border/80 bg-card p-8 sm:p-12 lg:p-16">
            <div className="relative grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <span aria-hidden className="h-px w-8 bg-primary" />
                  <span className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
                    Kontak
                  </span>
                </div>
                <h2
                  id="kontak-title"
                  className="font-heading text-3xl font-semibold tracking-[-0.02em] text-balance sm:text-4xl"
                >
                  Ada proyek yang ingin dikerjakan?
                </h2>
                <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Saya menerima proyek freelance dan kontrak. Ceritakan sedikit
                  produknya lewat email, nanti saya balas.
                </p>
                <div className="flex flex-wrap gap-3">
                  <a
                    href={`mailto:${profile.email}`}
                    className={cn(
                      buttonVariants({ size: "lg" }),
                      "gap-2 rounded-sm",
                    )}
                  >
                    <Mail className="size-4" aria-hidden />
                    Kirim email
                  </a>
                  <CopyEmailButton email={profile.email} />
                </div>
              </div>

              <div className="rounded-md border border-border/80 bg-background p-5">
                <p className="text-[11px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
                  Email
                </p>
                <p className="mt-1 text-sm font-medium break-all">
                  {profile.email}
                </p>

                <div className="my-4 h-px bg-border" />

                <p className="text-[11px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
                  Media sosial
                </p>
                <ul className="mt-2 space-y-1">
                  {socials.map((social) => {
                    const Icon = socialIcons[social.label as SocialIcon];
                    return (
                      <li key={social.label}>
                        <a
                          href={social.href}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between gap-3 rounded-sm px-2 py-2 text-sm transition-colors hover:bg-muted"
                        >
                          <span className="flex items-center gap-2">
                            <Icon className="size-4 text-muted-foreground" />
                            {social.label}
                          </span>
                          <span className="text-muted-foreground">
                            {social.handle}
                          </span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/60">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="text-sm text-muted-foreground">
            © 2026 {profile.name}. Dibangun dengan Next.js & Tailwind CSS.
          </p>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span aria-hidden className="size-1.5 rounded-full bg-primary" />
              Dibangun sendiri dengan Next.js
            </span>
            <a
              href="#top"
              className="inline-flex items-center gap-1.5 font-medium text-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Kembali ke atas
              <ArrowUp className="size-4" aria-hidden />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
