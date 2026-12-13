import type { ReactNode } from "react";

function CodeLine({ n, children }: { n: string; children: ReactNode }) {
  return (
    <div className="flex gap-4">
      <span className="w-4 shrink-0 text-right text-muted-foreground/40 select-none">
        {n}
      </span>
      <span className="break-words whitespace-pre-wrap">{children}</span>
    </div>
  );
}

export function HeroVisual() {
  return (
    <div className="mx-auto w-full max-w-md lg:mx-0">
      <div className="overflow-hidden rounded-md border border-border bg-card">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <span className="font-mono text-xs text-muted-foreground">
            profile.ts
          </span>
          <span className="text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            TypeScript
          </span>
        </div>

        <div className="space-y-1.5 p-5 font-mono text-[12px] leading-relaxed sm:text-[13px]">
          <CodeLine n="1">
            <span className="text-[var(--soft-orange)]">const</span>{" "}
            <span className="text-foreground">developer</span>{" "}
            <span className="text-muted-foreground">=</span> {"{"}
          </CodeLine>
          <CodeLine n="2">
            {"  "}
            <span className="text-[var(--income)]">name</span>
            <span className="text-muted-foreground">:</span>{" "}
            <span className="text-foreground">
              &quot;Galang Satrio Wicaksono&quot;
            </span>
            <span className="text-muted-foreground">,</span>
          </CodeLine>
          <CodeLine n="3">
            {"  "}
            <span className="text-[var(--income)]">role</span>
            <span className="text-muted-foreground">:</span>{" "}
            <span className="text-foreground">
              &quot;Full-stack &amp; UI engineer&quot;
            </span>
            <span className="text-muted-foreground">,</span>
          </CodeLine>
          <CodeLine n="4">
            {"  "}
            <span className="text-[var(--income)]">location</span>
            <span className="text-muted-foreground">:</span>{" "}
            <span className="text-foreground">&quot;Jakarta, ID&quot;</span>
            <span className="text-muted-foreground">,</span>
          </CodeLine>
          <CodeLine n="5">
            {"  "}
            <span className="text-[var(--income)]">stack</span>
            <span className="text-muted-foreground">:</span> [
            <span className="text-foreground">&quot;Next.js&quot;</span>
            <span className="text-muted-foreground">, </span>
            <span className="text-foreground">&quot;TypeScript&quot;</span>
            ],
          </CodeLine>
          <CodeLine n="6">
            {"  "}
            <span className="text-[var(--income)]">openToWork</span>
            <span className="text-muted-foreground">:</span>{" "}
            <span className="text-[var(--warning)]">true</span>
            <span className="text-muted-foreground">,</span>
          </CodeLine>
          <CodeLine n="7">{"};"}</CodeLine>
        </div>

        <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs">
          <span className="flex items-center gap-2 text-muted-foreground">
            <span aria-hidden className="size-1.5 rounded-full bg-primary" />
            open to work
          </span>
          <span className="font-mono text-muted-foreground">
            tsc --noEmit ✓
          </span>
        </div>
      </div>

      <p className="mt-2 text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
        5+ tahun · 30+ proyek · Jakarta
      </p>
    </div>
  );
}
