create or replace view public.account_balances
with (security_invoker = true) as
select
  a.id as account_id,
  a.user_id,
  a.name,
  a.type,
  a.currency,
  a.initial_balance,
  a.is_archived,
  a.created_at,
  a.initial_balance
    + coalesce((
      select sum(
        case
          when t.type = 'income' and t.account_id = a.id then t.amount
          when t.type = 'expense' and t.account_id = a.id then -t.amount
          when t.type = 'transfer' and t.account_id = a.id then -t.amount
          when t.type = 'transfer' and t.transfer_account_id = a.id then t.amount
          else 0
        end
      )
      from public.transactions t
      where t.user_id = a.user_id
        and (t.account_id = a.id or t.transfer_account_id = a.id)
    ), 0) as current_balance
from public.accounts a;