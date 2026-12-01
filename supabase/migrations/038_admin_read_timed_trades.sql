-- =====================================================================
-- Migration 038: admin ອ່ານລາຍການ ຊື້ຂຶ້ນ/ຊື້ລົງ ຂອງທຸກຄົນໄດ້
-- ຕ້ອງແລ່ນ 003 ແລະ 014 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   ໃຊ້ໃນລາຍລະອຽດຜູ້ໃຊ້ຂອງຫຼັງບ້ານ (ປະຫວັດການຊື້ຂາຍ). ອ່ານຢ່າງດຽວ: ຂຽນໄດ້ຜ່ານ function ເທົ່ານັ້ນຄືເກົ່າ
-- =====================================================================

drop policy if exists "admin read timed trades" on public.timed_trades;
create policy "admin read timed trades" on public.timed_trades
  for select to authenticated using (public.is_admin());
