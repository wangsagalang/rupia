-- Retensi data bot: pesan lama dan kode tautan kedaluwarsa tidak perlu disimpan
-- selamanya. Dipanggil oleh cron harian bersama proses pemasukan otomatis.

create or replace function public.cleanup_whatsapp_data()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer;
  v_total integer := 0;
begin
  delete from public.whatsapp_messages
  where created_at < now() - interval '90 days';
  get diagnostics v_deleted = row_count;
  v_total := v_total + v_deleted;

  delete from public.whatsapp_link_codes
  where expires_at < now() - interval '1 day';
  get diagnostics v_deleted = row_count;
  v_total := v_total + v_deleted;

  return v_total;
end;
$$;

revoke all on function public.cleanup_whatsapp_data()
  from public, anon, authenticated;
grant execute on function public.cleanup_whatsapp_data()
  to service_role;
