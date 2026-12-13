-- Fix: first run must start from the schedule creation date, not today.
-- Otherwise a daily schedule created before the first app open loses its first days.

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
      coalesce(r.last_generated_on + 1, (r.created_at at time zone v_tz)::date),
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
