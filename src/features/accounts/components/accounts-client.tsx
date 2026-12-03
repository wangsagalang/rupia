"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Archive, RotateCcw, Wallet } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm, type Resolver } from "react-hook-form";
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
import {
  createAccountAction,
  toggleArchiveAccountAction,
} from "@/features/accounts/actions";
import { FormNotice, type Notice } from "@/features/auth/components/auth-ui";
import { applyFieldErrors } from "@/lib/forms";
import {
  createAccountSchema,
  type CreateAccountValues,
} from "@/lib/validations/accounts";
import type { Tables } from "@/types/db";

type AccountRow = Tables<"accounts">;

const ACCOUNT_TYPE_LABELS: Record<AccountRow["type"], string> = {
  cash: "Tunai",
  bank: "Rekening Bank",
  e_wallet: "E-Wallet",
  savings: "Tabungan",
  investment: "Investasi",
  credit_card: "Kartu Kredit",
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
  const [showArchived, setShowArchived] = useState(false);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    setError,
    formState: { errors },
  } = useForm<CreateAccountValues>({
    resolver: zodResolver(createAccountSchema) as Resolver<CreateAccountValues>,
    defaultValues: {
      name: "",
      type: "cash",
      initialBalance: 0,
      currency: defaultCurrency || "IDR",
    },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const selectedType = watch("type");

  const activeAccounts = accounts.filter((item) => !item.is_archived);
  const archivedAccounts = accounts.filter((item) => item.is_archived);
  const visibleAccounts = showArchived ? archivedAccounts : activeAccounts;

  const totalInitialBalance = activeAccounts.reduce(
    (sum, item) => sum + Number(item.initial_balance || 0),
    0,
  );

  const onCreateSubmit = (values: CreateAccountValues) => {
    setNotice(null);
    startTransition(async () => {
      const result = await createAccountAction(values);
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        applyFieldErrors(setError, result.fieldErrors);
        return;
      }
      setNotice({ type: "success", text: result.message });
      reset({
        name: "",
        type: values.type,
        initialBalance: 0,
        currency: values.currency,
      });
    });
  };

  const handleToggleArchive = (accountId: string, nextArchived: boolean) => {
    setNotice(null);
    startTransition(async () => {
      const result = await toggleArchiveAccountAction(accountId, nextArchived);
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
            <CardDescription>Total saldo awal (aktif)</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalInitialBalance}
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
              {activeAccounts.length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Rekening diarsipkan</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {archivedAccounts.length}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <FormNotice notice={notice} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="font-heading">Tambah rekening</CardTitle>
            <CardDescription>
              Daftarkan dompet tunai, rekening bank, atau e-wallet Anda.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(onCreateSubmit)}
              className="space-y-4"
              noValidate
            >
              <div className="space-y-1.5">
                <Label htmlFor="name">Nama rekening</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Contoh: BCA Utama atau Dompet Tunai"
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
                    <SelectValue placeholder="Pilih jenis rekening" />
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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2 xl:col-span-2">
                  <Label htmlFor="initialBalance">Saldo awal</Label>
                  <Input
                    id="initialBalance"
                    type="number"
                    step="any"
                    inputMode="decimal"
                    aria-invalid={Boolean(errors.initialBalance)}
                    {...register("initialBalance")}
                  />
                  {errors.initialBalance && (
                    <p className="text-xs text-expense">
                      {errors.initialBalance.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="currency">Mata uang</Label>
                  <Input
                    id="currency"
                    type="text"
                    maxLength={6}
                    aria-invalid={Boolean(errors.currency)}
                    {...register("currency")}
                  />
                  {errors.currency && (
                    <p className="text-xs text-expense">
                      {errors.currency.message}
                    </p>
                  )}
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={isPending}>
                {isPending ? "Menyimpan…" : "Simpan rekening"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="font-heading">
                {showArchived ? "Rekening arsip" : "Daftar rekening aktif"}
              </CardTitle>
              <CardDescription>
                {showArchived
                  ? "Rekening yang disembunyikan dari daftar aktif."
                  : "Kelola rekening yang digunakan untuk pencatatan transaksi."}
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={!showArchived ? "default" : "outline"}
                size="sm"
                onClick={() => setShowArchived(false)}
              >
                Aktif ({activeAccounts.length})
              </Button>
              <Button
                type="button"
                variant={showArchived ? "default" : "outline"}
                size="sm"
                onClick={() => setShowArchived(true)}
              >
                Arsip ({archivedAccounts.length})
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {visibleAccounts.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title={
                  showArchived
                    ? "Belum ada rekening diarsipkan"
                    : "Belum ada rekening aktif"
                }
                description={
                  showArchived
                    ? "Rekening yang Anda arsipkan akan muncul di tab ini."
                    : "Tambahkan rekening pertama Anda melalui form di samping untuk mulai mencatat keuangan."
                }
              />
            ) : (
              <ul className="divide-y">
                {visibleAccounts.map((account) => (
                  <li
                    key={account.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{account.name}</span>
                        <Badge variant="secondary">
                          {ACCOUNT_TYPE_LABELS[account.type]}
                        </Badge>
                        {account.is_archived ? (
                          <Badge variant="outline">Diarsipkan</Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Mata uang: {account.currency}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <CurrencyDisplay
                        amount={Number(account.initial_balance || 0)}
                        currency={account.currency}
                        tone="auto"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() =>
                          handleToggleArchive(account.id, !account.is_archived)
                        }
                        aria-label={
                          account.is_archived
                            ? `Aktifkan kembali ${account.name}`
                            : `Arsipkan ${account.name}`
                        }
                      >
                        {account.is_archived ? (
                          <>
                            <RotateCcw className="mr-1.5 size-4" />
                            Pulihkan
                          </>
                        ) : (
                          <>
                            <Archive className="mr-1.5 size-4" />
                            Arsipkan
                          </>
                        )}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
