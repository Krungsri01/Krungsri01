-- =====================================================================
-- Migration 025: admin ລຶບຮູບໃນແຊັດໄດ້
-- ຕ້ອງແລ່ນ 024 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   ບໍ່ລຶບແຖວຂໍ້ຄວາມ (realtime ສົ່ງ UPDATE ໄປທັງສອງຝ່າຍໄດ້ທັນທີ) → ລ້າງ image_path ແລະ ໝາຍ image_removed
--   ໄຟລ໌ໃນ storage ໜ້າເວັບລຶບຕໍ່ (policy "chat images admin delete" ໃນ 024)
-- =====================================================================

alter table public.chat_messages add column if not exists image_removed boolean not null default false;

alter table public.chat_messages drop constraint if exists chat_messages_content_check;
alter table public.chat_messages
  add constraint chat_messages_content_check check (
    char_length(body) <= 2000 and (char_length(body) > 0 or image_path is not null or image_removed)
  );

-- ຄືນ path ຂອງໄຟລ໌ທີ່ຕ້ອງລຶບໃນ storage
create or replace function public.admin_delete_chat_image(p_id bigint)
returns text
language plpgsql
security definer set search_path = public, auth
as $$
declare
  rec          public.chat_messages;
  target_email text;
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;

  select * into rec from public.chat_messages where id = p_id for update;
  if not found or rec.image_path is null then
    raise exception 'ไม่พบรูปนี้ (อาจถูกลบไปแล้ว)';
  end if;

  update public.chat_messages set image_path = null, image_removed = true where id = p_id;

  select email into target_email from auth.users where id = rec.user_id;
  insert into public.admin_audit_log (admin_id, action, target_id, target_email, detail)
  values (auth.uid(), 'chat_image:delete', rec.user_id, target_email,
          json_build_object('message_id', rec.id, 'path', rec.image_path));

  return rec.image_path;
end;
$$;

revoke execute on function public.admin_delete_chat_image(bigint) from public, anon;
grant  execute on function public.admin_delete_chat_image(bigint) to authenticated;
