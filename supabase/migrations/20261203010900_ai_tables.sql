-- Tabel AI (disiapkan saja; belum ada fitur AI di Phase 1).
-- Hak akses sengaja minimal; pembuatan data baru ditambahkan lewat migrasi
-- saat fiturnya dibangun.

create type public.ai_message_role as enum ('user', 'assistant', 'system');
create type public.ai_insight_status as enum ('unread', 'read', 'dismissed');

create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  title text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint ai_conversations_id_user_unique unique (id, user_id),
  constraint ai_conversations_title_length check (title is null or char_length(title) <= 120)
);

create index ai_conversations_user_idx
  on public.ai_conversations (user_id, updated_at desc);

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  conversation_id uuid not null,
  role public.ai_message_role not null,
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),

  constraint ai_messages_conversation_fk
    foreign key (conversation_id, user_id)
    references public.ai_conversations (id, user_id)
    on delete cascade,
  constraint ai_messages_content_length check (char_length(content) between 1 and 32000)
);

create index ai_messages_conversation_idx
  on public.ai_messages (conversation_id, created_at);
create index ai_messages_user_idx on public.ai_messages (user_id);

create table public.ai_insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  status public.ai_insight_status not null default 'unread',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint ai_insights_kind_length check (char_length(kind) between 1 and 60),
  constraint ai_insights_title_length check (char_length(title) between 1 and 200),
  constraint ai_insights_body_length check (char_length(body) between 1 and 4000)
);

create index ai_insights_user_idx
  on public.ai_insights (user_id, status, created_at desc);

create trigger ai_conversations_set_updated_at
  before update on public.ai_conversations
  for each row execute function public.set_updated_at();

create trigger ai_insights_set_updated_at
  before update on public.ai_insights
  for each row execute function public.set_updated_at();

alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_insights enable row level security;

create policy "ai_conversations_select_own" on public.ai_conversations
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "ai_conversations_delete_own" on public.ai_conversations
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "ai_messages_select_own" on public.ai_messages
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "ai_messages_delete_own" on public.ai_messages
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "ai_insights_select_own" on public.ai_insights
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "ai_insights_update_own" on public.ai_insights
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on table public.ai_conversations from anon, authenticated;
revoke all on table public.ai_messages from anon, authenticated;
revoke all on table public.ai_insights from anon, authenticated;

grant select, delete on table public.ai_conversations to authenticated;
grant select, delete on table public.ai_messages to authenticated;
grant select on table public.ai_insights to authenticated;
-- Pengguna hanya boleh mengubah status (dibaca/diabaikan).
grant update (status) on table public.ai_insights to authenticated;