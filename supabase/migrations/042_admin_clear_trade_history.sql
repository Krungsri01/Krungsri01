-- =====================================================================
-- Migration 042: admin ລ້າງປະຫວັດການຊື້ຂາຍຂອງຜູ້ໃຊ້ຄົນໜຶ່ງ
-- ຕ້ອງແລ່ນ 003, 014 ແລະ 037 ກ່ອນ (is_admin, timed_trades, admin_audit_log). ແລ່ນຊ້ຳໄດ້
--   - ລຶບ trades (ຊື້/ຂາຍທອງ) ທັງໝົດ ແລະ timed_trades ທີ່ປິດແລ້ວ
--   - ລາຍການ ຊື້ຂຶ້ນ/ຊື້ລົງ ທີ່ຍັງເປີດຢູ່ ບໍ່ລຶບ (ເງິນລູກຄ້າຍັງຄ້າງຢູ່ໃນນັ້ນ)
--   - ບໍ່ແຕະເງິນສົດ ແລະ ທອງທີ່ຖື (ຢູ່ໃນ profiles)
--   - ບັນທຶກໃນ admin_audit_log
-- =====================================================================

create or replace function public.admin_clear_trade_history(p_user uuid)
returns json
language plpgsql
security definer set search_path = public, auth
as $$
declare
  n_trades     int;
  n_timed      int;
  target_email text;
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if p_user is null or not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'ไม่พบผู้ใช้';
  end if;

  delete from public.trades where user_id = p_user;
  get diagnostics n_trades = row_count;

  delete from public.timed_trades where user_id = p_user and status <> 'open';
  get diagnostics n_timed = row_count;

  select email into target_email from auth.users where id = p_user;
  insert into public.admin_audit_log (admin_id, action, target_id, target_email, detail)
  values (auth.uid(), 'trades:clear', p_user, target_email,
          json_build_object('trades', n_trades, 'timed_trades', n_timed));

  return json_build_object('trades', n_trades, 'timed_trades', n_timed);
end;
$$;

revoke execute on function public.admin_clear_trade_history(uuid) from public, anon;
grant  execute on function public.admin_clear_trade_history(uuid) to authenticated;
