"use client";

import { useEffect, useRef } from "react";
import { processDueRecurringIncomesAction } from "@/features/recurring-incomes/actions";

export function RecurringIncomeSync() {
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    processDueRecurringIncomesAction().catch(() => {});
  }, []);

  return null;
}
