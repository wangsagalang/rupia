-- Uji RLS lintas pengguna. Jalankan di SQL Editor Supabase.
-- Butuh >= 2 pengguna di Authentication > Users (Auto Confirm User).
-- Semua data uji dibatalkan di akhir; error "HASIL UJI" itu disengaja.
do $$
declare
  uid_a uuid;
  uid_b uuid;
  a_acc uuid;
  a_cat uuid;
  a_tx uuid;
  a_goal uuid;
  a_ap uuid;
  b_acc uuid;
  b_goal uuid;
  b_tx uuid;
  sys_exp uuid;
  t record;
  affected bigint;
  got text;
  res text := '';
  fails int := 0;
  total int := 0;
begin
  select id into uid_a from auth.users order by created_at limit 1;
  select id into uid_b from auth.users order by created_at offset 1 limit 1;
  if uid_a is null or uid_b is null then
    raise exception 'Butuh minimal dua pengguna uji (Authentication > Users)';
  end if;
  select id into sys_exp from public.categories
    where user_id is null and kind = 'expense' limit 1;

  -- Data awal milik A (dibuat sebagai A; user_id terisi otomatis oleh auth.uid())
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid_a, 'role', 'authenticated')::text, true);

  insert into public.accounts (name) values ('Uji A') returning id into a_acc;
  insert into public.categories (name, kind) values ('Kategori A', 'expense')
    returning id into a_cat;
  insert into public.transactions (account_id, type, amount, category_id, occurred_on)
    values (a_acc, 'expense', 10000, a_cat, current_date) returning id into a_tx;
  insert into public.saving_goals (name, target_amount) values ('Target A', 1000000)
    returning id into a_goal;
  insert into public.academic_periods (name, starts_on, ends_on)
    values ('Semester A', current_date, current_date + 100) returning id into a_ap;
  insert into public.budgets (category_id, amount, starts_on)
    values (a_cat, 50000, current_date);
  insert into public.goal_contributions (goal_id, amount, contributed_on)
    values (a_goal, 5000, current_date);

  -- Data awal milik B
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid_b, 'role', 'authenticated')::text, true);

  insert into public.accounts (name) values ('Uji B') returning id into b_acc;
  insert into public.saving_goals (name, target_amount) values ('Target B', 1000000)
    returning id into b_goal;
  insert into public.transactions (account_id, type, amount, category_id, occurred_on)
    values (b_acc, 'expense', 5000, sys_exp, current_date) returning id into b_tx;

  for t in
    select * from (values
      -- Isolasi baca
      (1, 'b', 'B tidak melihat akun A', format('select 1 from public.accounts where id = %L', a_acc), 'OK:0'),
      (2, 'b', 'B tidak melihat kategori kustom A', format('select 1 from public.categories where id = %L', a_cat), 'OK:0'),
      (3, 'b', 'B tidak melihat transaksi A', format('select 1 from public.transactions where id = %L', a_tx), 'OK:0'),
      (4, 'b', 'B tidak melihat anggaran A', format('select 1 from public.budgets where user_id = %L', uid_a), 'OK:0'),
      (5, 'b', 'B tidak melihat target tabungan A', format('select 1 from public.saving_goals where id = %L', a_goal), 'OK:0'),
      (6, 'b', 'B tidak melihat kontribusi A', format('select 1 from public.goal_contributions where user_id = %L', uid_a), 'OK:0'),
      (7, 'b', 'B tidak melihat periode akademik A', format('select 1 from public.academic_periods where id = %L', a_ap), 'OK:0'),
      (8, 'b', 'B tidak melihat profil A', format('select 1 from public.profiles where id = %L', uid_a), 'OK:0'),
      (9, 'b', 'B melihat kategori sistem', format('select 1 from public.categories where id = %L', sys_exp), 'OK:1'),
      (10, 'a', 'A melihat akunnya sendiri', format('select 1 from public.accounts where id = %L', a_acc), 'OK:1'),
      (11, 'a', 'A melihat transaksinya sendiri', format('select 1 from public.transactions where id = %L', a_tx), 'OK:1'),
      -- Isolasi ubah/hapus
      (12, 'b', 'B tidak bisa mengubah akun A', format('update public.accounts set name = ''Diretas'' where id = %L', a_acc), 'OK:0'),
      (13, 'b', 'B tidak bisa menghapus akun A', format('delete from public.accounts where id = %L', a_acc), 'OK:0'),
      (14, 'b', 'B tidak bisa mengubah transaksi A', format('update public.transactions set amount = 1 where id = %L', a_tx), 'OK:0'),
      (15, 'b', 'B tidak bisa menghapus transaksi A', format('delete from public.transactions where id = %L', a_tx), 'OK:0'),
      (16, 'b', 'B tidak bisa mengubah profil A', format('update public.profiles set display_name = ''Diretas'' where id = %L', uid_a), 'OK:0'),
      (17, 'b', 'B bisa mengubah akunnya sendiri', format('update public.accounts set name = ''Uji B2'' where id = %L', b_acc), 'OK:1'),
      (18, 'b', 'B bisa mengubah nama profilnya sendiri', format('update public.profiles set display_name = ''Uji RLS'' where id = %L', uid_b), 'OK:1'),
      -- Pemalsuan pemilik
      (19, 'b', 'B tidak bisa membuat akun atas nama A', format('insert into public.accounts (user_id, name) values (%L, ''Palsu'')', uid_a), '42501'),
      (20, 'b', 'B tidak bisa membuat transaksi atas nama A', format('insert into public.transactions (user_id, account_id, type, amount, occurred_on) values (%L, %L, ''expense'', 1, current_date)', uid_a, a_acc), '42501'),
      -- Foreign key komposit dan trigger
      (21, 'b', 'FK: transaksi B ke akun A ditolak', format('insert into public.transactions (account_id, type, amount, occurred_on) values (%L, ''expense'', 1, current_date)', a_acc), '23503'),
      (22, 'b', 'FK: transfer B ke akun A ditolak', format('insert into public.transactions (account_id, type, amount, transfer_account_id, occurred_on) values (%L, ''transfer'', 1, %L, current_date)', b_acc, a_acc), '23503'),
      (23, 'b', 'FK: pindah transaksi B ke akun A ditolak', format('update public.transactions set account_id = %L where id = %L', a_acc, b_tx), '23503'),
      (24, 'b', 'Trigger: kategori kustom A di transaksi B ditolak', format('insert into public.transactions (account_id, type, amount, category_id, occurred_on) values (%L, ''expense'', 1, %L, current_date)', b_acc, a_cat), '23514'),
      (25, 'b', 'Trigger: kategori kustom A di anggaran B ditolak', format('insert into public.budgets (category_id, amount, starts_on) values (%L, 1, current_date)', a_cat), '23514'),
      (26, 'b', 'FK: anggaran B ke periode akademik A ditolak', format('insert into public.budgets (amount, starts_on, academic_period_id) values (1, current_date, %L)', a_ap), '23503'),
      (27, 'b', 'FK: kontribusi B ke target A ditolak', format('insert into public.goal_contributions (goal_id, amount, contributed_on) values (%L, 1, current_date)', a_goal), '23503'),
      (28, 'b', 'FK: kontribusi B menautkan transaksi A ditolak', format('insert into public.goal_contributions (goal_id, amount, contributed_on, transaction_id) values (%L, 1, current_date, %L)', b_goal, a_tx), '23503'),
      -- Hak per kolom
      (29, 'b', 'user_id transaksi tidak bisa diubah', format('update public.transactions set user_id = %L where id = %L', uid_a, b_tx), '42501'),
      (30, 'b', 'created_at akun tidak bisa diubah', format('update public.accounts set created_at = now() where id = %L', b_acc), '42501'),
      (31, 'b', 'id profil tidak bisa diubah', format('update public.profiles set id = gen_random_uuid() where id = %L', uid_b), '42501'),
      -- Kategori sistem
      (32, 'a', 'Kategori sistem tidak bisa diubah', format('update public.categories set name = ''Diretas'' where id = %L', sys_exp), 'OK:0'),
      (33, 'a', 'Kategori sistem tidak bisa dihapus', format('delete from public.categories where id = %L', sys_exp), 'OK:0'),
      (34, 'a', 'Tidak bisa membuat kategori sistem baru', 'insert into public.categories (user_id, name, kind) values (null, ''Palsu'', ''expense'')', '42501'),
      (35, 'a', 'Jenis kategori sendiri tidak bisa diubah', format('update public.categories set kind = ''income'' where id = %L', a_cat), '42501'),
      -- Tabel yang tidak boleh ditulis klien
      (36, 'a', 'Klien tidak bisa membuat profil', 'insert into public.profiles (id) values (gen_random_uuid())', '42501'),
      (37, 'a', 'Klien tidak bisa menghapus profil', 'delete from public.profiles', '42501'),
      (38, 'a', 'Klien tidak bisa menulis snapshot', 'insert into public.financial_snapshots (snapshot_month, total_balance) values (date ''2026-01-01'', 0)', '42501'),
      (39, 'a', 'Klien tidak bisa membuat insight AI', 'insert into public.ai_insights (kind, title, body) values (''k'', ''t'', ''b'')', '42501'),
      (40, 'a', 'Klien tidak bisa membuat percakapan AI', 'insert into public.ai_conversations (title) values (''x'')', '42501'),
      -- anon
      (41, 'anon', 'anon tidak bisa membaca akun', 'select 1 from public.accounts', '42501'),
      (42, 'anon', 'anon tidak bisa membaca kategori', 'select 1 from public.categories', '42501'),
      (43, 'anon', 'anon tidak bisa membaca profil', 'select 1 from public.profiles', '42501'),
      (44, 'anon', 'anon tidak bisa membuat akun', format('insert into public.accounts (user_id, name) values (%L, ''Palsu'')', uid_a), '42501'),
      -- Integritas data
      (45, 'a', 'Akun yang punya transaksi tidak bisa dihapus', format('delete from public.accounts where id = %L', a_acc), '23503'),
      (46, 'a', 'Data A tetap utuh setelah semua percobaan', format('select 1 from public.transactions where id = %L', a_tx), 'OK:1')
    ) as v (seq, who, label, stmt, expected)
    order by seq
  loop
    perform set_config('request.jwt.claims',
      case t.who
        when 'a' then json_build_object('sub', uid_a, 'role', 'authenticated')::text
        when 'b' then json_build_object('sub', uid_b, 'role', 'authenticated')::text
        else json_build_object('role', 'anon')::text
      end, true);
    execute format('set local role %I',
      case when t.who = 'anon' then 'anon' else 'authenticated' end);

    begin
      execute t.stmt;
      get diagnostics affected = row_count;
      got := 'OK:' || affected;
    exception when others then
      got := sqlstate;
    end;

    total := total + 1;
    if got <> t.expected then
      fails := fails + 1;
    end if;
    res := res || format(E'%s %s: %s\n',
      lpad(t.seq::text, 2),
      t.label,
      case when got = t.expected then 'OK'
           else 'GAGAL (diharapkan ' || t.expected || ', dapat ' || got || ')' end);
  end loop;

  reset role;
  raise exception E'HASIL UJI RLS (error ini disengaja; semua data dibatalkan).\nTotal: %, gagal: %\n\n%',
    total, fails, res;
end
$$;