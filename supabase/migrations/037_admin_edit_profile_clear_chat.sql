-- =====================================================================
-- Migration 037: admin ແກ້ໄຂຂໍ້ມູນຜູ້ສະໝັກ + ລ້າງຂໍ້ມູນແຊັດ
-- ຕ້ອງແລ່ນ 008, 011, 024 ແລະ 034 ກ່ອນ. ແລ່ນຊ້ຳໄດ້
--   1. admin_update_profile: ແກ້ ຊື່ / ນາມສະກຸນ / ຊື່ທີ່ສະແດງ / ທະນາຄານ / ເລກບັນຊີ
--      ຜູ້ໃຊ້ທົ່ວໄປແກ້ບໍ່ໄດ້ (profiles ບໍ່ມີ policy update → ແກ້ໄດ້ຜ່ານຟັງຊັນນີ້ເທົ່ານັ້ນ)
--   2. admin_clear_chat: ລຶບຂໍ້ຄວາມແຊັດຂອງຫ້ອງໜຶ່ງ (p_user) ຫຼື ທຸກຫ້ອງ (p_user = null)
--      ຄືນ path ຂອງຮູບ → ໜ້າເວັບລຶບໄຟລ໌ໃນ bucket 'chat-images' ຕໍ່
--   ທຸກການແກ້/ລ້າງ ບັນທຶກໃນ admin_audit_log
-- =====================================================================

-- 1. ແກ້ໄຂຂໍ້ມູນຜູ້ສະໝັກ (ຄ່າວ່າງ = ລ້າງເປັນ null)
create or replace function public.admin_update_profile(
  p_user         uuid,
  p_first_name   text,
  p_last_name    text,
  p_display_name text,
  p_bank_name    text,
  p_bank_account text
)
returns void
language plpgsql
security definer set search_path = public, auth
as $$
declare
  fname  text := nullif(btrim(p_first_name), '');
  lname  text := nullif(btrim(p_last_name), '');
  dname  text := nullif(btrim(p_display_name), '');
  bname  text := nullif(btrim(p_bank_name), '');
  bacct  text := nullif(regexp_replace(coalesce(p_bank_account, ''), '[^0-9]', '', 'g'), '');
  old    public.profiles;
  target_email text;
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;
  if char_length(fname) > 50 or char_length(lname) > 50 or char_length(dname) > 50 then
    raise exception 'ชื่อ นามสกุล และชื่อที่แสดง ยาวได้ไม่เกิน 50 ตัวอักษร';
  end if;
  if char_length(bname) > 100 then
    raise exception 'ชื่อธนาคารยาวได้ไม่เกิน 100 ตัวอักษร';
  end if;
  if bacct is not null and bacct !~ '^[0-9]{6,20}$' then
    raise exception 'เลขบัญชีธนาคารต้องเป็นตัวเลข 6–20 หลัก';
  end if;

  select * into old from public.profiles where id = p_user for update;
  if not found then
    raise exception 'ไม่พบผู้ใช้';
  end if;

  update public.profiles
    set first_name = fname, last_name = lname, display_name = dname,
        bank_name = bname, bank_account = bacct
    where id = p_user;

  select email into target_email from auth.users where id = p_user;
  insert into public.admin_audit_log (admin_id, action, target_id, target_email, detail)
  values (auth.uid(), 'profile:update', p_user, target_email,
          json_build_object(
            'before', json_build_object('first_name', old.first_name, 'last_name', old.last_name,
                                        'display_name', old.display_name, 'bank_name', old.bank_name,
                                        'bank_account', old.bank_account),
            'after',  json_build_object('first_name', fname, 'last_name', lname,
                                        'display_name', dname, 'bank_name', bname,
                                        'bank_account', bacct)));
end;
$$;

revoke execute on function public.admin_update_profile(uuid, text, text, text, text, text) from public, anon;
grant  execute on function public.admin_update_profile(uuid, text, text, text, text, text) to authenticated;

-- 2. ລ້າງແຊັດ: ຫ້ອງດຽວ (p_user) ຫຼື ທຸກຫ້ອງ (null) → ຄືນ path ຮູບທີ່ຕ້ອງລຶບໃນ storage
create or replace function public.admin_clear_chat(p_user uuid default null)
returns text[]
language plpgsql
security definer set search_path = public, auth
as $$
declare
  paths        text[];
  n            int;
  target_email text;
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;

  with gone as (
    delete from public.chat_messages
    where p_user is null or user_id = p_user
    returning image_path
  )
  select coalesce(array_agg(image_path) filter (where image_path is not null), '{}'), count(*)
    into paths, n
    from gone;

  if p_user is not null then
    select email into target_email from auth.users where id = p_user;
  end if;
  insert into public.admin_audit_log (admin_id, action, target_id, target_email, detail)
  values (auth.uid(), case when p_user is null then 'chat:clear_all' else 'chat:clear' end,
          p_user, target_email, json_build_object('messages', n, 'images', cardinality(paths)));

  return paths;
end;
$$;

revoke execute on function public.admin_clear_chat(uuid) from public, anon;
grant  execute on function public.admin_clear_chat(uuid) to authenticated;
