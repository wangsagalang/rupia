-- Transaksi. Nominal selalu positif; arah ditentukan oleh "type".
-- Akun/kategori yang masih dipakai tidak bisa dihapus (foreign key no action);
-- gunakan is_archived.

create type public.transaction_type as enum ('income', 'expense', 'transfer');

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  account_id uuid not null,
  type public.transaction_type not null,
  amount numeric(18, 2) not null,
  category_id uuid references public.categories (id),
  -- Akun tujuan, hanya untuk transfer.
  transfer_account_id uuid,
  occurred_on date not null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint transactions_id_user_unique unique (id, user_id),

  -- Akun harus milik pengguna yang sama.
  constraint transactions_account_fk
    foreign key (account_id, user_id)
    references public.accounts (id, user_id),
  constraint transactions_transfer_account_fk
    foreign key (transfer_account_id, user_id)
    references public.accounts (id, user_id),

  constraint transactions_amount_positive check (amount > 0),
  constraint transactions_note_length check (note is null or char_length(note) <= 500),
  constraint transactions_shape check (
    (
      type = 'transfer'
      and category_id is null
      and transfer_account_id is not null
      and transfer_account_id <> account_id
    )
    or (
      type in ('income', 'expense')
      and transfer_account_id is null
    )
  )
);

create index transactions_user_date_idx
  on public.transactions (user_id, occurred_on desc, created_at desc);
create index transactions_user_type_date_idx
  on public.transactions (user_id, type, occurred_on);
create index transactions_account_idx
  on public.transactions (account_id, occurred_on desc);
create index transactions_transfer_account_idx
  on public.transactions (transfer_account_id)
  where transfer_account_id is not null;
create index transactions_category_idx
  on public.transactions (category_id)
  where category_id is not null;

create trigger transactions_set_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

-- Kategori harus sistem/milik pengguna yang sama dan sesuai jenis transaksi.
create or replace function public.validate_transaction_category()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.type <> 'transfer' and new.category_id is not null then
    if not public.category_usable(
      new.category_id,
      new.user_id,
      new.type::text::public.category_kind
    ) then
      raise exception 'Kategori tidak valid untuk transaksi ini'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger transactions_validate_category
  before insert or update of category_id, type, user_id
  on public.transactions
  for each row execute function public.validate_transaction_category();

alter table public.transactions enable row level security;

create policy "transactions_select_own" on public.transactions
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "transactions_insert_own" on public.transactions
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "transactions_update_own" on public.transactions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "transactions_delete_own" on public.transactions
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.transactions from anon, authenticated;
grant select, insert, delete on table public.transactions to authenticated;
grant update (
  account_id, type, amount, category_id,
  transfer_account_id, occurred_on, note
) on table public.transactions to authenticated;