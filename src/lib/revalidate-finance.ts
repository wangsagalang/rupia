import { revalidatePath } from "next/cache";

const FINANCE_ROUTES = [
  "/overview",
  "/transactions",
  "/accounts",
  "/budgets",
  "/saving-goals",
  "/analytics",
  "/calendar",
  "/reports",
  "/financial-journey",
  "/ai-companion",
] as const;

/** Invalidasi semua halaman yang membaca data keuangan setelah mutasi. */
export function revalidateFinanceRoutes(...extra: string[]) {
  for (const path of [...FINANCE_ROUTES, ...extra]) {
    revalidatePath(path);
  }
}
