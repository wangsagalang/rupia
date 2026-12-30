"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { CurrencyInput } from "@/components/shared/currency-input";
import { Button } from "@/components/ui/button";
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
import { FormNotice, type Notice } from "@/features/auth/components/auth-ui";
import { updateTransactionAction } from "@/features/transactions/actions";
import { useTransactionRemoval } from "@/features/transactions/use-transaction-removal";
import { callAction, showActionSuccess, UNDO_SECONDS } from "@/lib/call-action";
import { formatCurrency, formatDate } from "@/lib/format";
import { applyFieldErrors } from "@/lib/forms";
import { isoWeekday, WEEKDAYS } from "@/lib/recurring";
import {
  updateTransactionSchema,
  type UpdateTransactionValues,
} from "@/lib/validations/transactions";
import type { Tables } from "@/types/db";

type ResultRow = Tables<"transactions">;

/** Cukup untuk seminggu jadwal harian; sisanya dibuka bila diminta. */
const COLLAPSED_COUNT = 7;

function resultDay(result: ResultRow, todayKey: string): string {
  const weekday = WEEKDAYS[isoWeekday(result.occurred_on) - 1].label;
  const day = result.occurred_on === todayKey ? "Hari ini" : weekday;
  return `${day}, ${formatDate(result.occurred_on, "UTC")}`;
}

export function RecurringResults({
  results,
  todayKey,
  defaultCurrency,
}: {
  /** Transaksi yang dicatat jadwal, terbaru lebih dulu. */
  results: ResultRow[];
  todayKey: string;
  defaultCurrency: string;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [editing, setEditing] = useState<ResultRow | null>(null);
  const [deleting, setDeleting] = useState<ResultRow | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isPending, startTransition] = useTransition();
  const removeTransaction = useTransactionRemoval(startTransition);

  const form = useForm<UpdateTransactionValues>({
    resolver: zodResolver(
      updateTransactionSchema,
    ) as Resolver<UpdateTransactionValues>,
  });
  const { errors } = form.formState;

  if (results.length === 0) return null;

  const shownResults = isExpanded ? results : results.slice(0, COLLAPSED_COUNT);

  const openEdit = (result: ResultRow) => {
    setNotice(null);
    setEditing(result);
    form.reset({
      id: result.id,
      type: result.type,
      accountId: result.account_id,
      transferAccountId: result.transfer_account_id ?? "",
      categoryId: result.category_id ?? "",
      amount: Number(result.amount),
      occurredOn: result.occurred_on,
      note: result.note ?? "",
    });
  };

  const onSubmit = (values: UpdateTransactionValues) => {
    setNotice(null);
    startTransition(async () => {
      const result = await callAction(() => updateTransactionAction(values));
      if (!result) return;
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        applyFieldErrors(form.setError, result.fieldErrors);
        return;
      }
      setEditing(null);
      showActionSuccess(result.message);
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-heading">
          <span
            aria-hidden
            className="size-2 rounded-full bg-primary shadow-[0_0_12px_var(--ring)]"
          />
          Hasil pemasukan otomatis
        </CardTitle>
        <CardDescription>
          Jumlahnya beda dari jadwal? Ubah nominal hari itu, atau hapus kalau
          tidak dapat. Jadwalnya tidak ikut berubah.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="space-y-2.5">
          {shownResults.map((result) => {
            const day = resultDay(result, todayKey);
            return (
              <li
                key={result.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-border/60 bg-muted/25 px-4 py-3"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-medium">{day}</p>
                  <p className="text-sm text-muted-foreground">
                    {result.note || "Pemasukan otomatis"}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <CurrencyDisplay
                    amount={Number(result.amount)}
                    currency={defaultCurrency}
                    tone="income"
                    signed
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    aria-label={`Ubah nominal ${day}`}
                    onClick={() => openEdit(result)}
                  >
                    <Pencil className="size-4" aria-hidden />
                    Ubah
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={isPending}
                    aria-label={`Hapus hasil ${day}`}
                    onClick={() => setDeleting(result)}
                  >
                    <Trash2
                      className="size-4 text-muted-foreground"
                      aria-hidden
                    />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
        {results.length > COLLAPSED_COUNT ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded((value) => !value)}
          >
            {isExpanded
              ? "Tampilkan lebih sedikit"
              : `Tampilkan ${results.length - COLLAPSED_COUNT} hasil sebelumnya`}
          </Button>
        ) : null}
      </CardContent>

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-heading">Ubah nominal</DialogTitle>
            <DialogDescription>
              {editing ? resultDay(editing, todayKey) : ""}. Jadwal dan hari
              lain tidak berubah.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
            noValidate
          >
            <div className="space-y-1.5">
              <Label htmlFor="result-amount">Nominal yang diterima</Label>
              <Controller
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <CurrencyInput
                    id="result-amount"
                    value={field.value}
                    onValueChange={field.onChange}
                    aria-invalid={Boolean(errors.amount)}
                  />
                )}
              />
              {errors.amount && (
                <p className="text-sm text-expense">{errors.amount.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="result-note">Catatan (opsional)</Label>
              <Input
                id="result-note"
                type="text"
                aria-invalid={Boolean(errors.note)}
                {...form.register("note")}
              />
              {errors.note && (
                <p className="text-sm text-expense">{errors.note.message}</p>
              )}
            </div>
            <FormNotice notice={notice} />
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setEditing(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Menyimpan…" : "Simpan nominal"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus pemasukan ini?"
        description={
          deleting
            ? `${resultDay(deleting, todayKey)} · ${formatCurrency(Number(deleting.amount))}. Jadwalnya tetap berjalan, dan tanggal itu tidak akan dicatat ulang. Kamu masih bisa menekan Urungkan selama ${UNDO_SECONDS} detik.`
            : ""
        }
        confirmLabel="Hapus"
        pending={isPending}
        onConfirm={() => {
          if (deleting) removeTransaction(deleting.id, () => setDeleting(null));
        }}
        onCancel={() => setDeleting(null)}
      />
    </Card>
  );
}
