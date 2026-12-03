-- Tipe dan fungsi pembantu bersama untuk seluruh skema RUPIA.

-- Konteks personalisasi, bukan pembatas fitur.
create type public.life_stage as enum (
  'high_school',
  'university',
  'working',
  'other'
);

-- Mengisi updated_at otomatis pada setiap UPDATE.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Memastikan zona waktu adalah nama IANA yang dikenal PostgreSQL.
create or replace function public.is_valid_timezone(tz text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from pg_catalog.pg_timezone_names where name = tz
  );
$$;