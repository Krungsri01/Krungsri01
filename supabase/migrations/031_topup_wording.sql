-- =====================================================================
-- Migration 031: ປ່ຽນຄຳ "เติมเงิน" ເປັນ "ฝากเงิน" ໃນຂໍ້ຄວາມ error ຂອງຄຳຂໍເຕີມເງິນ
-- ຕ້ອງແລ່ນ 021 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
-- ປ່ຽນສະເພາະຂໍ້ຄວາມ: ສ້າງ function ຄືນຈາກຕົວທີ່ໃຊ້ຢູ່ ແລ້ວແທນຄຳ (ສິດ grant ເດີມຍັງຢູ່)
-- =====================================================================

do $$
declare
  fn  regprocedure;
  def text;
begin
  foreach fn in array array[
    'public.request_topup(numeric)'::regprocedure,
    'public.admin_decide_topup(bigint,text,text)'::regprocedure
  ] loop
    def := pg_get_functiondef(fn);
    if position('เติมเงิน' in def) > 0 then
      execute replace(def, 'เติมเงิน', 'ฝากเงิน');
    end if;
  end loop;
end;
$$;
