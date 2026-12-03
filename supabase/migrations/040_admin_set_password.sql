-- =====================================================================
-- Migration 040: admin ຕັ້ງລະຫັດຜ່ານໃໝ່ໃຫ້ຜູ້ສະໝັກ
-- ຕ້ອງແລ່ນ 003 ແລະ 037 ກ່ອນ (is_admin, admin_audit_log). ແລ່ນຊ້ຳໄດ້
--   - ລະຫັດຖືກເກັບເປັນ bcrypt hash ໃນ auth.users ຄືເກົ່າ: ບໍ່ມີໃຜເຫັນລະຫັດ ລວມທັງ admin
--   - ຫຼັງຕັ້ງ, session ເກົ່າຂອງຜູ້ໃຊ້ນັ້ນຖືກອອກຈາກລະບົບໝົດ
--   - ຕັ້ງລະຫັດໃຫ້ admin ຄົນອື່ນບໍ່ໄດ້ (ກັນ admin ຍຶດບັນຊີ admin ກັນເອງ)
--   - ບັນທຶກໃນ admin_audit_log (ບໍ່ບັນທຶກລະຫັດ)
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

create or replace function public.admin_set_user_password(p_user uuid, p_password text)
returns void
language plpgsql
security definer set search_path = public, auth, extensions
as $$
declare
  target_email text;
begin
  if auth.uid() is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if p_user = auth.uid() then
    raise exception 'เปลี่ยนรหัสผ่านของตัวเองจากหน้าบัญชีของคุณ';
  end if;
  if exists (select 1 from public.admins where user_id = p_user) then
    raise exception 'ตั้งรหัสผ่านให้ผู้ดูแลระบบคนอื่นไม่ได้';
  end if;
  if p_password is null or char_length(p_password) < 6 or char_length(p_password) > 72 then
    raise exception 'รหัสผ่านต้องยาว 6–72 ตัวอักษร';
  end if;

  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
         updated_at = now()
   where id = p_user
  returning email into target_email;

  if not found then
    raise exception 'ไม่พบผู้ใช้';
  end if;

  -- ອອກຈາກລະບົບທຸກອຸປະກອນ (refresh token ຖືກລຶບຕາມ session)
  delete from auth.sessions where user_id = p_user;

  insert into public.admin_audit_log (admin_id, action, target_id, target_email, detail)
  values (auth.uid(), 'password:set', p_user, target_email, json_build_object('signed_out', true));
end;
$$;

revoke execute on function public.admin_set_user_password(uuid, text) from public, anon;
grant  execute on function public.admin_set_user_password(uuid, text) to authenticated;
