import type { PostgrestError } from "@supabase/supabase-js";

const DEFAULT_PAGE_SIZE = 1000;
const MAX_PAGES = 1000;

/**
 * PostgREST membatasi jumlah baris per request (default 1000).
 * Helper ini memaksa pagination agar agregasi tidak silently terpotong.
 */
export async function fetchAllRows<T>(
  makeQuery: (
    from: number,
    to: number,
  ) => PromiseLike<{
    data: T[] | null;
    error: PostgrestError | null;
  }>,
  pageSize = DEFAULT_PAGE_SIZE,
): Promise<{ data: T[]; error: PostgrestError | null }> {
  const rows: T[] = [];

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const from = page * pageSize;
    const { data, error } = await makeQuery(from, from + pageSize - 1);

    if (error) return { data: [], error };
    if (!data || data.length === 0) break;

    rows.push(...data);
    if (data.length < pageSize) break;
  }

  return { data: rows, error: null };
}
