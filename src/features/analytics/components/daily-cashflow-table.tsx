import { CalendarDays } from "lucide-react";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DailyCashflowRow } from "@/lib/analytics/daily";

const dayFormatter = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function formatDayLabel(dateKey: string) {
  return dayFormatter.format(new Date(`${dateKey}T00:00:00Z`));
}

interface DailyCashflowTableProps {
  rows: DailyCashflowRow[];
  currency: string;
  todayKey: string;
}

export function DailyCashflowTable({
  rows,
  currency,
  todayKey,
}: DailyCashflowTableProps) {
  const hasActivity = rows.some((row) => row.count > 0);
  const totalIncome = rows.reduce((sum, row) => sum + row.income, 0);
  const totalExpense = rows.reduce((sum, row) => sum + row.expense, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading">
          Arus kas harian ({rows.length} hari terakhir)
        </CardTitle>
        <CardDescription>
          Pemasukan dan pengeluaran per tanggal. Transfer antar rekening tidak
          ikut dihitung.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!hasActivity ? (
          <EmptyState
            icon={CalendarDays}
            title="Belum ada aktivitas"
            description={`Tidak ada pemasukan atau pengeluaran dalam ${rows.length} hari terakhir.`}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Arus kas harian: pemasukan, pengeluaran, dan arus kas bersih
              </caption>
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th scope="col" className="py-2.5 pr-4 font-medium">
                    Tanggal
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-right font-medium"
                  >
                    Masuk
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-right font-medium"
                  >
                    Keluar
                  </th>
                  <th
                    scope="col"
                    className="py-2.5 pl-4 text-right font-medium"
                  >
                    Bersih
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((row) => {
                  const isToday = row.date === todayKey;
                  const isEmpty = row.count === 0;
                  return (
                    <tr
                      key={row.date}
                      className={isToday ? "bg-muted/40" : undefined}
                    >
                      <th
                        scope="row"
                        className="py-3 pr-4 text-left font-medium whitespace-nowrap"
                      >
                        {formatDayLabel(row.date)}
                        {isToday ? (
                          <Badge variant="secondary" className="ml-2">
                            Hari ini
                          </Badge>
                        ) : null}
                      </th>
                      <td className="px-4 py-3 text-right">
                        {isEmpty ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <CurrencyDisplay
                            amount={row.income}
                            currency={currency}
                            size="sm"
                            tone={row.income > 0 ? "income" : "neutral"}
                          />
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {isEmpty ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <CurrencyDisplay
                            amount={row.expense}
                            currency={currency}
                            size="sm"
                            tone={row.expense > 0 ? "expense" : "neutral"}
                          />
                        )}
                      </td>
                      <td className="py-3 pl-4 text-right">
                        {isEmpty ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <CurrencyDisplay
                            amount={row.net}
                            currency={currency}
                            size="sm"
                            tone="auto"
                            signed
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t font-medium">
                  <th scope="row" className="py-3 pr-4 text-left">
                    Total
                  </th>
                  <td className="px-4 py-3 text-right">
                    <CurrencyDisplay
                      amount={totalIncome}
                      currency={currency}
                      size="sm"
                      tone="income"
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <CurrencyDisplay
                      amount={totalExpense}
                      currency={currency}
                      size="sm"
                      tone="expense"
                    />
                  </td>
                  <td className="py-3 pl-4 text-right">
                    <CurrencyDisplay
                      amount={totalIncome - totalExpense}
                      currency={currency}
                      size="sm"
                      tone="auto"
                      signed
                    />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
