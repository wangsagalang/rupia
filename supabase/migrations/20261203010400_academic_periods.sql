-- Periode akademik (opsional): semester, tahun ajaran, dst.

create table public.academic_periods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null,
  starts_on date not null,
  ends_on date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint academic_periods_id_user_unique unique (id, user_id),
  constraint academic_periods_name_length check (char_length(btrim(name)) between 1 and 60),
  constraint academic_periods_range check (ends_on >= starts_on)
);

create index academic_periods_user_idx
  on public.academic_periods (user_id, starts_on desc);

create trigger academic_periods_set_updated_at
  before update on public.academic_periods
  for each row execute function public.set_updated_at();

alter table public.academic_periods enable row level security;

create policy "academic_periods_select_own" on public.academic_periods
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "academic_periods_insert_own" on public.academic_periods
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "academic_periods_update_own" on public.academic_periods
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "academic_periods_delete_own" on public.academic_periods
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.academic_periods from anon, authenticated;
grant select, insert, delete on table public.academic_periods to authenticated;
grant update (name, starts_on, ends_on)
  on table public.academic_periods to authenticated;