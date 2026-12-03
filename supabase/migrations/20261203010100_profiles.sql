-- Profil pengguna (satu baris per akun auth).

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  life_stage public.life_stage not null default 'other',
  currency text not null default 'IDR',
  timezone text not null default 'Asia/Jakarta',
  -- null = onboarding belum selesai
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint profiles_display_name_length check (
    display_name is null
    or char_length(btrim(display_name)) between 1 and 60
  ),
  constraint profiles_currency_format check (currency ~ '^[A-Z]{3}$'),
  constraint profiles_timezone_valid check (public.is_valid_timezone(timezone))
);

comment on table public.profiles is
  'Profil dan preferensi pengguna. Satu baris per akun auth.';
comment on column public.profiles.onboarded_at is
  'Waktu onboarding selesai; null berarti belum onboarding.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Membuat profil otomatis saat akun baru terdaftar.
-- Sengaja TIDAK membaca raw_user_meta_data (dapat dikendalikan klien).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profil untuk akun yang sudah ada sebelum migrasi ini.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

-- Row Level Security
alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Tanpa policy insert/delete: baris dibuat oleh trigger dan dihapus lewat
-- cascade dari auth.users.

-- Hak akses eksplisit (tidak bergantung pada default proyek).
revoke all on table public.profiles from anon, authenticated;

grant select on table public.profiles to authenticated;
grant update (display_name, life_stage, currency, timezone, onboarded_at)
  on table public.profiles to authenticated;