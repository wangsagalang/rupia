-- Anggaran per kategori pengeluaran (category_id NULL = anggaran keseluruhan).

create type public.budget_period as enum ('weekly', 'monthly', 'yearly');

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  category_id uuid references public.categories (id),
  amount numeric(18, 2) not null,
  period public.budget_period not null default 'monthly',
  starts_on date not null,
  ends_on date,
  academic_period_id uuid,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Hapus periode akademik hanya mengosongkan referensinya (butuh PostgreSQL 15+).
  constraint budgets_academic_period_fk
    foreign key (academic_period_id, user_id)
    references public.academic_periods (id, user_id)
    on delete set null (academic_period_id),

  constraint budgets_amount_positive check (amount > 0),
  constraint budgets_range check (ends_on is null or ends_on >= starts_on)
);

-- Satu anggaran aktif per kategori per jenis periode.
create unique index budgets_active_unique
  on public.budgets (
    user_id,
    coalesce(category_id, '00000000-0000-0000-0000-000000000000'::uuid),
    period
  )
  where is_active;

create index budgets_user_idx on public.budgets (user_id, is_active);
create index budgets_category_idx
  on public.budgets (category_id) where category_id is not null;
create index budgets_academic_period_idx
  on public.budgets (academic_period_id) where academic_period_id is not null;

create trigger budgets_set_updated_at
  before update on public.budgets
  for each row execute function public.set_updated_at();

create or replace function public.validate_budget_category()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.category_id is not null
     and not public.category_usable(new.category_id, new.user_id, 'expense') then
    raise exception 'Kategori anggaran harus kategori pengeluaran milik Anda atau kategori sistem'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger budgets_validate_category
  before insert or update of category_id, user_id
  on public.budgets
  for each row execute function public.validate_budget_category();

alter table public.budgets enable row level security;

create policy "budgets_select_own" on public.budgets
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "budgets_insert_own" on public.budgets
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "budgets_update_own" on public.budgets
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "budgets_delete_own" on public.budgets
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.budgets from anon, authenticated;
grant select, insert, delete on table public.budgets to authenticated;
grant update (
  category_id, amount, period, starts_on, ends_on,
  academic_period_id, is_active
) on table public.budgets to authenticated;