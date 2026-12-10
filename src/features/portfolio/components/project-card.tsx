import { ArrowUpRight } from "lucide-react";
import type { Project } from "../data";
import { GithubLogo } from "./brand-icons";

function monogram(title: string) {
  return title
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function ProjectCard({ project }: { project: Project }) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-md border border-border bg-card transition-colors hover:border-foreground/40">
      <div className="relative flex h-40 items-end justify-between gap-4 overflow-hidden border-b border-border bg-muted/40 px-5 py-5">
        <span
          aria-hidden
          className="font-heading text-7xl leading-none font-semibold tracking-[-0.04em] text-foreground/10 select-none"
        >
          {monogram(project.title)}
        </span>

        <div className="relative flex items-center gap-2">
          <span className="border border-border bg-background px-2 py-1 text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            {project.year}
          </span>
          {project.featured ? (
            <span className="border border-foreground bg-foreground px-2 py-1 text-[10px] font-semibold tracking-[0.08em] text-background uppercase">
              Pilihan
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="space-y-2">
          <h3 className="font-heading text-lg font-semibold">
            {project.title}
            <span className="font-sans text-sm font-normal text-muted-foreground">
              {" "}
              — {project.subtitle}
            </span>
          </h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {project.description}
          </p>
        </div>

        <ul className="flex flex-wrap gap-1.5">
          {project.tags.map((tag) => (
            <li
              key={tag}
              className="border border-border bg-background px-2 py-0.5 text-[10px] font-semibold tracking-[0.06em] text-muted-foreground uppercase"
            >
              {tag}
            </li>
          ))}
        </ul>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-4">
          <span className="text-xs text-muted-foreground">{project.role}</span>
          <div className="flex items-center gap-3">
            <a
              href={project.href}
              className="inline-flex items-center gap-1 text-xs font-semibold text-foreground underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Demo
              <ArrowUpRight className="size-3.5" aria-hidden />
            </a>
            {project.repo ? (
              <a
                href={project.repo}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <GithubLogo className="size-3.5" />
                Source
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}
