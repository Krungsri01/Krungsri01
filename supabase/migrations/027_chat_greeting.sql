-- =====================================================================
-- Migration 027: ຄຳທັກທາຍອັດຕະໂນມັດເມື່ອລູກຄ້າເຂົ້າຫ້ອງແຊັດ
-- ຕ້ອງແລ່ນ 005 ແລະ 024 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   ລູກຄ້າເປີດຫ້ອງແຊັດ → ໜ້າເວັບເອີ້ນ chat_greet()
--   → ບັນທຶກຂໍ້ຄວາມທັກທາຍເປັນຂໍ້ຄວາມຈາກ admin (ເຈົ້າໜ້າທີ່ເຫັນໃນຫຼັງບ້ານນຳ)
--   ຂໍ້ຄວາມຄົງທີ່ຢູ່ຝັ່ງເຊີບເວີ → ລູກຄ້າປອມຂໍ້ຄວາມ admin ບໍ່ໄດ້
--   ບໍ່ທັກຊ້ຳ ຖ້າ: ຂໍ້ຄວາມລ່າສຸດແມ່ນຄຳທັກທາຍຢູ່ແລ້ວ ຫຼື ມີການລົມກັນພາຍໃນ 30 ນາທີ
-- =====================================================================

create or replace function public.chat_greet()
returns public.chat_messages
language plpgsql
security definer set search_path = public
as $$
declare
  uid      uuid := auth.uid();
  greeting text := 'สวัสดีค่ะ ไม่ทราบว่าลูกค้าต้องการติดต่อด้านไหนคะ';
  last     public.chat_messages;
  rec      public.chat_messages;
begin
  if uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;

  -- ລັອກແຖວໂປຣໄຟລ໌ ກັນເປີດຫຼາຍແທັບພ້ອມກັນແລ້ວທັກຊ້ຳ
  perform 1 from public.profiles where id = uid for update;

  select * into last from public.chat_messages
    where user_id = uid order by created_at desc, id desc limit 1;

  if last.id is not null
     and ((last.sender = 'admin' and last.body = greeting)
          or last.created_at > now() - interval '30 minutes') then
    return null; -- ບໍ່ຕ້ອງທັກຊ້ຳ
  end if;

  insert into public.chat_messages (user_id, sender, body)
  values (uid, 'admin', greeting)
  returning * into rec;
  return rec;
end;
$$;

revoke execute on function public.chat_greet() from public, anon;
grant  execute on function public.chat_greet() to authenticated;
