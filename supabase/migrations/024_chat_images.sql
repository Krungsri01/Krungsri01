-- =====================================================================
-- Migration 024: ສົ່ງຮູບໃນແຊັດ (ທັງຜູ້ໃຊ້ ແລະ admin)
-- ຕ້ອງແລ່ນ 005, 007 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   bucket 'chat-images' (ສ່ວນຕົວ): ໄຟລ໌ຢູ່ໃນໂຟນເດີ {user_id ຂອງຫ້ອງ}/...
--     ຜູ້ໃຊ້ອັບໂຫຼດ/ເບິ່ງໄດ້ສະເພາະໂຟນເດີຂອງຕົນເອງ, admin ໄດ້ທຸກໂຟນເດີ
--   chat_messages.image_path: ຂໍ້ຄວາມມີຮູບ (body ຫວ່າງໄດ້ຖ້າມີຮູບ)
--   send_chat_message / admin_send_chat_message ຮັບ p_image ເພີ່ມ (ບໍ່ບັງຄັບ)
-- =====================================================================

-- 1. ຖັນຮູບ ແລະ ປ່ຽນເງື່ອນໄຂ body
alter table public.chat_messages add column if not exists image_path text;
alter table public.chat_messages alter column body set default '';
alter table public.chat_messages drop constraint if exists chat_messages_body_check;
alter table public.chat_messages drop constraint if exists chat_messages_content_check;
alter table public.chat_messages
  add constraint chat_messages_content_check check (
    char_length(body) <= 2000 and (char_length(body) > 0 or image_path is not null)
  );
alter table public.chat_messages drop constraint if exists chat_messages_image_path_check;
alter table public.chat_messages
  add constraint chat_messages_image_path_check check (
    image_path is null or image_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,100}$'
  );

-- 2. bucket ແລະ ສິດ
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-images', 'chat-images', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "chat images upload" on storage.objects;
create policy "chat images upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'chat-images'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists "chat images read" on storage.objects;
create policy "chat images read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'chat-images'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists "chat images admin delete" on storage.objects;
create policy "chat images admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'chat-images' and public.is_admin());

-- 3. ກວດ path ຮູບ: ຕ້ອງຢູ່ໃນໂຟນເດີຂອງຫ້ອງ ແລະ ມີໄຟລ໌ຢູ່ແທ້
create or replace function public.chat_check_image(p_room uuid, p_image text)
returns text
language plpgsql
stable
security definer set search_path = public
as $$
declare
  img text := nullif(btrim(coalesce(p_image, '')), '');
begin
  if img is null then
    return null;
  end if;
  if split_part(img, '/', 1) <> p_room::text then
    raise exception 'รูปไม่ถูกต้อง';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'chat-images' and name = img) then
    raise exception 'ไม่พบไฟล์รูป กรุณาอัปโหลดใหม่';
  end if;
  return img;
end;
$$;
revoke execute on function public.chat_check_image(uuid, text) from public, anon, authenticated;

-- 4. ສົ່ງຂໍ້ຄວາມ (ປ່ຽນ signature → drop ອັນເກົ່າ)
drop function if exists public.send_chat_message(text);
create or replace function public.send_chat_message(p_body text, p_image text default null)
returns public.chat_messages
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  txt text := btrim(coalesce(p_body, ''));
  img text;
  rec public.chat_messages;
begin
  if uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  perform public.require_approved();
  img := public.chat_check_image(uid, p_image);
  if char_length(txt) > 2000 then
    raise exception 'ข้อความต้องยาวไม่เกิน 2,000 ตัวอักษร';
  end if;
  if char_length(txt) = 0 and img is null then
    raise exception 'กรุณาพิมพ์ข้อความหรือเลือกรูป';
  end if;
  if (select count(*) from public.chat_messages
      where user_id = uid and sender = 'user' and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'ส่งข้อความเร็วเกินไป กรุณารอสักครู่';
  end if;

  insert into public.chat_messages (user_id, sender, body, image_path)
  values (uid, 'user', txt, img)
  returning * into rec;
  return rec;
end;
$$;

drop function if exists public.admin_send_chat_message(uuid, text);
create or replace function public.admin_send_chat_message(p_user uuid, p_body text, p_image text default null)
returns public.chat_messages
language plpgsql
security definer set search_path = public
as $$
declare
  txt text := btrim(coalesce(p_body, ''));
  img text;
  rec public.chat_messages;
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'ไม่พบผู้ใช้';
  end if;
  img := public.chat_check_image(p_user, p_image);
  if char_length(txt) > 2000 then
    raise exception 'ข้อความต้องยาวไม่เกิน 2,000 ตัวอักษร';
  end if;
  if char_length(txt) = 0 and img is null then
    raise exception 'กรุณาพิมพ์ข้อความหรือเลือกรูป';
  end if;

  insert into public.chat_messages (user_id, sender, body, image_path)
  values (p_user, 'admin', txt, img)
  returning * into rec;
  return rec;
end;
$$;

revoke execute on function public.send_chat_message(text, text)             from public, anon;
revoke execute on function public.admin_send_chat_message(uuid, text, text) from public, anon;
grant  execute on function public.send_chat_message(text, text)             to authenticated;
grant  execute on function public.admin_send_chat_message(uuid, text, text) to authenticated;
