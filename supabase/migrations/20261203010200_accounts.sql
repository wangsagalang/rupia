-- Akun keuangan (dompet, rekening, e-wallet, dst.).
-- Saldo TIDAK disimpan: dihitung dari initial_balance + transaksi.

create type public.account_type as enum (
  'cash',
  'bank',
  'e_wallet',
  'savings',
  'investment',
  'credit_card',
  'other'
);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null,
  type public.account_type not null default 'cash',
  currency text not null default 'IDR',
  initial_balance numeric(18, 2) not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Dibutuhkan agar tabel lain bisa memakai foreign key komposit (id, user_id).
  constraint accounts_id_user_unique unique (id, user_id),
  constraint accounts_name_length check (char_length(btrim(name)) between 1 and 60),
  constraint accounts_currency_format check (currency ~ '^[A-Z]{3}$')
);

-- Nama akun aktif unik per pengguna (tanpa membedakan huruf besar/kecil).
create unique index accounts_user_name_unique
  on public.accounts (user_id, lower(name))
  where not is_archived;

create index accounts_user_idx on public.accounts (user_id);

create trigger accounts_set_updated_at
  before update on public.accounts
  for each row execute function public.set_updated_at();

alter table public.accounts enable row level security;

create policy "accounts_select_own" on public.accounts
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "accounts_insert_own" on public.accounts
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "accounts_update_own" on public.accounts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "accounts_delete_own" on public.accounts
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.accounts from anon, authenticated;
grant select, insert, delete on table public.accounts to authenticated;
grant update (name, type, currency, initial_balance, is_archived)
  on table public.accounts to authenticated;