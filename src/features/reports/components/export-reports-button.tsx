"use client";

import { getTodayKey } from "@/lib/date-utils";
import { sanitizeCsvCell } from "@/components/shared/csv-export-utils";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ExportAccountSummary {
  name: string;
  status: string;
  currency: string;
  initialBalance: number;
  currentBalance: number;
}

export interface ExportTransactionRow {
  occurredOn: string;
  type: string;
  accountName: string;
  transferAccountName: string;
  amount: number;
  note: string;
}

interface ExportReportsButtonProps {
  accounts: ExportAccountSummary[];
  transactions: ExportTransactionRow[];
}

export function ExportReportsButton({
  accounts,
  transactions,
}: ExportReportsButtonProps) {
  const handleDownloadCsv = () => {
    const lines: string[] = [];

    lines.push("RINGKASAN REKENING");
    lines.push(
      ["Rekening", "Status", "Mata Uang", "Saldo Awal", "Saldo Akhir"]
        .map(sanitizeCsvCell)
        .join(","),
    );
    for (const acc of accounts) {
      lines.push(
        [
          acc.name,
          acc.status,
          acc.currency,
          acc.initialBalance,
          acc.currentBalance,
        ]
          .map(sanitizeCsvCell)
          .join(","),
      );
    }

    lines.push("");
    lines.push("RIWAYAT TRANSAKSI");
    lines.push(
      [
        "Tanggal",
        "Jenis",
        "Rekening Asal",
        "Rekening Tujuan",
        "Nominal",
        "Catatan",
      ]
        .map(sanitizeCsvCell)
        .join(","),
    );
    for (const tx of transactions) {
      lines.push(
        [
          tx.occurredOn,
          tx.type,
          tx.accountName,
          tx.transferAccountName,
          tx.amount,
          tx.note,
        ]
          .map(sanitizeCsvCell)
          .join(","),
      );
    }

    const csvContent = "\uFEFF" + lines.join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const today = getTodayKey();
    link.href = url;
    link.download = `rupia-laporan-${today}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleDownloadCsv}
    >
      <Download className="mr-1.5 size-4" />
      Unduh CSV
    </Button>
  );
}
