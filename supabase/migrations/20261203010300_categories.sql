-- Kategori: user_id NULL = kategori sistem (terbaca semua, tidak bisa diubah
-- pengguna biasa); user_id terisi = kategori milik pengguna.

create type public.category_kind as enum ('income', 'expense');

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null,
  kind public.category_kind not null,
  icon text,
  color text,
  is_archived boolean not null default false,
  is_system boolean generated always as (user_id is null) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint categories_name_length check (char_length(btrim(name)) between 1 and 60),
  constraint categories_icon_length check (icon is null or char_length(icon) <= 40),
  constraint categories_color_format check (color is null or color ~ '^#[0-9a-fA-F]{6}$')
);

create unique index categories_system_name_unique
  on public.categories (kind, lower(name))
  where user_id is null;

create unique index categories_user_name_unique
  on public.categories (user_id, kind, lower(name))
  where user_id is not null and not is_archived;

create index categories_user_idx on public.categories (user_id);

create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

-- Pemeriksa untuk trigger di tabel lain: kategori harus sistem atau milik
-- pengguna yang sama, dan jenisnya sesuai. Hanya untuk dipakai trigger.
create or replace function public.category_usable(
  p_category_id uuid,
  p_user_id uuid,
  p_kind public.category_kind
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.categories c
    where c.id = p_category_id
      and c.kind = p_kind
      and (c.user_id is null or c.user_id = p_user_id)
  );
$$;

revoke all on function public.category_usable(uuid, uuid, public.category_kind)
  from public, anon, authenticated;

-- Kategori sistem awal (netral terhadap life stage).
insert into public.categories (user_id, name, kind, icon) values
  (null, 'Makanan & Minuman', 'expense', 'utensils'),
  (null, 'Transportasi',      'expense', 'bus'),
  (null, 'Belanja',           'expense', 'shopping-bag'),
  (null, 'Tagihan & Utilitas','expense', 'receipt'),
  (null, 'Pendidikan',        'expense', 'graduation-cap'),
  (null, 'Kesehatan',         'expense', 'heart-pulse'),
  (null, 'Hiburan',           'expense', 'clapperboard'),
  (null, 'Tempat Tinggal',    'expense', 'house'),
  (null, 'Keluarga & Sosial', 'expense', 'users'),
  (null, 'Lainnya',           'expense', 'ellipsis'),
  (null, 'Uang Saku',             'income', 'wallet'),
  (null, 'Gaji',                  'income', 'briefcase'),
  (null, 'Penghasilan Sampingan', 'income', 'laptop'),
  (null, 'Hadiah',                'income', 'gift'),
  (null, 'Investasi',             'income', 'trending-up'),
  (null, 'Lainnya',               'income', 'ellipsis');

alter table public.categories enable row level security;

-- Semua pengguna login boleh MEMBACA kategori sistem dan miliknya sendiri.
create policy "categories_select_system_or_own" on public.categories
  for select to authenticated
  using (user_id is null or (select auth.uid()) = user_id);

-- Tulis/ubah/hapus hanya untuk baris milik sendiri. Kategori sistem
-- (user_id NULL) tidak pernah cocok, sehingga terlindungi.
create policy "categories_insert_own" on public.categories
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "categories_update_own" on public.categories
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "categories_delete_own" on public.categories
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.categories from anon, authenticated;
grant select, insert, delete on table public.categories to authenticated;
-- "kind" sengaja tidak bisa diubah setelah dibuat.
grant update (name, icon, color, is_archived)
  on table public.categories to authenticated;