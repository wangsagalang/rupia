"use client";

import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { Archive, Pencil, RotateCcw, Wallet } from "lucide-react";
import { useState, useTransition } from "react";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { CurrencyInput } from "@/components/shared/currency-input";
import { StatusBadge } from "@/components/shared/status-badge";
import { StatusProgress } from "@/components/shared/status-progress";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import {
  createAccountAction,
  toggleArchiveAccountAction,
  updateAccountAction,
} from "@/features/accounts/actions";
import { FormNotice, type Notice } from "@/features/auth/components/auth-ui";
import {
  callAction,
  showActionProblem,
  showActionSuccess,
} from "@/lib/call-action";
import { formatCurrency } from "@/lib/format";
import { applyFieldErrors } from "@/lib/forms";
import {
  createAccountSchema,
  updateAccountSchema,
  type CreateAccountValues,
  type UpdateAccountValues,
} from "@/lib/validations/accounts";
import type { Tables } from "@/types/db";

import {
  resolveAccountCurrentBalance,
  type AccountBalanceRow,
} from "@/lib/finance-queries";
type AccountRow = Tables<"accounts"> & Partial<AccountBalanceRow>;

const ACCOUNT_TYPE_LABELS: Record<AccountRow["type"], string> = {
  bank: "Rekening Bank",
  e_wallet: "E-Wallet",
  cash: "Kas Tunai",
  savings: "Tabungan",
  credit_card: "Kartu Kredit",
  investment: "Investasi",
  other: "Lainnya",
};

interface AccountsClientProps {
  accounts: AccountRow[];
  defaultCurrency: string;
}

export function AccountsClient({
  accounts,
  defaultCurrency,
}: AccountsClientProps) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [editNotice, setEditNotice] = useState<Notice | null>(null);
  const [editingAccount, setEditingAccount] = useState<AccountRow | null>(null);
  const [archivingAccount, setArchivingAccount] = useState<AccountRow | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    setError,
    formState: { errors },
  } = useForm<CreateAccountValues>({
    resolver: zodResolver(createAccountSchema) as Resolver<CreateAccountValues>,
    defaultValues: {
      name: "",
      type: "bank",
      initialBalance: 0,
    },
  });

  const editForm = useForm<UpdateAccountValues>({
    resolver: zodResolver(updateAccountSchema) as Resolver<UpdateAccountValues>,
    defaultValues: {
      id: "",
      name: "",
      type: "bank",
      initialBalance: 0,
    },
  });

  const selectedType = useWatch({ control, name: "type" });
  const editType = useWatch({ control: editForm.control, name: "type" });

  const activeAccounts = accounts.filter((item) => !item.is_archived);
  const totalBalance = activeAccounts.reduce(
    (sum, item) => sum + resolveAccountCurrentBalance(item),
    0,
  );
  const archivedCount = accounts.length - activeAccounts.length;
  const positiveTotal = activeAccounts.reduce(
    (sum, item) => sum + Math.max(0, resolveAccountCurrentBalance(item)),
    0,
  );
  const distribution = activeAccounts
    .map((item) => {
      const value = Math.max(0, resolveAccountCurrentBalance(item));
      return {
        id: item.id,
        name: item.name,
        value,
        pct: positiveTotal > 0 ? Math.round((value / positiveTotal) * 100) : 0,
      };
    })
    .sort((a, b) => b.value - a.value);
  const largest = distribution[0] ?? null;

  const onSubmit = (values: CreateAccountValues) => {
    setNotice(null);
    startTransition(async () => {
      const result = await callAction(() => createAccountAction(values));
      if (!result) return;
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        applyFieldErrors(setError, result.fieldErrors);
        return;
      }
      showActionSuccess(result.message);
      reset({ name: "", type: values.type, initialBalance: 0 });
    });
  };

  const openEditDialog = (acc: AccountRow) => {
    setEditNotice(null);
    setEditingAccount(acc);
    editForm.reset({
      id: acc.id,
      name: acc.name,
      type: acc.type,
      initialBalance: Number(acc.initial_balance || 0),
    });
  };

  const onEditSubmit = (values: UpdateAccountValues) => {
    setEditNotice(null);
    startTransition(async () => {
      const result = await callAction(() => updateAccountAction(values));
      if (!result) return;
      if (!result.ok) {
        setEditNotice({ type: "error", text: result.error });
        applyFieldErrors(editForm.setError, result.fieldErrors);
        return;
      }
      setEditingAccount(null);
      showActionSuccess(result.message);
    });
  };

  const handleToggleArchive = (accountId: string, nextArchived: boolean) => {
    startTransition(async () => {
      const result = await callAction(() =>
        toggleArchiveAccountAction(accountId, nextArchived),
      );
      if (!result) return;
      setArchivingAccount(null);
      if (!result.ok) {
        showActionProblem(result.error);
        return;
      }
      showActionSuccess(result.message);
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total saldo awal rekening aktif</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalBalance}
                currency={defaultCurrency || "IDR"}
                size="lg"
                tone="auto"
              />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Rekening aktif</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {activeAccounts.length} rekening
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Rekening diarsipkan</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {archivedCount} rekening
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Rekening terbesar</CardDescription>
            <CardTitle className="font-heading text-xl">
              {largest ? largest.name : "Belum ada data"}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <Card className="xl:sticky xl:top-20 xl:col-span-3">
          <CardHeader>
            <CardTitle className="font-heading">Tambah rekening</CardTitle>
            <CardDescription>
              Simpan uang tunai, rekening bank, atau dompet digital di sini.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="space-y-4"
              noValidate
            >
              <div className="space-y-1.5">
                <Label htmlFor="name">Nama rekening</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Contoh: BCA Utama atau GoPay"
                  aria-invalid={Boolean(errors.name)}
                  {...register("name")}
                />
                {errors.name && (
                  <p className="text-xs text-expense">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="type">Jenis rekening</Label>
                <Select
                  value={selectedType}
                  onValueChange={(val) =>
                    setValue("type", val as CreateAccountValues["type"], {
                      shouldValidate: true,
                    })
                  }
                >
                  <SelectTrigger id="type" className="w-full">
                    <SelectValue placeholder="Pilih jenis rekening">
                      {ACCOUNT_TYPE_LABELS[selectedType]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(ACCOUNT_TYPE_LABELS).map(
                      ([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
                {errors.type && (
                  <p className="text-xs text-expense">{errors.type.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="initialBalance">Saldo awal</Label>
                <Controller
                  control={control}
                  name="initialBalance"
                  render={({ field }) => (
                    <CurrencyInput
                      id="initialBalance"
                      value={field.value}
                      onValueChange={field.onChange}
                      // Papan ketik angka di iPhone tidak punya tombol minus.
                      inputMode={
                        selectedType === "credit_card" ? "text" : "numeric"
                      }
                      aria-invalid={Boolean(errors.initialBalance)}
                    />
                  )}
                />
                {errors.initialBalance && (
                  <p className="text-xs text-expense">
                    {errors.initialBalance.message}
                  </p>
                )}
              </div>

              <FormNotice notice={notice} />
              <Button type="submit" className="w-full" disabled={isPending}>
                {isPending ? "Menyimpan…" : "Simpan rekening"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="xl:col-span-6">
          <CardHeader>
            <CardTitle className="font-heading">Daftar rekening</CardTitle>
            <CardDescription>
              Arsipkan rekening yang sudah tidak dipakai.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {accounts.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="Belum ada rekening"
                description="Tambahkan rekening pertamamu lewat formulir di samping, lalu mulai catat transaksi."
              />
            ) : (
              <ul className="divide-y">
                {accounts.map((account) => (
                  <li
                    key={account.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium break-words">
                          {account.name}
                        </span>
                        <StatusBadge variant="neutral">
                          {ACCOUNT_TYPE_LABELS[account.type]}
                        </StatusBadge>
                        {account.is_archived ? (
                          <StatusBadge variant="warning">
                            Diarsipkan
                          </StatusBadge>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Mata uang: {account.currency}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <CurrencyDisplay
                        amount={resolveAccountCurrentBalance(account)}
                        currency={account.currency}
                        tone="neutral"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={isPending}
                        onClick={() => openEditDialog(account)}
                        aria-label="Edit rekening"
                      >
                        <Pencil className="size-4 text-muted-foreground" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={isPending}
                        onClick={() =>
                          account.is_archived
                            ? handleToggleArchive(account.id, false)
                            : setArchivingAccount(account)
                        }
                        aria-label={
                          account.is_archived
                            ? "Aktifkan rekening"
                            : "Arsipkan rekening"
                        }
                      >
                        {account.is_archived ? (
                          <RotateCcw className="size-4 text-muted-foreground" />
                        ) : (
                          <Archive className="size-4 text-muted-foreground" />
                        )}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <div className="space-y-6 xl:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Distribusi saldo</CardTitle>
              <CardDescription>
                Porsi saldo awal tiap rekening aktif.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {distribution.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Belum ada rekening aktif.
                </p>
              ) : (
                <ul className="space-y-4">
                  {distribution.map((item) => (
                    <li key={item.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">{item.name}</span>
                        <span className="text-muted-foreground">
                          {item.pct}%
                        </span>
                      </div>
                      <StatusProgress
                        current={item.pct}
                        target={100}
                        showBadge={false}
                        mode="goal"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Aksi cepat</CardTitle>
              <CardDescription>
                Pindahkan dana atau catat transaksi baru.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Link
                href="/transactions"
                className={buttonVariants({ className: "w-full" })}
              >
                Catat transaksi
              </Link>
              <Link
                href="/reports"
                className={buttonVariants({
                  variant: "outline",
                  className: "w-full",
                })}
              >
                Lihat laporan saldo
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog
        open={Boolean(editingAccount)}
        onOpenChange={(open) => {
          if (!open) setEditingAccount(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-heading">Edit rekening</DialogTitle>
            <DialogDescription>
              Perbarui nama, jenis, atau saldo awal rekening.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={editForm.handleSubmit(onEditSubmit)}
            className="space-y-4"
            noValidate
          >
            <div className="space-y-1.5">
              <Label htmlFor="edit-account-name">Nama rekening</Label>
              <Input
                id="edit-account-name"
                type="text"
                aria-invalid={Boolean(editForm.formState.errors.name)}
                {...editForm.register("name")}
              />
              {editForm.formState.errors.name && (
                <p className="text-xs text-expense">
                  {editForm.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-account-type">Jenis rekening</Label>
              <Select
                value={editType}
                onValueChange={(val) =>
                  editForm.setValue(
                    "type",
                    val as UpdateAccountValues["type"],
                    {
                      shouldValidate: true,
                    },
                  )
                }
              >
                <SelectTrigger id="edit-account-type" className="w-full">
                  <SelectValue placeholder="Pilih jenis rekening">
                    {ACCOUNT_TYPE_LABELS[editType]}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ACCOUNT_TYPE_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {editForm.formState.errors.type && (
                <p className="text-xs text-expense">
                  {editForm.formState.errors.type.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-account-balance">Saldo awal</Label>
              <Controller
                control={editForm.control}
                name="initialBalance"
                render={({ field }) => (
                  <CurrencyInput
                    id="edit-account-balance"
                    value={field.value}
                    onValueChange={field.onChange}
                    // Papan ketik angka di iPhone tidak punya tombol minus.
                    inputMode={editType === "credit_card" ? "text" : "numeric"}
                    aria-invalid={Boolean(
                      editForm.formState.errors.initialBalance,
                    )}
                  />
                )}
              />
              {editForm.formState.errors.initialBalance && (
                <p className="text-xs text-expense">
                  {editForm.formState.errors.initialBalance.message}
                </p>
              )}
            </div>

            <FormNotice notice={editNotice} />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingAccount(null)}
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
        open={archivingAccount !== null}
        title={`Arsipkan ${archivingAccount?.name ?? "rekening"}?`}
        description={
          archivingAccount
            ? `Saldo ${formatCurrency(resolveAccountCurrentBalance(archivingAccount))} tidak lagi dihitung di total, dan pemasukan otomatis ke rekening ini berhenti. Riwayatnya tetap tersimpan, dan kamu bisa mengaktifkannya lagi dari daftar rekening.`
            : ""
        }
        confirmLabel="Arsipkan"
        pendingLabel="Mengarsipkan…"
        confirmVariant="default"
        pending={isPending}
        onConfirm={() => {
          if (archivingAccount) handleToggleArchive(archivingAccount.id, true);
        }}
        onCancel={() => setArchivingAccount(null)}
      />
    </div>
  );
}
