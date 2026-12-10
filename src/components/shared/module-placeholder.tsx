import { NAV_ITEMS } from "@/components/layout/nav-config";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export function ModulePlaceholder({ href }: { href: string }) {
  const item = NAV_ITEMS.find((entry) => entry.href === href);
  if (!item) return null;

  return (
    <div className="space-y-8">
      <PageHeader title={item.label} description={item.description} />
      <EmptyState
        icon={item.icon}
        title="Modul ini belum tersedia"
        description="Halaman ini masih kerangka. Fiturnya menyusul di tahap berikutnya."
      />
    </div>
  );
}
