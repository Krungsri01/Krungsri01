-- =====================================================================
-- Migration 023: admin ປ່ຽນ % ຄ່າທຳນຽມຖອນເງິນໄດ້ (ເງິນຈຳລອງ)
-- ຕ້ອງແລ່ນ 017, 018, 022 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   site_settings.withdraw_fee_pct: 0–50 (%), ເລີ່ມຕົ້ນ 5
--   request_withdrawal ອ່ານ % ຈາກຕາຕະລາງນີ້ ຕອນສົ່ງຄຳຂໍ → ຄຳຂໍທີ່ສົ່ງແລ້ວບໍ່ປ່ຽນຕາມ
-- =====================================================================

alter table public.site_settings
  add column if not exists withdraw_fee_pct numeric(5, 2) not null default 5;

alter table public.site_settings drop constraint if exists site_settings_withdraw_fee_pct_check;
alter table public.site_settings
  add constraint site_settings_withdraw_fee_pct_check check (withdraw_fee_pct between 0 and 50);

create or replace function public.admin_set_withdraw_fee(p_pct numeric)
returns public.site_settings
language plpgsql
security definer set search_path = public
as $$
declare
  rec public.site_settings;
  v_pct numeric := round(p_pct, 2);
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if v_pct is null or v_pct < 0 or v_pct > 50 then
    raise exception 'ค่าธรรมเนียมต้องอยู่ระหว่าง 0–50%%';
  end if;

  update public.site_settings
     set withdraw_fee_pct = v_pct, updated_at = now(), updated_by = auth.uid()
   where id = 1
  returning * into rec;

  insert into public.admin_audit_log (admin_id, action, detail)
  values (auth.uid(), 'set_withdraw_fee', json_build_object('pct', v_pct));

  return rec;
end;
$$;

create or replace function public.request_withdrawal(p_amount numeric)
returns public.withdrawals
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  amt numeric := round(p_amount, 2);
  pct numeric;
  fee numeric;
  acc public.profiles;
  rec public.withdrawals;
begin
  if uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  perform public.require_approved();
  if amt is null or amt < 1 then
    raise exception 'จำนวนเงินต้องอย่างน้อย ฿1';
  end if;
  if amt > 100000000 then
    raise exception 'จำนวนเงินต้องไม่เกิน ฿100,000,000 ต่อครั้ง';
  end if;
  if (select count(*) from public.withdrawals where user_id = uid and status = 'pending') >= 5 then
    raise exception 'มีคำขอถอนที่รออนุมัติครบ 5 รายการแล้ว กรุณารอผู้ดูแลระบบ';
  end if;

  select * into acc from public.profiles where id = uid for update;
  if acc.cash_thb < amt then
    raise exception 'เงินสดไม่พอ (ต้องการ ฿%, มี ฿%)', amt, acc.cash_thb;
  end if;

  select coalesce((select withdraw_fee_pct from public.site_settings where id = 1), 5) into pct;
  fee := round(amt * pct / 100, 2);

  update public.profiles
    set cash_thb = cash_thb - amt, starting_cash_thb = starting_cash_thb - amt
    where id = uid;

  insert into public.withdrawals (user_id, amount_thb, fee_thb) values (uid, amt, fee)
  returning * into rec;
  return rec;
end;
$$;

revoke execute on function public.admin_set_withdraw_fee(numeric) from public, anon;
grant  execute on function public.admin_set_withdraw_fee(numeric) to authenticated;
