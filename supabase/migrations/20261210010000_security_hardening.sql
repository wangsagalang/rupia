alter table public.ai_messages
  add constraint ai_messages_user_content_length
  check (role <> 'user' or char_length(content) <= 500);

create index ai_messages_user_rate_idx
  on public.ai_messages (user_id, created_at desc)
  where role = 'user';

create index ai_conversations_user_created_idx
  on public.ai_conversations (user_id, created_at desc);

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

create trigger ai_messages_rate_limit
  before insert on public.ai_messages
  for each row execute function public.enforce_ai_message_rate_limit();

create or replace function public.enforce_ai_conversation_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  recent_count integer;
begin
  select count(*) into recent_count
  from public.ai_conversations c
  where c.user_id = new.user_id
    and c.created_at > now() - interval '1 hour';

  if recent_count >= 20 then
    raise exception 'Terlalu banyak percakapan baru'
      using errcode = '54000';
  end if;

  return new;
end;
$$;

create trigger ai_conversations_rate_limit
  before insert on public.ai_conversations
  for each row execute function public.enforce_ai_conversation_limit();

revoke execute on function public.enforce_ai_message_rate_limit()
  from public, anon, authenticated;
revoke execute on function public.enforce_ai_conversation_limit()
  from public, anon, authenticated;
revoke execute on function public.handle_new_user()
  from public, anon, authenticated;
revoke execute on function public.validate_transaction_category()
  from public, anon, authenticated;
revoke execute on function public.validate_budget_category()
  from public, anon, authenticated;