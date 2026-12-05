-- K3: Tolak transfer antar-rekening dengan mata uang berbeda
create or replace function public.enforce_same_currency_transfer()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  src_currency text;
  dst_currency text;
begin
  if new.type = 'transfer' and new.transfer_account_id is not null then
    select a.currency into src_currency
    from public.accounts a
    where a.id = new.account_id and a.user_id = new.user_id;

    select a.currency into dst_currency
    from public.accounts a
    where a.id = new.transfer_account_id and a.user_id = new.user_id;

    if src_currency is null or dst_currency is null then
      raise exception 'Rekening sumber atau tujuan tidak ditemukan.';
    end if;

    if upper(src_currency) <> upper(dst_currency) then
      raise exception 'Transfer lintas mata uang (% ke %) belum didukung.', src_currency, dst_currency;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_same_currency_transfer on public.transactions;
create trigger trg_enforce_same_currency_transfer
before insert or update on public.transactions
for each row
execute function public.enforce_same_currency_transfer();

-- K8: Kontribusi tabungan atomik & hanya untuk status 'active'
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
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_goal record;
  v_next_amount numeric(18, 2);
  v_next_status text;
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
    goal_id,
    user_id,
    amount,
    note,
    contributed_on
  )
  values (
    p_goal_id,
    v_uid,
    p_amount,
    nullif(trim(coalesce(p_note, '')), ''),
    p_contributed_on
  );

  v_next_amount := (coalesce(v_goal.current_amount, 0) + p_amount)::numeric(18, 2);

  if v_next_amount >= v_goal.target_amount then
    v_next_status := 'completed';
    v_completed_at := coalesce(v_goal.completed_at, now());
  else
    v_next_status := 'active';
    v_completed_at := null;
  end if;

  update public.saving_goals
  set
    current_amount = v_next_amount,
    status = v_next_status,
    completed_at = v_completed_at,
    updated_at = now()
  where id = p_goal_id and user_id = v_uid;

  return query
  select
    p_goal_id,
    v_next_amount,
    v_goal.target_amount::numeric(18, 2),
    v_next_status;
end;
$$;

grant execute on function public.add_goal_contribution(uuid, numeric, text, date) to authenticated;
