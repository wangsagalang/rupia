-- Jaga status saving goal tetap konsisten untuk SEMUA jalur tulis:
-- server action, recurring RPC, skip, cleanup transaksi, dan direct REST.
create or replace function public.refresh_goal_status_from_contributions()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_goal_id uuid;
  v_user_id uuid;
  v_total numeric(18, 2);
  v_target numeric(18, 2);
  v_status public.goal_status;
begin
  if tg_op = 'DELETE' then
    v_goal_id := old.goal_id;
    v_user_id := old.user_id;
  else
    v_goal_id := new.goal_id;
    v_user_id := new.user_id;
  end if;

  select g.target_amount, g.status
  into v_target, v_status
  from public.saving_goals g
  where g.id = v_goal_id and g.user_id = v_user_id;

  if v_status not in ('active', 'completed') then
    return coalesce(new, old);
  end if;

  select coalesce(sum(c.amount), 0)::numeric(18, 2)
  into v_total
  from public.goal_contributions c
  where c.goal_id = v_goal_id and c.user_id = v_user_id;

  update public.saving_goals g
  set
    status = case
      when v_total >= v_target then 'completed'::public.goal_status
      else 'active'::public.goal_status
    end,
    completed_at = case
      when v_total >= v_target then coalesce(g.completed_at, now())
      else null
    end
  where g.id = v_goal_id and g.user_id = v_user_id;

  return coalesce(new, old);
end;
$$;

drop trigger if exists goal_contributions_refresh_status
  on public.goal_contributions;
create trigger goal_contributions_refresh_status
after insert or update or delete on public.goal_contributions
for each row execute function public.refresh_goal_status_from_contributions();

revoke execute on function public.refresh_goal_status_from_contributions()
  from public, anon, authenticated;
