import type { ReactNode } from "react";

export default function PortfolioLayout({ children }: { children: ReactNode }) {
  return <div className="relative min-h-dvh overflow-x-clip">{children}</div>;
}
