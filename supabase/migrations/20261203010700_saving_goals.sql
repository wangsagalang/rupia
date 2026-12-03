-- Target tabungan dan kontribusinya.
-- Jumlah terkumpul dihitung dari goal_contributions (tidak disimpan).

create type public.goal_status as enum ('active', 'completed', 'paused', 'cancelled');

create table public.saving_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null,
  target_amount numeric(18, 2) not null,
  target_date date,
  status public.goal_status not null default 'active',
  note text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint saving_goals_id_user_unique unique (id, user_id),
  constraint saving_goals_name_length check (char_length(btrim(name)) between 1 and 60),
  constraint saving_goals_target_positive check (target_amount > 0),
  constraint saving_goals_note_length check (note is null or char_length(note) <= 500),
  constraint saving_goals_completed_consistent
    check ((status = 'completed') = (completed_at is not null))
);

create index saving_goals_user_idx on public.saving_goals (user_id, status);

create trigger saving_goals_set_updated_at
  before update on public.saving_goals
  for each row execute function public.set_updated_at();

create table public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  goal_id uuid not null,
  -- Positif = setoran, negatif = penarikan.
  amount numeric(18, 2) not null,
  contributed_on date not null,
  note text,
  -- Tautan opsional ke transaksi (mis. transfer ke akun tabungan).
  transaction_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint goal_contributions_goal_fk
    foreign key (goal_id, user_id)
    references public.saving_goals (id, user_id)
    on delete cascade,
  constraint goal_contributions_transaction_fk
    foreign key (transaction_id, user_id)
    references public.transactions (id, user_id)
    on delete set null (transaction_id),

  constraint goal_contributions_amount_nonzero check (amount <> 0),
  constraint goal_contributions_note_length check (note is null or char_length(note) <= 500)
);

create index goal_contributions_goal_idx
  on public.goal_contributions (goal_id, contributed_on desc);
create index goal_contributions_user_idx
  on public.goal_contributions (user_id, contributed_on desc);
create index goal_contributions_transaction_idx
  on public.goal_contributions (transaction_id) where transaction_id is not null;

create trigger goal_contributions_set_updated_at
  before update on public.goal_contributions
  for each row execute function public.set_updated_at();

alter table public.saving_goals enable row level security;
alter table public.goal_contributions enable row level security;

create policy "saving_goals_select_own" on public.saving_goals
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "saving_goals_insert_own" on public.saving_goals
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "saving_goals_update_own" on public.saving_goals
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "saving_goals_delete_own" on public.saving_goals
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "goal_contributions_select_own" on public.goal_contributions
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "goal_contributions_insert_own" on public.goal_contributions
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "goal_contributions_update_own" on public.goal_contributions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "goal_contributions_delete_own" on public.goal_contributions
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.saving_goals from anon, authenticated;
revoke all on table public.goal_contributions from anon, authenticated;

grant select, insert, delete on table public.saving_goals to authenticated;
grant update (name, target_amount, target_date, status, note, completed_at)
  on table public.saving_goals to authenticated;

grant select, insert, delete on table public.goal_contributions to authenticated;
grant update (amount, contributed_on, note, transaction_id)
  on table public.goal_contributions to authenticated;