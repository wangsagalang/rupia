"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { processDueRecurringIncomesAction } from "@/features/recurring-incomes/actions";

export function RecurringIncomeSync() {
  const router = useRouter();
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    processDueRecurringIncomesAction()
      .then((result) => {
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        if (result.created > 0) {
          toast.success(result.message);
          router.refresh();
        }
      })
      .catch(() => {
        toast.error("Pemasukan otomatis gagal diproses. Coba muat ulang.");
      });
  }, [router]);

  return null;
}
