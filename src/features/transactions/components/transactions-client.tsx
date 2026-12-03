"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeftRight, ReceiptText, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { EmptyState } from "@/components/shared/empty-state";
import { FormNotice, type Notice } from "@/features/auth/components/auth-ui";
import {
  createTransactionAction,
  deleteTransactionAction,
} from "@/features/transactions/actions";
import { applyFieldErrors } from "@/lib/forms";
import {
  createTransactionSchema,
  type CreateTransactionValues,
} from "@/lib/validations/transactions";
import type { Tables } from "@/types/db";

type AccountRow = Tables<"accounts">;
type CategoryRow = Tables<"categories">;
type TransactionRow = Tables<"transactions">;

const TYPE_LABELS: Record<TransactionRow["type"], string> = {
  expense: "Pengeluaran",
  income: "Pemasukan",
  transfer: "Transfer",
};

interface TransactionsClientProps {
  accounts: AccountRow[];
  categories: CategoryRow[];
  transactions: TransactionRow[];
  defaultCurrency: string;
}

export function TransactionsClient({
  accounts,
  categories,
  transactions,
  defaultCurrency,
}: TransactionsClientProps) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [filterType, setFilterType] = useState<"all" | TransactionRow["type"]>(
    "all",
  );
  const [isPending, startTransition] = useTransition();

  const activeAccounts = accounts.filter((item) => !item.is_archived);
  const todayIso = new Date().toISOString().slice(0, 10);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    setError,
    formState: { errors },
  } = useForm<CreateTransactionValues>({
    resolver: zodResolver(
      createTransactionSchema,
    ) as Resolver<CreateTransactionValues>,
    defaultValues: {
      type: "expense",
      accountId: activeAccounts[0]?.id ?? "",
      transferAccountId: activeAccounts[1]?.id ?? "",
      categoryId: "",
      amount: 0,
      occurredOn: todayIso,
      note: "",
    },
  });

  const selectedType = useWatch({ control, name: "type" });
  const selectedAccountId = useWatch({ control, name: "accountId" });
  const selectedTransferAccountId = useWatch({
    control,
    name: "transferAccountId",
  });
  const selectedCategoryId = useWatch({ control, name: "categoryId" });

  const accountMap = new Map(accounts.map((acc) => [acc.id, acc]));
  const categoryMap = new Map(categories.map((cat) => [cat.id, cat]));

  const selectedAccountLabel = selectedAccountId
    ? (() => {
        const acc = accountMap.get(selectedAccountId);
        return acc ? `${acc.name} (${acc.currency})` : undefined;
      })()
    : undefined;

  const selectedTransferAccountLabel = selectedTransferAccountId
    ? (() => {
        const acc = accountMap.get(selectedTransferAccountId);
        return acc ? `${acc.name} (${acc.currency})` : undefined;
      })()
    : undefined;

  const selectedCategoryLabel = selectedCategoryId
    ? categoryMap.get(selectedCategoryId)?.name
    : undefined;

  const matchingCategories = categories.filter((cat) =>
    selectedType === "income" ? cat.kind === "income" : cat.kind === "expense",
  );

  const totalIncome = transactions
    .filter((tx) => tx.type === "income")
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  const totalExpense = transactions
    .filter((tx) => tx.type === "expense")
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  const visibleTransactions =
    filterType === "all"
      ? transactions
      : transactions.filter((tx) => tx.type === filterType);

  const onSubmit = (values: CreateTransactionValues) => {
    setNotice(null);
    startTransition(async () => {
      const result = await createTransactionAction(values);
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        applyFieldErrors(setError, result.fieldErrors);
        return;
      }
      setNotice({ type: "success", text: result.message });
      reset({
        type: values.type,
        accountId: values.accountId,
        transferAccountId: values.transferAccountId,
        categoryId: "",
        amount: 0,
        occurredOn: values.occurredOn,
        note: "",
      });
    });
  };

  const handleDelete = (transactionId: string) => {
    setNotice(null);
    startTransition(async () => {
      const result = await deleteTransactionAction(transactionId);
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        return;
      }
      setNotice({ type: "success", text: result.message });
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total pemasukan</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalIncome}
                currency={defaultCurrency || "IDR"}
                size="lg"
                tone="income"
              />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total pengeluaran</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalExpense}
                currency={defaultCurrency || "IDR"}
                size="lg"
                tone="expense"
              />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Selisih arus kas</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalIncome - totalExpense}
                currency={defaultCurrency || "IDR"}
                size="lg"
                tone="auto"
                signed
              />
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <FormNotice notice={notice} />

      {activeAccounts.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <EmptyState
              icon={ReceiptText}
              title="Belum ada rekening aktif"
              description="Buat minimal satu rekening aktif di menu Rekening terlebih dahulu sebelum mencatat transaksi."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="font-heading">Catat transaksi</CardTitle>
              <CardDescription>
                Simpan pemasukan, pengeluaran, atau transfer antar-rekening.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleSubmit(onSubmit)}
                className="space-y-4"
                noValidate
              >
                <div className="space-y-1.5">
                  <Label htmlFor="type">Jenis transaksi</Label>
                  <Select
                    value={selectedType}
                    onValueChange={(val) => {
                      setValue("type", val as CreateTransactionValues["type"], {
                        shouldValidate: true,
                      });
                      setValue("categoryId", "");
                    }}
                  >
                    <SelectTrigger id="type" className="w-full">
                      <SelectValue placeholder="Pilih jenis transaksi">
                        {TYPE_LABELS[selectedType]}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(TYPE_LABELS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.type && (
                    <p className="text-xs text-expense">
                      {errors.type.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="accountId">
                    {selectedType === "transfer" ? "Rekening asal" : "Rekening"}
                  </Label>
                  <Select
                    value={selectedAccountId}
                    onValueChange={(val) =>
                      setValue("accountId", val ?? "", {
                        shouldValidate: true,
                      })
                    }
                  >
                    <SelectTrigger id="accountId" className="w-full">
                      <SelectValue placeholder="Pilih rekening">
                        {selectedAccountLabel}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {activeAccounts.map((acc) => (
                        <SelectItem key={acc.id} value={acc.id}>
                          {acc.name} ({acc.currency})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.accountId && (
                    <p className="text-xs text-expense">
                      {errors.accountId.message}
                    </p>
                  )}
                </div>

                {selectedType === "transfer" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="transferAccountId">Rekening tujuan</Label>
                    <Select
                      value={selectedTransferAccountId ?? ""}
                      onValueChange={(val) =>
                        setValue("transferAccountId", val ?? "", {
                          shouldValidate: true,
                        })
                      }
                    >
                      <SelectTrigger id="transferAccountId" className="w-full">
                        <SelectValue placeholder="Pilih rekening tujuan">
                          {selectedTransferAccountLabel}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {activeAccounts.map((acc) => (
                          <SelectItem key={acc.id} value={acc.id}>
                            {acc.name} ({acc.currency})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.transferAccountId && (
                      <p className="text-xs text-expense">
                        {errors.transferAccountId.message}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label htmlFor="categoryId">Kategori (opsional)</Label>
                    <Select
                      value={selectedCategoryId ?? ""}
                      onValueChange={(val) =>
                        setValue("categoryId", val ?? "", {
                          shouldValidate: true,
                        })
                      }
                    >
                      <SelectTrigger id="categoryId" className="w-full">
                        <SelectValue placeholder="Tanpa kategori">
                          {selectedCategoryLabel}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {matchingCategories.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="amount">Nominal</Label>
                  <Input
                    id="amount"
                    type="number"
                    min="1"
                    step="any"
                    inputMode="decimal"
                    aria-invalid={Boolean(errors.amount)}
                    {...register("amount")}
                  />
                  {errors.amount && (
                    <p className="text-xs text-expense">
                      {errors.amount.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="occurredOn">Tanggal transaksi</Label>
                  <Input
                    id="occurredOn"
                    type="date"
                    aria-invalid={Boolean(errors.occurredOn)}
                    {...register("occurredOn")}
                  />
                  {errors.occurredOn && (
                    <p className="text-xs text-expense">
                      {errors.occurredOn.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="note">Catatan (opsional)</Label>
                  <Input
                    id="note"
                    type="text"
                    placeholder="Contoh: Makan siang atau uang saku"
                    aria-invalid={Boolean(errors.note)}
                    {...register("note")}
                  />
                  {errors.note && (
                    <p className="text-xs text-expense">
                      {errors.note.message}
                    </p>
                  )}
                </div>

                <Button type="submit" className="w-full" disabled={isPending}>
                  {isPending ? "Menyimpan…" : "Simpan transaksi"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-wrap items-center justify-between gap-3 space-y-0">
              <div>
                <CardTitle className="font-heading">
                  Riwayat transaksi
                </CardTitle>
                <CardDescription>
                  Menampilkan {visibleTransactions.length} transaksi tercatat.
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["all", "Semua"],
                    ["expense", "Pengeluaran"],
                    ["income", "Pemasukan"],
                    ["transfer", "Transfer"],
                  ] as const
                ).map(([key, label]) => (
                  <Button
                    key={key}
                    type="button"
                    size="sm"
                    variant={filterType === key ? "default" : "outline"}
                    onClick={() => setFilterType(key)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              {visibleTransactions.length === 0 ? (
                <EmptyState
                  icon={ReceiptText}
                  title="Belum ada transaksi"
                  description="Catat transaksi pertama Anda melalui form di samping untuk mulai memantau arus kas."
                />
              ) : (
                <ul className="divide-y">
                  {visibleTransactions.map((tx) => {
                    const sourceAccount = accountMap.get(tx.account_id);
                    const targetAccount = tx.transfer_account_id
                      ? accountMap.get(tx.transfer_account_id)
                      : null;
                    const category = tx.category_id
                      ? categoryMap.get(tx.category_id)
                      : null;

                    const signedAmount =
                      tx.type === "income"
                        ? Number(tx.amount)
                        : tx.type === "expense"
                          ? -Number(tx.amount)
                          : Number(tx.amount);

                    return (
                      <li
                        key={tx.id}
                        className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">
                              {tx.note || TYPE_LABELS[tx.type]}
                            </span>
                            <Badge
                              variant="secondary"
                              className={
                                tx.type === "income"
                                  ? "bg-income-soft text-income"
                                  : tx.type === "expense"
                                    ? "bg-expense-soft text-expense"
                                    : undefined
                              }
                            >
                              {TYPE_LABELS[tx.type]}
                            </Badge>
                            {category ? (
                              <Badge variant="outline">{category.name}</Badge>
                            ) : null}
                          </div>
                          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            <span>{tx.occurred_on}</span>
                            <span>·</span>
                            <span>
                              {sourceAccount?.name ?? "Rekening terhapus"}
                            </span>
                            {tx.type === "transfer" && targetAccount ? (
                              <>
                                <ArrowLeftRight className="inline size-3" />
                                <span>{targetAccount.name}</span>
                              </>
                            ) : null}
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          <CurrencyDisplay
                            amount={signedAmount}
                            currency={
                              sourceAccount?.currency ??
                              (defaultCurrency || "IDR")
                            }
                            tone={tx.type === "transfer" ? "neutral" : "auto"}
                            signed={tx.type !== "transfer"}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending}
                            onClick={() => handleDelete(tx.id)}
                            aria-label="Hapus transaksi"
                          >
                            <Trash2 className="size-4 text-muted-foreground" />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
