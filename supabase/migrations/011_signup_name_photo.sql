-- =====================================================================
-- Migration 011: ໜ້າສະໝັກມີ ຊື່ + ນາມສະກຸນ ແລະ ຕ້ອງໃສ່ຮູບ
-- ຕ້ອງແລ່ນ 003 ແລະ 007 ກ່ອນ (ໃຊ້ is_admin, ຖັນ display_name/status). ແລ່ນຊ້ຳໄດ້
--   ຊື່/ນາມສະກຸນ ສົ່ງມາເປັນ metadata ຕອນສະໝັກ → trigger ເອົາໄປໃສ່ profiles
--   ຮູບເກັບໃນ storage bucket "profile-photos" (ສ່ວນຕົວ: ເຈົ້າຂອງ ແລະ admin ເທົ່ານັ້ນທີ່ເບິ່ງໄດ້)
--   path ຂອງຮູບ = "<user id>/<ຊື່ໄຟລ໌>" → ຜູ້ໃຊ້ອັບໂຫຼດໄດ້ສະເພາະໂຟນເດີຂອງຕົນເອງ
-- =====================================================================

-- 1. ຖັນໃໝ່
alter table public.profiles add column if not exists first_name text
  check (first_name is null or char_length(first_name) between 1 and 50);
alter table public.profiles add column if not exists last_name text
  check (last_name is null or char_length(last_name) between 1 and 50);
alter table public.profiles add column if not exists photo_path text
  check (photo_path is null or char_length(photo_path) <= 200);

-- 2. ສ້າງ profile ເມື່ອສະໝັກ: ຊື່ທີ່ສະແດງ = "ຊື່ ນາມສະກຸນ"
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  fname text := nullif(left(btrim(new.raw_user_meta_data ->> 'first_name'), 50), '');
  lname text := nullif(left(btrim(new.raw_user_meta_data ->> 'last_name'), 50), '');
  name  text := coalesce(
    nullif(left(btrim(new.raw_user_meta_data ->> 'display_name'), 50), ''),
    nullif(left(btrim(concat_ws(' ', fname, lname)), 50), '')
  );
begin
  insert into public.profiles (id, display_name, first_name, last_name)
  values (new.id, name, fname, lname)
  on conflict (id) do nothing;
  return new;
end;
$$;

-- 3. ຮູບ (Supabase Storage, bucket ສ່ວນຕົວ)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "users upload own photo" on storage.objects;
create policy "users upload own photo" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "users read own photo" on storage.objects;
create policy "users read own photo" on storage.objects
  for select to authenticated
  using (bucket_id = 'profile-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

drop policy if exists "admin deletes photos" on storage.objects;
create policy "admin deletes photos" on storage.objects
  for delete to authenticated using (bucket_id = 'profile-photos' and public.is_admin());

-- 4. ບັນທຶກ path ຂອງຮູບທີ່ອັບໂຫຼດແລ້ວລົງ profile
--    ກວດວ່າ path ຢູ່ໃນໂຟນເດີຂອງຕົນເອງ ແລະ ມີໄຟລ໌ຢູ່ແທ້
create or replace function public.set_profile_photo(p_path text)
returns void
language plpgsql
security definer set search_path = public, storage
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  if p_path is null or split_part(p_path, '/', 1) <> uid::text or char_length(p_path) > 200 then
    raise exception 'ที่อยู่รูปไม่ถูกต้อง';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'profile-photos' and name = p_path) then
    raise exception 'ไม่พบไฟล์รูป กรุณาอัปโหลดใหม่';
  end if;
  update public.profiles set photo_path = p_path where id = uid;
end;
$$;

revoke execute on function public.set_profile_photo(text) from public, anon;
grant  execute on function public.set_profile_photo(text) to authenticated;

-- 5. admin: ລາຍຊື່ຜູ້ສະໝັກ (ເພີ່ມ ຊື່, ນາມສະກຸນ, ຮູບ) — ປ່ຽນຊະນິດທີ່ຄືນ ຈຶ່ງຕ້ອງ drop ກ່ອນ
drop function if exists public.admin_list_users();
create function public.admin_list_users()
returns table (
  id                 uuid,
  email              text,
  display_name       text,
  first_name         text,
  last_name          text,
  photo_path         text,
  status             text,
  created_at         timestamptz,
  last_sign_in_at    timestamptz,
  cash_thb           numeric,
  gold_oz            numeric,
  starting_cash_thb  numeric,
  trade_count        bigint,
  last_trade_at      timestamptz
)
language plpgsql
stable
security definer set search_path = public
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'ไม่มีสิทธิ์เข้าถึงหลังบ้าน';
  end if;

  return query
  select
    u.id,
    u.email::text,
    p.display_name,
    p.first_name,
    p.last_name,
    p.photo_path,
    p.status,
    u.created_at,
    u.last_sign_in_at,
    p.cash_thb,
    p.gold_oz,
    p.starting_cash_thb,
    count(t.id),
    max(t.created_at)
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.trades t on t.user_id = u.id
  group by u.id, p.id
  order by (p.status = 'pending') desc, u.created_at desc;
end;
$$;

revoke execute on function public.admin_list_users() from public, anon;
grant  execute on function public.admin_list_users() to authenticated;
