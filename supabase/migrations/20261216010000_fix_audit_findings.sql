-- Perbaikan temuan audit: idempotensi transaksi, total agregat, rate limit AI
-- yang aman untuk request paralel, dan nominal Rupiah bulat.

-- 1) Idempotensi simpan transaksi (retry setelah respons hilang).
alter table public.transactions add column client_request_id uuid;

create unique index transactions_user_request_unique
  on public.transactions (user_id, client_request_id)
  where client_request_id is not null;

-- 2) Total seluruh riwayat transaksi untuk halaman Transaksi.
create or replace function public.get_transaction_totals()
returns table (total_income numeric, total_expense numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce(sum(amount) filter (where type = 'income'), 0),
    coalesce(sum(amount) filter (where type = 'expense'), 0)
  from public.transactions
  where user_id = (select auth.uid());
$$;

revoke execute on function public.get_transaction_totals()
  from public, anon;
grant execute on function public.get_transaction_totals()
  to authenticated;

-- 3) Rate limit AI: kunci per pengguna agar request paralel tidak lolos
--    bersamaan sebelum baris pertama commit.
create or replace function public.enforce_ai_message_rate_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  recent_count integer;
  daily_count integer;
begin
  if new.role <> 'user' then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  select count(*) into recent_count
  from public.ai_messages m
  where m.user_id = new.user_id
    and m.role = 'user'
    and m.created_at > now() - interval '1 minute';

  if recent_count >= 5 then
    raise exception 'Terlalu banyak pesan dalam waktu singkat'
      using errcode = '54000';
  end if;

  select count(*) into daily_count
  from public.ai_messages m
  where m.user_id = new.user_id
    and m.role = 'user'
    and m.created_at > now() - interval '1 day';

  if daily_count >= 100 then
    raise exception 'Batas pesan harian tercapai'
      using errcode = '54000';
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_ai_message_rate_limit()
  from public, anon, authenticated;

-- 4) RUPIA hanya IDR tanpa sen: tolak nominal desimal untuk tulisan baru.
--    NOT VALID menjaga migrasi tetap aman bila ada data lama berdesimal.
alter table public.transactions
  add constraint transactions_amount_whole_rupiah
  check (amount = trunc(amount)) not valid;

alter table public.accounts
  add constraint accounts_initial_balance_whole_rupiah
  check (initial_balance = trunc(initial_balance)) not valid;

alter table public.budgets
  add constraint budgets_amount_whole_rupiah
  check (amount = trunc(amount)) not valid;

alter table public.saving_goals
  add constraint saving_goals_target_whole_rupiah
  check (target_amount = trunc(target_amount)) not valid;

alter table public.goal_contributions
  add constraint goal_contributions_amount_whole_rupiah
  check (amount = trunc(amount)) not valid;

alter table public.recurring_incomes
  add constraint recurring_incomes_amount_whole_rupiah
  check (amount = trunc(amount)) not valid;
