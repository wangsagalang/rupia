"use client";
import Link from "next/link";
import type { DeletedTransaction } from "@/features/transactions/restore";
import { ALREADY_SAVED_CODE } from "@/features/transactions/same-transaction";
import {
  callAction,
  showActionProblem,
  showActionSuccess,
  UNDO_SECONDS,
} from "@/lib/call-action";
import { formatArchivable, formatCurrency, formatDate } from "@/lib/format";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

import { getTodayKey } from "@/lib/date-utils";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Pencil,
  ReceiptText,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import { useState, useTransition } from "react";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { StatusBadge } from "@/components/shared/status-badge";
import { CurrencyInput } from "@/components/shared/currency-input";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { FormNotice, type Notice } from "@/features/auth/components/auth-ui";
import {
  createTransactionAction,
  deleteTransactionAction,
  restoreTransactionAction,
  updateTransactionAction,
} from "@/features/transactions/actions";
import { includesQuery } from "@/features/transactions/search";
import { useTransactionSearch } from "@/features/transactions/use-transaction-search";
import { parseMonthKey } from "@/lib/month-key";
import { applyFieldErrors } from "@/lib/forms";
import {
  createTransactionSchema,
  updateTransactionSchema,
  type CreateTransactionValues,
  type UpdateTransactionValues,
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

const PAGE_SIZE = 100;

function describeDeletion(tx: TransactionRow): string {
  const details = [
    tx.note,
    `${TYPE_LABELS[tx.type]} ${formatCurrency(Number(tx.amount))}`,
    formatDate(tx.occurred_on, "UTC"),
  ].filter(Boolean);
  return `${details.join(" · ")}. Setelah dihapus, kamu masih bisa menekan Urungkan selama ${UNDO_SECONDS} detik.`;
}

const formatCount = (count: number) => count.toLocaleString("id-ID");

interface TransactionsClientProps {
  accounts: AccountRow[];
  categories: CategoryRow[];
  initialTransactions: TransactionRow[];
  /** Jumlah seluruh transaksi; bisa lebih banyak dari `initialTransactions`. */
  transactionCount: number;
  totals: { income: number; expense: number };
  defaultCurrency: string;
  today: string;
}

export function TransactionsClient({
  accounts,
  categories,
  initialTransactions,
  transactionCount,
  totals,
  defaultCurrency,
  today,
}: TransactionsClientProps) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [editNotice, setEditNotice] = useState<Notice | null>(null);
  const [filterType, setFilterType] = useState<"all" | TransactionRow["type"]>(
    "all",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [editingTx, setEditingTx] = useState<TransactionRow | null>(null);
  const [deletingTx, setDeletingTx] = useState<TransactionRow | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [isPending, startTransition] = useTransition();

  const activeAccounts = accounts.filter((item) => !item.is_archived);
  const todayIso = today || getTodayKey();
  const totalIncome = totals.income;
  const totalExpense = totals.expense;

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
      amount: "" as unknown as number,
      occurredOn: todayIso,
      note: "",
    },
  });

  const editForm = useForm<UpdateTransactionValues>({
    resolver: zodResolver(
      updateTransactionSchema,
    ) as Resolver<UpdateTransactionValues>,
    defaultValues: {
      id: "",
      type: "expense",
      accountId: "",
      transferAccountId: "",
      categoryId: "",
      amount: "" as unknown as number,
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

  const editType = useWatch({ control: editForm.control, name: "type" });
  const editAccountId = useWatch({
    control: editForm.control,
    name: "accountId",
  });
  const editTransferAccountId = useWatch({
    control: editForm.control,
    name: "transferAccountId",
  });
  const editCategoryId = useWatch({
    control: editForm.control,
    name: "categoryId",
  });

  const accountMap = new Map(accounts.map((acc) => [acc.id, acc]));
  const categoryMap = new Map(categories.map((cat) => [cat.id, cat]));

  const formatAccountLabel = (id: string | undefined) => {
    if (!id) return undefined;
    const acc = accountMap.get(id);
    if (!acc) return undefined;
    return acc.is_archived
      ? `${acc.name} (${acc.currency}, diarsipkan)`
      : `${acc.name} (${acc.currency})`;
  };

  const selectedAccountLabel = formatAccountLabel(selectedAccountId);
  const selectedTransferAccountLabel = formatAccountLabel(
    selectedTransferAccountId,
  );
  const formatCategoryLabel = (id: string | undefined) => {
    const category = id ? categoryMap.get(id) : undefined;
    return category ? formatArchivable(category) : undefined;
  };
  const selectedCategoryLabel = formatCategoryLabel(selectedCategoryId);

  const editAccountLabel = formatAccountLabel(editAccountId);
  const editTransferAccountLabel = formatAccountLabel(editTransferAccountId);
  const editCategoryLabel = formatCategoryLabel(editCategoryId);

  const matchesKind = (cat: CategoryRow, type: TransactionRow["type"]) =>
    cat.kind === (type === "income" ? "income" : "expense");
  const matchingCategories = categories.filter(
    (cat) => !cat.is_archived && matchesKind(cat, selectedType),
  );

  // Yang diarsipkan hanya ditawarkan bila memang dipakai transaksi ini.
  const editAccounts = accounts.filter(
    (acc) =>
      !acc.is_archived ||
      acc.id === editingTx?.account_id ||
      acc.id === editingTx?.transfer_account_id,
  );
  const editMatchingCategories = categories.filter(
    (cat) =>
      (!cat.is_archived || cat.id === editingTx?.category_id) &&
      matchesKind(cat, editType),
  );

  const query = searchQuery.trim();
  const isFiltered = Boolean(query || filterMonth) || filterType !== "all";
  // Browser hanya memegang transaksi terbaru. Di luar itu, server yang mencari.
  const usesServer =
    transactionCount > initialTransactions.length &&
    (isFiltered || visibleLimit > initialTransactions.length);
  const search = useTransactionSearch(
    {
      query,
      month: parseMonthKey(filterMonth, ""),
      type: filterType,
      limit: visibleLimit,
    },
    { enabled: usesServer, version: initialTransactions },
  );

  const accountName = (id: string | null) =>
    id ? accountMap.get(id)?.name : null;
  const localMatches = usesServer
    ? []
    : initialTransactions.filter(
        (tx) =>
          (filterType === "all" || tx.type === filterType) &&
          (!filterMonth || tx.occurred_on.startsWith(filterMonth)) &&
          (!query ||
            includesQuery(tx.note, query) ||
            includesQuery(accountName(tx.account_id), query) ||
            includesQuery(accountName(tx.transfer_account_id), query) ||
            includesQuery(
              tx.category_id ? categoryMap.get(tx.category_id)?.name : null,
              query,
            )),
      );
  const matchedCount = !isFiltered
    ? transactionCount
    : usesServer
      ? search.matched
      : localMatches.length;
  // Saat memuat di luar transaksi terbaru, yang sudah ada tetap ditampilkan.
  const shownTransactions = !usesServer
    ? localMatches.slice(0, visibleLimit)
    : !isFiltered && search.rows.length === 0
      ? initialTransactions
      : search.rows;
  const isSearching = isFiltered && search.isLoading;
  const isLoadingMore =
    usesServer &&
    shownTransactions.length < Math.min(visibleLimit, matchedCount);

  const onSubmit = (values: CreateTransactionValues) => {
    setNotice(null);
    startTransition(async () => {
      const result = await callAction(() =>
        createTransactionAction({
          ...values,
          clientRequestId: requestId,
        }),
      );
      if (!result) return;
      if (!result.ok) {
        if (result.code === ALREADY_SAVED_CODE) {
          setRequestId(crypto.randomUUID());
          showActionProblem("Isian ini belum disimpan", result.error);
          return;
        }
        setNotice({ type: "error", text: result.error });
        applyFieldErrors(setError, result.fieldErrors);
        return;
      }
      showActionSuccess(result.message);
      setRequestId(crypto.randomUUID());
      reset({
        type: values.type,
        accountId: values.accountId,
        transferAccountId: values.transferAccountId,
        categoryId: "",
        amount: "" as unknown as number,
        occurredOn: values.occurredOn,
        note: "",
      });
    });
  };

  const openEditDialog = (tx: TransactionRow) => {
    setEditNotice(null);
    setEditingTx(tx);
    editForm.reset({
      id: tx.id,
      type: tx.type,
      accountId: tx.account_id,
      transferAccountId: tx.transfer_account_id ?? "",
      categoryId: tx.category_id ?? "",
      amount: Number(tx.amount || 0),
      occurredOn: tx.occurred_on,
      note: tx.note ?? "",
    });
  };

  const onEditSubmit = (values: UpdateTransactionValues) => {
    setEditNotice(null);
    startTransition(async () => {
      const result = await callAction(() => updateTransactionAction(values));
      if (!result) return;
      if (!result.ok) {
        setEditNotice({ type: "error", text: result.error });
        applyFieldErrors(editForm.setError, result.fieldErrors);
        return;
      }
      setEditingTx(null);
      showActionSuccess(result.message);
    });
  };

  const handleRestore = (deleted: DeletedTransaction) => {
    startTransition(async () => {
      const result = await callAction(() => restoreTransactionAction(deleted));
      if (result?.ok) {
        showActionSuccess(result.message);
        return;
      }
      showActionProblem(
        "Transaksi belum dikembalikan",
        result?.error ?? "Periksa internet, lalu coba lagi.",
        { label: "Coba lagi", onClick: () => handleRestore(deleted) },
      );
    });
  };

  const handleDelete = (transactionId: string) => {
    startTransition(async () => {
      const result = await callAction(() =>
        deleteTransactionAction(transactionId),
      );
      if (!result) return;
      setDeletingTx(null);
      if (!result.ok) {
        showActionProblem(result.error);
        return;
      }
      showActionSuccess(result.message, {
        id: transactionId,
        onClick: () => handleRestore(result.deleted),
      });
    });
  };

  const summaryCards = (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <Card className="relative overflow-hidden border-[var(--income)]/25">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-12 -right-10 size-32 rounded-full bg-[var(--income)]/10 blur-2xl"
        />
        <CardHeader className="relative pb-2">
          <CardDescription className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.12em] uppercase">
            <span className="flex size-7 items-center justify-center rounded-full bg-[var(--income-soft)] text-[var(--income)]">
              <ArrowDownLeft className="size-3.5" aria-hidden />
            </span>
            Total pemasukan
          </CardDescription>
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
      <Card className="relative overflow-hidden border-[var(--expense)]/25">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-12 -right-10 size-32 rounded-full bg-[var(--expense)]/10 blur-2xl"
        />
        <CardHeader className="relative pb-2">
          <CardDescription className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.12em] uppercase">
            <span className="flex size-7 items-center justify-center rounded-full bg-[var(--expense-soft)] text-[var(--expense)]">
              <ArrowUpRight className="size-3.5" aria-hidden />
            </span>
            Total pengeluaran
          </CardDescription>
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
      <Card className="relative overflow-hidden border-primary/25">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-12 -right-10 size-32 rounded-full bg-primary/10 blur-2xl"
        />
        <CardHeader className="relative pb-2">
          <CardDescription className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.12em] uppercase">
            <span className="flex size-7 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Wallet className="size-3.5" aria-hidden />
            </span>
            Selisih arus kas
          </CardDescription>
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
  );

  return (
    <div className="space-y-6">
      {" "}
      {activeAccounts.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <EmptyState
              icon={ReceiptText}
              title="Belum ada rekening aktif"
              description="Buat satu rekening aktif dulu, lalu mulai catat transaksi."
              action={
                <Link
                  href="/accounts"
                  className={buttonVariants({ className: "w-full sm:w-auto" })}
                >
                  Tambah rekening
                </Link>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
          <Card className="border-primary/20 shadow-[var(--shadow-float)] xl:sticky xl:top-20 xl:col-span-4 2xl:col-span-3">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-heading">
                <span
                  aria-hidden
                  className="size-2 rounded-full bg-primary shadow-[0_0_12px_var(--ring)]"
                />
                Catat transaksi
              </CardTitle>
              <CardDescription>
                Catat pemasukan, pengeluaran, atau pindah saldo antar rekening.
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
                        <SelectItem value="">Tanpa kategori</SelectItem>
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
                  <Controller
                    control={control}
                    name="amount"
                    render={({ field }) => (
                      <CurrencyInput
                        id="amount"
                        value={field.value}
                        onValueChange={(val) => field.onChange(val)}
                        aria-invalid={Boolean(errors.amount)}
                      />
                    )}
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

                <FormNotice notice={notice} />
                <Button type="submit" className="w-full" disabled={isPending}>
                  {isPending ? "Menyimpan…" : "Simpan transaksi"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-6 xl:col-span-8 2xl:col-span-9">
            {summaryCards}
            <Card>
              <CardHeader className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2 font-heading">
                      <span
                        aria-hidden
                        className="size-2 rounded-full bg-primary shadow-[0_0_12px_var(--ring)]"
                      />
                      Riwayat transaksi
                    </CardTitle>
                    <CardDescription>
                      {isSearching
                        ? "Mencari di seluruh riwayat…"
                        : search.hasFailed && shownTransactions.length === 0
                          ? "Pencarian belum berhasil."
                          : `Menampilkan ${formatCount(shownTransactions.length)} dari ${formatCount(matchedCount)} transaksi yang cocok (${formatCount(transactionCount)} total).`}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-1 rounded-full border border-border/60 bg-muted/35 p-1">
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
                        onClick={() => {
                          setFilterType(key);
                          setVisibleLimit(PAGE_SIZE);
                        }}
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="relative sm:col-span-2">
                    <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
                    <Input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setVisibleLimit(PAGE_SIZE);
                      }}
                      maxLength={200}
                      placeholder="Cari catatan, rekening, atau kategori..."
                      className="pl-9"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      type="month"
                      value={filterMonth}
                      onChange={(e) => {
                        setFilterMonth(e.target.value);
                        setVisibleLimit(PAGE_SIZE);
                      }}
                      aria-label="Filter bulan transaksi"
                    />
                    {filterMonth ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setFilterMonth("");
                          setVisibleLimit(PAGE_SIZE);
                        }}
                      >
                        Reset
                      </Button>
                    ) : null}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="xl:max-h-[calc(100dvh-24rem)] xl:overflow-y-auto">
                {isSearching ? (
                  <div className="space-y-2.5" role="status">
                    <span className="sr-only">Mencari transaksi</span>
                    <Skeleton className="h-20 w-full rounded-2xl" />
                    <Skeleton className="h-20 w-full rounded-2xl" />
                    <Skeleton className="h-20 w-full rounded-2xl" />
                  </div>
                ) : search.hasFailed && shownTransactions.length === 0 ? (
                  <EmptyState
                    icon={ReceiptText}
                    title="Pencarian belum berhasil"
                    description="Transaksinya mungkin ada, tapi belum bisa dimuat. Periksa internet, lalu coba lagi."
                    action={
                      <Button type="button" onClick={search.retry}>
                        Coba lagi
                      </Button>
                    }
                  />
                ) : shownTransactions.length === 0 ? (
                  <EmptyState
                    icon={ReceiptText}
                    title="Tidak ada transaksi yang cocok"
                    description="Catat transaksi baru atau sesuaikan filter pencarian di atas."
                  />
                ) : (
                  <ul className="space-y-2.5">
                    {shownTransactions.map((tx) => {
                      const sourceAccount = accountMap.get(tx.account_id);
                      const targetAccount = tx.transfer_account_id
                        ? accountMap.get(tx.transfer_account_id)
                        : null;
                      const category = tx.category_id
                        ? categoryMap.get(tx.category_id)
                        : null;
                      const TypeIcon =
                        tx.type === "income"
                          ? ArrowDownLeft
                          : tx.type === "expense"
                            ? ArrowUpRight
                            : ArrowLeftRight;

                      const signedAmount =
                        tx.type === "income"
                          ? Number(tx.amount)
                          : tx.type === "expense"
                            ? -Number(tx.amount)
                            : Number(tx.amount);

                      return (
                        <li
                          key={tx.id}
                          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/60 bg-muted/25 px-4 py-3.5 transition-colors hover:border-border hover:bg-muted/40"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={cn(
                                "flex size-10 shrink-0 items-center justify-center rounded-full border",
                                tx.type === "income"
                                  ? "border-[var(--income)]/25 bg-[var(--income-soft)] text-[var(--income)]"
                                  : tx.type === "expense"
                                    ? "border-[var(--expense)]/25 bg-[var(--expense-soft)] text-[var(--expense)]"
                                    : "border-border bg-elevated text-muted-foreground",
                              )}
                            >
                              <TypeIcon className="size-4" aria-hidden />
                            </span>
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold">
                                  {tx.note || TYPE_LABELS[tx.type]}
                                </span>
                                <StatusBadge
                                  variant={
                                    tx.type === "income"
                                      ? "income"
                                      : tx.type === "expense"
                                        ? "expense"
                                        : "neutral"
                                  }
                                >
                                  {TYPE_LABELS[tx.type]}
                                </StatusBadge>
                                {category ? (
                                  <StatusBadge variant="neutral">
                                    {formatArchivable(category)}
                                  </StatusBadge>
                                ) : null}
                              </div>
                              <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                                <span>{formatDate(tx.occurred_on, "UTC")}</span>
                                <span>·</span>
                                <span>
                                  {sourceAccount
                                    ? formatArchivable(sourceAccount)
                                    : "Rekening terhapus"}
                                </span>
                                {tx.type === "transfer" && targetAccount ? (
                                  <>
                                    <ArrowLeftRight className="inline size-3" />
                                    <span>
                                      {formatArchivable(targetAccount)}
                                    </span>
                                  </>
                                ) : null}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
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
                              onClick={() => openEditDialog(tx)}
                              aria-label="Edit transaksi"
                            >
                              <Pencil className="size-4 text-muted-foreground" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              disabled={isPending}
                              onClick={() => setDeletingTx(tx)}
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

                {matchedCount > shownTransactions.length &&
                shownTransactions.length > 0 ? (
                  <div className="flex justify-center border-t border-border/60 pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isLoadingMore && !search.hasFailed}
                      onClick={() =>
                        search.hasFailed
                          ? search.retry()
                          : setVisibleLimit((value) => value + PAGE_SIZE)
                      }
                    >
                      {isLoadingMore && !search.hasFailed
                        ? "Memuat…"
                        : "Muat 100 transaksi lagi"}
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
      <Dialog
        open={Boolean(editingTx)}
        onOpenChange={(open) => {
          if (!open) setEditingTx(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-heading">Edit transaksi</DialogTitle>
            <DialogDescription>
              Ubah nominal, rekening, kategori, atau tanggal transaksi.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={editForm.handleSubmit(onEditSubmit)}
            className="space-y-4"
            noValidate
          >
            <div className="space-y-1.5">
              <Label htmlFor="edit-type">Jenis transaksi</Label>
              <Select
                value={editType}
                onValueChange={(val) => {
                  editForm.setValue(
                    "type",
                    val as UpdateTransactionValues["type"],
                    { shouldValidate: true },
                  );
                  editForm.setValue("categoryId", "");
                }}
              >
                <SelectTrigger id="edit-type" className="w-full">
                  <SelectValue placeholder="Pilih jenis transaksi">
                    {TYPE_LABELS[editType]}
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
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-accountId">
                {editType === "transfer" ? "Rekening asal" : "Rekening"}
              </Label>
              <Select
                value={editAccountId}
                onValueChange={(val) =>
                  editForm.setValue("accountId", val ?? "", {
                    shouldValidate: true,
                  })
                }
              >
                <SelectTrigger id="edit-accountId" className="w-full">
                  <SelectValue placeholder="Pilih rekening">
                    {editAccountLabel}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {editAccounts.map((acc) => (
                    <SelectItem key={acc.id} value={acc.id}>
                      {formatAccountLabel(acc.id)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {editForm.formState.errors.accountId && (
                <p className="text-xs text-expense">
                  {editForm.formState.errors.accountId.message}
                </p>
              )}
            </div>

            {editType === "transfer" ? (
              <div className="space-y-1.5">
                <Label htmlFor="edit-transferAccountId">Rekening tujuan</Label>
                <Select
                  value={editTransferAccountId ?? ""}
                  onValueChange={(val) =>
                    editForm.setValue("transferAccountId", val ?? "", {
                      shouldValidate: true,
                    })
                  }
                >
                  <SelectTrigger id="edit-transferAccountId" className="w-full">
                    <SelectValue placeholder="Pilih rekening tujuan">
                      {editTransferAccountLabel}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {editAccounts.map((acc) => (
                      <SelectItem key={acc.id} value={acc.id}>
                        {formatAccountLabel(acc.id)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {editForm.formState.errors.transferAccountId && (
                  <p className="text-xs text-expense">
                    {editForm.formState.errors.transferAccountId.message}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="edit-categoryId">Kategori (opsional)</Label>
                <Select
                  value={editCategoryId ?? ""}
                  onValueChange={(val) =>
                    editForm.setValue("categoryId", val ?? "", {
                      shouldValidate: true,
                    })
                  }
                >
                  <SelectTrigger id="edit-categoryId" className="w-full">
                    <SelectValue placeholder="Tanpa kategori">
                      {editCategoryLabel}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Tanpa kategori</SelectItem>
                    {editMatchingCategories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {formatArchivable(cat)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="edit-amount">Nominal</Label>
              <Controller
                control={editForm.control}
                name="amount"
                render={({ field }) => (
                  <CurrencyInput
                    id="edit-amount"
                    value={field.value}
                    onValueChange={(val) => field.onChange(val)}
                    aria-invalid={Boolean(editForm.formState.errors.amount)}
                  />
                )}
              />
              {editForm.formState.errors.amount && (
                <p className="text-xs text-expense">
                  {editForm.formState.errors.amount.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-occurredOn">Tanggal transaksi</Label>
              <Input
                id="edit-occurredOn"
                type="date"
                aria-invalid={Boolean(editForm.formState.errors.occurredOn)}
                {...editForm.register("occurredOn")}
              />
              {editForm.formState.errors.occurredOn && (
                <p className="text-xs text-expense">
                  {editForm.formState.errors.occurredOn.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-note">Catatan (opsional)</Label>
              <Input
                id="edit-note"
                type="text"
                aria-invalid={Boolean(editForm.formState.errors.note)}
                {...editForm.register("note")}
              />
              {editForm.formState.errors.note && (
                <p className="text-xs text-expense">
                  {editForm.formState.errors.note.message}
                </p>
              )}
            </div>

            <FormNotice notice={editNotice} />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingTx(null)}
                disabled={isPending}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Menyimpan…" : "Simpan perubahan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deletingTx !== null}
        title="Hapus transaksi?"
        description={deletingTx ? describeDeletion(deletingTx) : ""}
        confirmLabel="Hapus"
        pending={isPending}
        onConfirm={() => {
          if (deletingTx) handleDelete(deletingTx.id);
        }}
        onCancel={() => setDeletingTx(null)}
      />
    </div>
  );
}
