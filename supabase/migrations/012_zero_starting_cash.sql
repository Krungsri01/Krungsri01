-- =====================================================================
-- Migration 012: ບັນຊີໃໝ່ເລີ່ມຕົ້ນດ້ວຍເງິນ ฿0
-- ຕ້ອງແລ່ນ 007 ກ່ອນ (ໃຊ້ require_approved). ແລ່ນຊ້ຳໄດ້
--   ບັນຊີທີ່ມີຢູ່ແລ້ວ ບໍ່ປ່ຽນຍອດເງິນ
--   admin ເຕີມເງິນໃຫ້ຜ່ານ "ปรับเงิน" (migration 008)
-- =====================================================================

-- 1. ຄ່າເລີ່ມຕົ້ນຂອງບັນຊີໃໝ່
alter table public.profiles alter column cash_thb set default 0;
alter table public.profiles alter column starting_cash_thb set default 0;

-- 2. ເລີ່ມບັນຊີໃໝ່ (reset): ລຶບປະຫວັດ ແລະ ເງິນກັບເປັນ ฿0
--    (ກ່ອນໜ້ານີ້ຄືນ ฿300,000 → ຜູ້ໃຊ້ຈະໃຊ້ reset ເພື່ອຮັບເງິນຟຣີໄດ້)
create or replace function public.reset_account()
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  perform public.require_approved();
  delete from public.trades where user_id = uid;
  update public.profiles
    set cash_thb = 0, starting_cash_thb = 0, gold_oz = 0
    where id = uid;
end;
$$;
