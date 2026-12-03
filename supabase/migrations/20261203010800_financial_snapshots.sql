-- Snapshot keuangan bulanan. Data turunan: klien hanya boleh MEMBACA.
-- Penulisan akan lewat fungsi/server terpercaya pada tahap berikutnya.

create table public.financial_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  -- Selalu tanggal 1 pada bulan yang dirangkum.
  snapshot_month date not null,
  total_balance numeric(18, 2) not null,
  total_income numeric(18, 2) not null default 0,
  total_expense numeric(18, 2) not null default 0,
  total_savings numeric(18, 2) not null default 0,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint financial_snapshots_user_month_unique unique (user_id, snapshot_month),
  constraint financial_snapshots_month_start
    check (extract(day from snapshot_month) = 1)
);

create trigger financial_snapshots_set_updated_at
  before update on public.financial_snapshots
  for each row execute function public.set_updated_at();

alter table public.financial_snapshots enable row level security;

create policy "financial_snapshots_select_own" on public.financial_snapshots
  for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.financial_snapshots from anon, authenticated;
grant select on table public.financial_snapshots to authenticated;