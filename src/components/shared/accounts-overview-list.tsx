import type { ReactNode } from "react";
import { AccountSummaryCard } from "@/components/shared/account-summary-card";
import { EmptyStateAction } from "@/components/shared/empty-state-action";
import { StatBlock } from "@/components/shared/stat-block";
import { AmountText } from "@/components/shared/amount-text";
import {
  resolveAccountCurrentBalance,
  resolveAccountInitialBalance,
  summarizeAccounts,
  type AccountBalanceRow,
} from "@/lib/finance-queries";
import { cn } from "@/lib/utils";

interface AccountsOverviewListProps {
  accounts: AccountBalanceRow[];
  defaultCurrency?: string;
  onAddAccount?: () => void;
  renderAccountActions?: (account: AccountBalanceRow) => ReactNode;
  className?: string;
}

export function AccountsOverviewList({
  accounts,
  defaultCurrency = "IDR",
  onAddAccount,
  renderAccountActions,
  className,
}: AccountsOverviewListProps) {
  const {
    activeAccounts,
    archivedAccounts,
    totalActiveBalance,
    totalInitialBalance,
  } = summarizeAccounts(accounts);

  return (
    <div className={cn("space-y-6", className)}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatBlock
          label="Total saldo aktif"
          value={
            <AmountText
              value={totalActiveBalance}
              currency={defaultCurrency}
              tone="auto"
            />
          }
          sublabel={`${activeAccounts.length} rekening aktif`}
          accent="forest"
        />

        <StatBlock
          label="Total saldo awal"
          value={
            <AmountText
              value={totalInitialBalance}
              currency={defaultCurrency}
            />
          }
          sublabel="Saldo sebelum transaksi"
          accent="sage"
        />
      </div>

      <section aria-label="Daftar rekening aktif" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
            Rekening Aktif
          </h2>
          <span className="text-xs text-muted-foreground">
            {activeAccounts.length} rekening
          </span>
        </div>

        {activeAccounts.length === 0 ? (
          <EmptyStateAction
            title="Belum ada rekening aktif"
            description="Tambahkan rekening tunai, bank, atau e-wallet untuk mulai mencatat."
            actionLabel={onAddAccount ? "Tambah rekening" : undefined}
            onAction={onAddAccount}
          />
        ) : (
          <div className="space-y-2.5">
            {activeAccounts.map((acc) => (
              <AccountSummaryCard
                key={acc.id}
                name={acc.name ?? "Rekening"}
                typeLabel={acc.type ?? null}
                currentBalance={resolveAccountCurrentBalance(acc)}
                initialBalance={resolveAccountInitialBalance(acc)}
                currency={acc.currency ?? defaultCurrency}
                isArchived={false}
                actions={
                  renderAccountActions ? renderAccountActions(acc) : null
                }
              />
            ))}
          </div>
        )}
      </section>

      {archivedAccounts.length > 0 ? (
        <section aria-label="Daftar rekening diarsipkan" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold tracking-tight text-muted-foreground">
              Rekening Diarsipkan
            </h2>
            <span className="text-xs text-muted-foreground">
              {archivedAccounts.length} rekening
            </span>
          </div>

          <div className="space-y-2.5">
            {archivedAccounts.map((acc) => (
              <AccountSummaryCard
                key={acc.id}
                name={acc.name ?? "Rekening"}
                typeLabel={acc.type ?? null}
                currentBalance={resolveAccountCurrentBalance(acc)}
                initialBalance={resolveAccountInitialBalance(acc)}
                currency={acc.currency ?? defaultCurrency}
                isArchived={true}
                actions={
                  renderAccountActions ? renderAccountActions(acc) : null
                }
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
