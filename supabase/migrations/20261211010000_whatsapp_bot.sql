-- WhatsApp bot: tautkan nomor WhatsApp ke satu akun Rupia.
-- Semua akses tulis dari webhook memakai service role; pengguna hanya bisa
-- melihat dan memutus tautan miliknya sendiri.

create table public.whatsapp_links (
  user_id uuid primary key references auth.users (id) on delete cascade,
  phone_e164 text not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),

  constraint whatsapp_links_phone_unique unique (phone_e164),
  constraint whatsapp_links_phone_format
    check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$')
);

comment on table public.whatsapp_links is
  'Nomor WhatsApp terverifikasi yang terhubung ke satu akun Rupia.';

create table public.whatsapp_link_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now(),

  constraint whatsapp_link_codes_hash_length check (char_length(code_hash) = 64)
);

create index whatsapp_link_codes_user_idx
  on public.whatsapp_link_codes (user_id, created_at desc);

comment on table public.whatsapp_link_codes is
  'Kode sekali pakai untuk menautkan nomor WhatsApp. Disimpan sebagai SHA-256.';

create table public.whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  wa_message_id text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  phone_e164 text not null,
  direction text not null check (direction in ('in', 'out')),
  body text,
  created_at timestamptz not null default now()
);

create index whatsapp_messages_phone_created_idx
  on public.whatsapp_messages (phone_e164, created_at desc);

comment on table public.whatsapp_messages is
  'Log pesan masuk/keluar untuk idempotensi webhook WhatsApp.';

-- Tautan: pengguna hanya boleh melihat dan memutus tautannya sendiri.
alter table public.whatsapp_links enable row level security;

create policy "whatsapp_links_select_own" on public.whatsapp_links
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "whatsapp_links_delete_own" on public.whatsapp_links
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.whatsapp_links from anon, authenticated;
grant select, delete on table public.whatsapp_links to authenticated;

-- Kode tautan: dibuat lewat server action dengan sesi pengguna.
alter table public.whatsapp_link_codes enable row level security;

create policy "whatsapp_link_codes_select_own"
  on public.whatsapp_link_codes
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "whatsapp_link_codes_insert_own"
  on public.whatsapp_link_codes
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "whatsapp_link_codes_delete_own"
  on public.whatsapp_link_codes
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.whatsapp_link_codes from anon, authenticated;
grant select, insert, delete on table public.whatsapp_link_codes to authenticated;

-- Log pesan hanya untuk service role, tidak diekspos ke klien.
alter table public.whatsapp_messages enable row level security;
revoke all on table public.whatsapp_messages from anon, authenticated;
