-- Cron/service-role: proses recurring untuk semua user.
-- Fungsi per-user tetap memakai auth.uid(); fungsi ini hanya mengganti
-- konteks claims per user dan hanya boleh dipanggil service role.
create or replace function public.process_all_due_recurring_incomes()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  u record;
  processed integer;
  total integer := 0;
begin
  for u in select p.id from public.profiles p loop
    perform set_config(
      'request.jwt.claims',
      json_build_object('sub', u.id, 'role', 'authenticated')::text,
      true
    );

    processed := public.process_due_recurring_incomes();
    total := total + coalesce(processed, 0);
  end loop;

  perform set_config('request.jwt.claims', '', true);
  return total;
end;
$$;

revoke execute on function public.process_all_due_recurring_incomes()
  from public, anon, authenticated;
grant execute on function public.process_all_due_recurring_incomes()
  to service_role;
