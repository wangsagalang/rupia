import { z } from "zod";
import { TRANSACTION_TYPE_VALUES } from "@/lib/validations/transactions";

/** Dimuat per seratus; batas ini jauh di atas riwayat yang masuk akal dibaca. */
const MAX_VISIBLE = 20_000;

export const transactionSearchSchema = z.object({
  query: z.string().trim().max(200),
  /** YYYY-MM, atau kosong untuk semua bulan. */
  month: z.string().regex(/^((19|20)\d{2}-(0[1-9]|1[0-2]))?$/),
  type: z.enum(["all", ...TRANSACTION_TYPE_VALUES]),
  limit: z.number().int().min(1).max(MAX_VISIBLE),
});

export type TransactionSearch = z.infer<typeof transactionSearchSchema>;

type Named = { id: string; name: string };

export function includesQuery(text: string | null | undefined, query: string) {
  return (text ?? "").toLowerCase().includes(query.toLowerCase());
}

function idsNamed(items: Named[], query: string): string[] {
  return items
    .filter((item) => includesQuery(item.name, query))
    .map((item) => item.id);
}

/**
 * Filter `or` PostgREST: catatan, nama rekening asal atau tujuan, atau nama
 * kategori mengandung `query`.
 *
 * Catatan dicocokkan dengan regex, bukan ilike, karena PostgREST selalu
 * mengartikan "*" di ilike sebagai karakter bebas. Karakter khusus regex
 * dinetralkan dulu, lalu dikutip supaya koma dan kurung tidak memecah filter.
 */
export function buildSearchFilter(
  query: string,
  accounts: Named[],
  categories: Named[],
): string {
  const pattern = query.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
  const quoted = `"${pattern.replace(/[\\"]/g, "\\$&")}"`;
  const filters = [`note.imatch.${quoted}`];

  const accountIds = idsNamed(accounts, query).join(",");
  if (accountIds) {
    filters.push(`account_id.in.(${accountIds})`);
    filters.push(`transfer_account_id.in.(${accountIds})`);
  }
  const categoryIds = idsNamed(categories, query).join(",");
  if (categoryIds) filters.push(`category_id.in.(${categoryIds})`);

  return filters.join(",");
}
