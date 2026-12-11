-- Runtime integrity fixes:
-- 1) recurring income mengejar hari yang terlewat,
-- 2) skip menghitung ulang status saving goal,
-- 3) hapus transaksi recurring membersihkan kontribusi goal,
-- 4) kontribusi goal hanya untuk goal aktif,
-- 5) add_goal_contribution tidak lagi memakai kolom current_amount yang tidak ada.

-- ---------------------------------------------------------------
-- 1) Recurring income: catch-up per hari, dengan batas aman 62 hari.
-- ---------------------------------------------------------------
create or replace function public.process_due_recurring_incomes()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_tz text;
  v_today date;
  v_start date;
  v_day date;
  v_processed date;
  v_last_day date;
  v_last_dom int;
  v_due boolean;
  v_tx_id uuid;
  v_count int := 0;
  r public.recurring_incomes%rowtype;
begin
  if v_user is null then
    return 0;
  end if;

  select p.timezone into v_tz from public.profiles p where p.id = v_user;
  v_tz := coalesce(v_tz, 'Asia/Jakarta');
  v_today := (now() at time zone v_tz)::date;

  for r in
    select ri.*
    from public.recurring_incomes ri
    where ri.user_id = v_user
      and ri.is_active
      and exists (
        select 1 from public.accounts a
        where a.id = ri.account_id
          and a.user_id = ri.user_id
          and not a.is_archived
      )
    order by ri.created_at
    for update of ri
  loop
    v_start := greatest(
      coalesce(r.last_generated_on + 1, v_today),
      (r.created_at at time zone v_tz)::date
    );

    -- Jangan membanjiri data lama; batasi catch-up.
    if v_start < v_today - 62 then
      v_start := v_today - 62;
    end if;

    if v_start > v_today then
      continue;
    end if;

    v_processed := v_start - 1;
    v_day := v_start;

    while v_day <= v_today loop
      v_last_day := (
        date_trunc('month', v_day::timestamp)
        + interval '1 month'
        - interval '1 day'
      )::date;
      v_last_dom := extract(day from v_last_day)::int;

      v_due := case r.frequency
        when 'daily' then
          extract(isodow from v_day)::int = any (r.active_days)
        when 'monthly' then
          case
            when r.use_last_day_of_month then v_day = v_last_day
            else v_day = make_date(
              extract(year from v_day)::int,
              extract(month from v_day)::int,
              least(coalesce(r.day_of_month, 1), v_last_dom)
            )
          end
        else false
      end;

      if v_due then
        begin
          v_tx_id := null;

          insert into public.transactions (
            account_id, type, amount, category_id, occurred_on, note,
            recurring_income_id
          ) values (
            r.account_id, 'income', r.amount, r.category_id, v_day,
            coalesce(nullif(btrim(r.note), ''), r.title), r.id
          )
          on conflict (recurring_income_id, occurred_on)
            where recurring_income_id is not null
          do nothing
          returning id into v_tx_id;

          if v_tx_id is not null then
            if r.saving_goal_id is not null then
              insert into public.goal_contributions (
                goal_id, amount, contributed_on, note, transaction_id
              )
              select g.id, r.amount, v_day, r.title, v_tx_id
              from public.saving_goals g
              where g.id = r.saving_goal_id
                and g.user_id = v_user
                and g.status = 'active';

              update public.saving_goals g
              set
                status = 'completed',
                completed_at = coalesce(g.completed_at, now())
              where g.id = r.saving_goal_id
                and g.user_id = v_user
                and g.status = 'active'
                and (
                  select coalesce(sum(c.amount), 0)
                  from public.goal_contributions c
                  where c.goal_id = g.id and c.user_id = v_user
                ) >= g.target_amount;
            end if;

            v_count := v_count + 1;
          end if;
        exception when others then
          raise warning 'recurring_income % gagal diproses pada %: %',
            r.id, v_day, sqlerrm;
          -- Berhenti di hari ini; hari yang gagal akan dicoba lagi.
          exit;
        end;
      end if;

      v_processed := v_day;
      v_day := v_day + 1;
    end loop;

    if v_processed >= coalesce(r.last_generated_on, v_start - 1) then
      update public.recurring_incomes
      set last_generated_on = v_processed
      where id = r.id and user_id = v_user;
    end if;
  end loop;

  return v_count;
end;
$$;

-- ---------------------------------------------------------------
-- 2) Skip: hapus transaksi + kontribusi, lalu hitung ulang status goal.
-- ---------------------------------------------------------------
create or replace function public.skip_recurring_income_today(p_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_tz text;
  v_today date;
  v_goal_id uuid;
  v_found uuid;
begin
  if v_user is null then
    return false;
  end if;

  select p.timezone into v_tz from public.profiles p where p.id = v_user;
  v_tz := coalesce(v_tz, 'Asia/Jakarta');
  v_today := (now() at time zone v_tz)::date;

  select ri.id, ri.saving_goal_id
  into v_found, v_goal_id
  from public.recurring_incomes ri
  where ri.id = p_id and ri.user_id = v_user
  for update;

  if v_found is null then
    return false;
  end if;

  delete from public.goal_contributions c
  where c.user_id = v_user
    and c.transaction_id in (
      select t.id from public.transactions t
      where t.recurring_income_id = p_id
        and t.user_id = v_user
        and t.occurred_on = v_today
    );

  delete from public.transactions t
  where t.recurring_income_id = p_id
    and t.user_id = v_user
    and t.occurred_on = v_today;

  if v_goal_id is not null then
    update public.saving_goals g
    set
      status = case
        when (
          select coalesce(sum(c.amount), 0)
          from public.goal_contributions c
          where c.goal_id = g.id and c.user_id = v_user
        ) >= g.target_amount then 'completed'::public.goal_status
        else 'active'::public.goal_status
      end,
      completed_at = case
        when (
          select coalesce(sum(c.amount), 0)
          from public.goal_contributions c
          where c.goal_id = g.id and c.user_id = v_user
        ) >= g.target_amount then coalesce(g.completed_at, now())
        else null
      end
    where g.id = v_goal_id
      and g.user_id = v_user
      and g.status in ('active', 'completed');
  end if;

  update public.recurring_incomes
  set last_generated_on = v_today
  where id = p_id and user_id = v_user;

  return true;
end;
$$;

-- ---------------------------------------------------------------
-- 3) Hapus transaksi recurring → hapus kontribusi goal yang ditautkan.
-- ---------------------------------------------------------------
create or replace function public.cleanup_recurring_goal_contribution()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.recurring_income_id is not null then
    delete from public.goal_contributions c
    where c.transaction_id = old.id
      and c.user_id = old.user_id;
  end if;
  return old;
end;
$$;

drop trigger if exists transactions_cleanup_recurring_contribution
  on public.transactions;
create trigger transactions_cleanup_recurring_contribution
before delete on public.transactions
for each row execute function public.cleanup_recurring_goal_contribution();

-- ---------------------------------------------------------------
-- 4) Kontribusi goal hanya untuk goal aktif (termasuk direct REST).
-- ---------------------------------------------------------------
create or replace function public.validate_goal_contribution()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.saving_goals g
    where g.id = new.goal_id
      and g.user_id = new.user_id
      and g.status = 'active'
  ) then
    raise exception 'Kontribusi hanya untuk target tabungan yang aktif.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists goal_contributions_validate_active
  on public.goal_contributions;
create trigger goal_contributions_validate_active
before insert or update of goal_id, user_id
on public.goal_contributions
for each row execute function public.validate_goal_contribution();

revoke execute on function public.validate_goal_contribution()
  from public, anon, authenticated;
revoke execute on function public.cleanup_recurring_goal_contribution()
  from public, anon, authenticated;

-- ---------------------------------------------------------------
-- 5) add_goal_contribution: hitung sum kontribusi, bukan current_amount.
-- ---------------------------------------------------------------
create or replace function public.add_goal_contribution(
  p_goal_id uuid,
  p_amount numeric(18, 2),
  p_note text default null,
  p_contributed_on date default current_date
)
returns table (
  goal_id uuid,
  current_amount numeric(18, 2),
  target_amount numeric(18, 2),
  status text
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_goal record;
  v_next_amount numeric(18, 2);
  v_next_status public.goal_status;
  v_completed_at timestamptz;
begin
  if v_uid is null then
    raise exception 'Tidak terautentikasi.';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal kontribusi harus lebih dari 0.';
  end if;

  select *
  into v_goal
  from public.saving_goals
  where id = p_goal_id and user_id = v_uid
  for update;

  if not found then
    raise exception 'Target tabungan tidak ditemukan.';
  end if;

  if v_goal.status <> 'active' then
    raise exception 'Kontribusi hanya bisa ditambahkan pada target tabungan aktif.';
  end if;

  insert into public.goal_contributions (
    goal_id, user_id, amount, note, contributed_on
  ) values (
    p_goal_id,
    v_uid,
    p_amount,
    nullif(trim(coalesce(p_note, '')), ''),
    p_contributed_on
  );

  select coalesce(sum(c.amount), 0)::numeric(18, 2)
  into v_next_amount
  from public.goal_contributions c
  where c.goal_id = p_goal_id and c.user_id = v_uid;

  if v_next_amount >= v_goal.target_amount then
    v_next_status := 'completed'::public.goal_status;
    v_completed_at := coalesce(v_goal.completed_at, now());
  else
    v_next_status := 'active'::public.goal_status;
    v_completed_at := null;
  end if;

  update public.saving_goals
  set
    status = v_next_status,
    completed_at = v_completed_at,
    updated_at = now()
  where id = p_goal_id and user_id = v_uid;

  return query
  select
    p_goal_id,
    v_next_amount,
    v_goal.target_amount::numeric(18, 2),
    v_next_status::text;
end;
$$;

revoke execute on function public.add_goal_contribution(uuid, numeric, text, date)
  from public, anon;
grant execute on function public.add_goal_contribution(uuid, numeric, text, date)
  to authenticated;

revoke execute on function public.process_due_recurring_incomes()
  from public, anon;
grant execute on function public.process_due_recurring_incomes()
  to authenticated;

revoke execute on function public.skip_recurring_income_today(uuid)
  from public, anon;
grant execute on function public.skip_recurring_income_today(uuid)
  to authenticated;

-- ---------------------------------------------------------------
-- 6) Idempotency WhatsApp: satu pesan Meta hanya boleh membuat
--    satu transaksi, meski webhook retry setelah error.
-- ---------------------------------------------------------------
alter table public.transactions add column wa_message_id text;

create unique index transactions_user_wa_message_unique
  on public.transactions (user_id, wa_message_id)
  where wa_message_id is not null;

-- ---------------------------------------------------------------
-- 7) Kunci mata uang ke IDR. Konversi belum didukung; mencampur
--    saldo IDR/USD/EUR 1:1 lebih berbahaya daripada memaksa IDR.
-- ---------------------------------------------------------------
update public.profiles set currency = 'IDR' where currency <> 'IDR';
update public.accounts set currency = 'IDR' where currency <> 'IDR';

alter table public.profiles
  add constraint profiles_currency_idr check (currency = 'IDR');

alter table public.accounts
  add constraint accounts_currency_idr check (currency = 'IDR');
