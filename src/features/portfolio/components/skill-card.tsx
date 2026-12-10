import { Braces, Server, WandSparkles } from "lucide-react";
import type { SkillGroup } from "../data";

const icons = {
  code: Braces,
  server: Server,
  wand: WandSparkles,
} as const;

export function SkillCard({ group }: { group: SkillGroup }) {
  const Icon = icons[group.icon];

  return (
    <div className="flex flex-col gap-4 rounded-md border border-border bg-card p-5 transition-colors hover:border-foreground/40">
      <div className="flex items-center gap-3 border-b border-border pb-3">
        <span className="flex size-8 items-center justify-center border border-border bg-background text-foreground">
          <Icon className="size-4" strokeWidth={1.6} aria-hidden />
        </span>
        <h3 className="font-heading text-lg font-semibold">{group.title}</h3>
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {group.blurb}
      </p>
      <ul className="mt-auto flex flex-wrap gap-1.5">
        {group.items.map((item) => (
          <li
            key={item}
            className="border border-border bg-background px-2 py-0.5 text-[10px] font-semibold tracking-[0.06em] text-muted-foreground uppercase"
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
