-- =====================================================================
-- Migration 008: admin ປັບເງິນສົດ (ເພີ່ມ / ຫັກ) ຂອງບັນຊີຜູ້ສະໝັກ
-- ຕ້ອງແລ່ນ 003, 006 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   p_amount > 0 = ເພີ່ມເງິນ, p_amount < 0 = ຫັກເງິນ
--   starting_cash_thb ປັບຕາມດ້ວຍ → ຖືວ່າເປັນການຝາກ/ຖອນ ບໍ່ແມ່ນກຳໄລ/ຂາດທຶນ
--   ເງິນສົດຕິດລົບບໍ່ໄດ້. ທຸກການປັບຖືກບັນທຶກໃນ admin_audit_log
-- =====================================================================

-- ລາຍລະອຽດເພີ່ມເຕີມຂອງການກະທຳ (ຈຳນວນ, ຍອດກ່ອນ/ຫຼັງ, ໝາຍເຫດ)
alter table public.admin_audit_log add column if not exists detail jsonb;

create or replace function public.admin_adjust_cash(p_user uuid, p_amount numeric, p_note text default null)
returns json
language plpgsql
security definer set search_path = public, auth
as $$
declare
  amt          numeric := round(p_amount, 2);
  note         text := nullif(left(btrim(p_note), 200), '');
  acc          public.profiles;
  before_cash  numeric;
  target_email text;
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if amt is null or amt = 0 then
    raise exception 'กรุณาระบุจำนวนเงิน';
  end if;
  if abs(amt) > 100000000 then
    raise exception 'จำนวนเงินต้องไม่เกิน ฿100,000,000 ต่อครั้ง';
  end if;

  select * into acc from public.profiles where id = p_user for update;
  if not found then
    raise exception 'ไม่พบผู้ใช้';
  end if;

  before_cash := acc.cash_thb;
  if before_cash + amt < 0 then
    raise exception 'หักเงินได้ไม่เกินเงินสดที่มี (฿%)', before_cash;
  end if;

  update public.profiles
    set cash_thb = cash_thb + amt,
        starting_cash_thb = starting_cash_thb + amt
    where id = p_user
    returning * into acc;

  select email into target_email from auth.users where id = p_user;
  insert into public.admin_audit_log (admin_id, action, target_id, target_email, detail)
  values (
    auth.uid(), 'adjust_cash', p_user, target_email,
    json_build_object('amount', amt, 'cash_before', before_cash, 'cash_after', acc.cash_thb, 'note', note)
  );

  return json_build_object('cash_thb', acc.cash_thb, 'starting_cash_thb', acc.starting_cash_thb);
end;
$$;

revoke execute on function public.admin_adjust_cash(uuid, numeric, text) from public, anon;
grant  execute on function public.admin_adjust_cash(uuid, numeric, text) to authenticated;
