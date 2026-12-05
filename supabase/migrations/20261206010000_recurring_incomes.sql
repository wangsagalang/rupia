create table public.recurring_incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  account_id uuid not null,
  category_id uuid references public.categories (id),
  saving_goal_id uuid,
  title text not null,
  amount numeric(18, 2) not null,
  note text,
  frequency text not null,
  active_days int[] not null default '{1,2,3,4,5}',
  day_of_month int,
  use_last_day_of_month boolean not null default false,
  is_active boolean not null default true,
  last_generated_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint recurring_incomes_id_user_unique unique (id, user_id),
  constraint recurring_incomes_account_fk
    foreign key (account_id, user_id)
    references public.accounts (id, user_id),
  constraint recurring_incomes_goal_fk
    foreign key (saving_goal_id, user_id)
    references public.saving_goals (id, user_id)
    on delete set null (saving_goal_id),

  constraint recurring_incomes_title_length
    check (char_length(btrim(title)) between 1 and 60),
  constraint recurring_incomes_amount_positive check (amount > 0),
  constraint recurring_incomes_note_length
    check (note is null or char_length(note) <= 200),
  constraint recurring_incomes_frequency check (frequency in ('daily', 'monthly')),
  constraint recurring_incomes_days_valid
    check (active_days <@ array[1, 2, 3, 4, 5, 6, 7]),
  constraint recurring_incomes_daily_has_days
    check (frequency <> 'daily' or cardinality(active_days) >= 1),
  constraint recurring_incomes_dom_range
    check (day_of_month is null or day_of_month between 1 and 31),
  constraint recurring_incomes_monthly_has_day
    check (frequency <> 'monthly' or use_last_day_of_month or day_of_month is not null)
);

create index recurring_incomes_user_idx
  on public.recurring_incomes (user_id, is_active);

create trigger recurring_incomes_set_updated_at
  before update on public.recurring_incomes
  for each row execute function public.set_updated_at();

create or replace function public.validate_recurring_income_category()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.category_id is not null
     and not public.category_usable(new.category_id, new.user_id, 'income') then
    raise exception 'Kategori harus kategori pemasukan milik Anda atau kategori sistem'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger recurring_incomes_validate_category
  before insert or update of category_id, user_id
  on public.recurring_incomes
  for each row execute function public.validate_recurring_income_category();

alter table public.recurring_incomes enable row level security;

create policy "recurring_incomes_select_own" on public.recurring_incomes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "recurring_incomes_insert_own" on public.recurring_incomes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "recurring_incomes_update_own" on public.recurring_incomes
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "recurring_incomes_delete_own" on public.recurring_incomes
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on table public.recurring_incomes from anon, authenticated;
grant select, insert, delete on table public.recurring_incomes to authenticated;
grant update (
  account_id, category_id, saving_goal_id, title, amount, note, frequency,
  active_days, day_of_month, use_last_day_of_month, is_active, last_generated_on
) on table public.recurring_incomes to authenticated;

alter table public.transactions add column recurring_income_id uuid;

alter table public.transactions
  add constraint transactions_recurring_income_fk
  foreign key (recurring_income_id, user_id)
  references public.recurring_incomes (id, user_id)
  on delete set null (recurring_income_id);

create unique index transactions_recurring_day_unique
  on public.transactions (recurring_income_id, occurred_on)
  where recurring_income_id is not null;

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
  v_isodow int;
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
  v_today := (now() at time zone coalesce(v_tz, 'Asia/Jakarta'))::date;
  v_isodow := extract(isodow from v_today)::int;
  v_last_day := (date_trunc('month', v_today::timestamp)
    + interval '1 month' - interval '1 day')::date;
  v_last_dom := extract(day from v_last_day)::int;

  for r in
    select ri.*
    from public.recurring_incomes ri
    where ri.user_id = v_user
      and ri.is_active
      and (ri.last_generated_on is null or ri.last_generated_on < v_today)
      and exists (
        select 1 from public.accounts a
        where a.id = ri.account_id and a.user_id = ri.user_id and not a.is_archived
      )
    order by ri.created_at
    for update of ri
  loop
    v_due := case r.frequency
      when 'daily' then v_isodow = any (r.active_days)
      when 'monthly' then
        case when r.use_last_day_of_month then v_today = v_last_day
        else v_today = make_date(
          extract(year from v_today)::int,
          extract(month from v_today)::int,
          least(coalesce(r.day_of_month, 1), v_last_dom)
        ) end
      else false
    end;

    if not v_due then
      continue;
    end if;

    begin
      v_tx_id := null;

      update public.recurring_incomes
        set last_generated_on = v_today
        where id = r.id;

      insert into public.transactions (
        account_id, type, amount, category_id, occurred_on, note, recurring_income_id
      ) values (
        r.account_id, 'income', r.amount, r.category_id, v_today,
        coalesce(nullif(btrim(r.note), ''), r.title), r.id
      )
      on conflict (recurring_income_id, occurred_on)
        where recurring_income_id is not null
      do nothing
      returning id into v_tx_id;

      if v_tx_id is not null then
        if r.saving_goal_id is not null then
          insert into public.goal_contributions
            (goal_id, amount, contributed_on, note, transaction_id)
          select g.id, r.amount, v_today, r.title, v_tx_id
          from public.saving_goals g
          where g.id = r.saving_goal_id and g.user_id = v_user and g.status = 'active';

          update public.saving_goals g
            set status = 'completed', completed_at = now()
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
      raise warning 'recurring_income % gagal diproses: %', r.id, sqlerrm;
    end;
  end loop;

  return v_count;
end;
$$;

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
  v_found uuid;
begin
  if v_user is null then
    return false;
  end if;

  select p.timezone into v_tz from public.profiles p where p.id = v_user;
  v_today := (now() at time zone coalesce(v_tz, 'Asia/Jakarta'))::date;

  select ri.id into v_found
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
      where t.recurring_income_id = p_id and t.user_id = v_user
        and t.occurred_on = v_today
    );

  delete from public.transactions t
  where t.recurring_income_id = p_id and t.user_id = v_user
    and t.occurred_on = v_today;

  update public.recurring_incomes
    set last_generated_on = v_today
    where id = p_id;

  return true;
end;
$$;

revoke all on function public.process_due_recurring_incomes() from public, anon;
revoke all on function public.skip_recurring_income_today(uuid) from public, anon;
grant execute on function public.process_due_recurring_incomes() to authenticated;
grant execute on function public.skip_recurring_income_today(uuid) to authenticated;
