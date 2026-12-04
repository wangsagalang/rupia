grant insert on table public.ai_conversations to authenticated;
grant insert on table public.ai_messages to authenticated;

create policy "ai_conversations_insert_own" on public.ai_conversations
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "ai_messages_insert_own" on public.ai_messages
  for insert to authenticated
  with check ((select auth.uid()) = user_id);