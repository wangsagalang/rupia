import { Check } from "lucide-react";
import { experience } from "../data";

export function ExperienceTimeline() {
  return (
    <ol className="relative space-y-8 border-l border-border pl-6 sm:pl-8">
      {experience.map((item) => (
        <li key={`${item.company}-${item.period}`} className="relative">
          <span
            aria-hidden
            className="absolute top-1.5 -left-6 size-2.5 -translate-x-1/2 rounded-full border-2 border-background bg-primary sm:-left-8"
          />
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
              {item.period}
            </p>
            <h3 className="font-heading text-lg font-bold">{item.role}</h3>
            <p className="text-sm font-medium text-muted-foreground">
              {item.company}
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {item.description}
            </p>
            <ul className="space-y-1.5 pt-1">
              {item.highlights.map((highlight) => (
                <li
                  key={highlight}
                  className="flex gap-2 text-sm text-muted-foreground"
                >
                  <Check
                    className="mt-0.5 size-4 shrink-0 text-primary"
                    aria-hidden
                  />
                  <span>{highlight}</span>
                </li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  );
}
